const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Y = require('../assets/js/yakudoshi.js');

const type = (b, sex, y) => { const r = Y.yaku(b, sex, y); return r && r.type; };

test('前厄・本厄・後厄の境目（すべての本厄年齢）', () => {
  for (const sex of ['male', 'female']) {
    for (const age of Y.YAKU[sex]) {
      const year = 1980 + age - 1; // 1980年生まれが本厄になる年
      assert.equal(type(1980, sex, year - 1), '前厄');
      assert.equal(type(1980, sex, year), '本厄');
      assert.equal(type(1980, sex, year + 1), '後厄');
    }
  }
  assert.equal(type(1986, 'male', 2025), null); // 数え40歳
  assert.equal(type(1986, 'male', 2029), null); // 数え44歳
  // 女性は 34歳=後厄、35歳=なし、36歳=前厄
  assert.deepEqual([2013, 2014, 2015].map((y) => type(1980, 'female', y)), ['後厄', null, '前厄']);
});

test('2027年の本厄の生まれ年が神社の早見表と一致（警固神社・元日区切り）', () => {
  const born = (sex) => {
    const r = [];
    for (let y = 2027; y >= 1920; y--) if (type(y, sex, 2027) === '本厄') r.push(y);
    return r;
  };
  assert.deepEqual(born('male'), [2003, 1986, 1967]);
  assert.deepEqual(born('female'), [2009, 1995, 1991, 1967]);
});

test('男女で年齢が違う。調べない場合は厄年を出さない', () => {
  assert.equal(type(1986, 'male', 2027), '本厄');
  assert.equal(type(1986, 'female', 2027), null);
  const p = Y.person({ y: 1986, m: 5, d: 1 }, 'none', 2027);
  assert.equal(p.yaku, null);
  assert.equal(Y.yakuText(p), '調べていません');
});

test('誕生日の前後：満年齢は変わり、数え年と厄年は1年を通して同じ', () => {
  assert.deepEqual(Y.ages({ y: 1967, m: 6, d: 10 }, 2027), { kazoe: 61, before: 59, after: 60, turn: { m: 6, d: 10 } });
  assert.equal(Y.ageText({ y: 1967, m: 6, d: 10 }, 2027), '数え61歳・満59歳（6月10日から60歳）');
});

test('早生まれ：学年ではなく生まれ年で数える', () => {
  const a = Y.person({ y: 1986, m: 3, d: 31 }, 'male', 2027);
  const b = Y.person({ y: 1985, m: 12, d: 31 }, 'male', 2027);
  assert.equal(a.yaku.type, '本厄');
  assert.equal(b.yaku.type, '後厄');
});

test('元日生まれ・大みそか生まれ・その年の生まれ', () => {
  assert.equal(Y.ageText({ y: 1986, m: 1, d: 1 }, 2027), '数え42歳・満41歳');
  assert.equal(Y.ageText({ y: 1986, m: 12, d: 31 }, 2027), '数え42歳・満40歳（12月31日から41歳）');
  assert.equal(Y.ageText({ y: 2027, m: 1, d: 1 }, 2027), '数え1歳・満0歳');
});

test('2月29日生まれ：平年は3月1日、うるう年は2月29日', () => {
  assert.equal(Y.ageText({ y: 1968, m: 2, d: 29 }, 2027), '数え60歳・満58歳（3月1日から59歳）');
  assert.equal(Y.ageText({ y: 1968, m: 2, d: 29 }, 2028), '数え61歳・満59歳（2月29日から60歳）');
  assert.equal(Y.person({ y: 1967, m: 2, d: 29 }, 'male', 2027), null);
});

test('立春より前の生まれに印がつく', () => {
  const f = (m, d) => Y.person({ y: 1986, m, d }, 'male', 2027).beforeRisshun;
  assert.deepEqual([f(1, 1), f(2, 4), f(2, 5), f(12, 31)], [true, true, false, false]);
});

test('年祝い：還暦は1つの年、ほかは数え年が満年齢より1年早い', () => {
  assert.deepEqual(Y.iwai(1967, 2026), []);
  assert.deepEqual(Y.iwai(1967, 2027).map((i) => [i.name, i.by]), [['還暦', '両方']]);
  assert.deepEqual(Y.iwai(1967, 2028), []);
  for (const i of Y.IWAI.slice(1)) {
    assert.deepEqual(Y.iwai(1930, 1930 + i.man - 1).filter((x) => x.name === i.name).map((x) => x.by), ['数え年']);
    assert.deepEqual(Y.iwai(1930, 1930 + i.man).filter((x) => x.name === i.name).map((x) => x.by), ['満年齢']);
  }
  // 白寿（満99歳）と百寿（数え100歳）は同じ年に重なる
  assert.deepEqual(Y.iwai(1928, 2027).map((i) => i.name + i.by), ['白寿満年齢', '百寿数え年']);
});

test('生まれる前の年は null、最初に選ぶ年は11月から翌年', () => {
  assert.equal(Y.person({ y: 2020, m: 1, d: 1 }, 'male', 2019), null);
  assert.equal(Y.defaultYear({ y: 2026, m: 10, d: 31 }), 2026);
  assert.equal(Y.defaultYear({ y: 2026, m: 11, d: 1 }), 2027);
  assert.equal(Y.defaultYear({ y: 2027, m: 1, d: 1 }), 2027);
});

test('コピー用の文章', () => {
  const t = Y.toText([{ name: '父', result: Y.person({ y: 1967, m: 6, d: 10 }, 'male', 2027) }], 2027);
  assert.match(t, /^2027年（令和9年）の厄年・年祝い\n\n父：数え61歳・満59歳（6月10日から60歳）\n厄年：本厄（数え61歳）\n年祝い：還暦（満60歳・数え61歳）/);
});

test('HTMLに載せた早見表が計算結果と一致する', () => {
  const html = fs.readFileSync(path.join(__dirname, '../yakudoshi/index.html'), 'utf8').replace(/\r\n/g, '\n');
  const found = [...html.matchAll(/<details class="yk-year" data-year="(\d+)"( open)?>[\s\S]*?<\/details>/g)];
  assert.ok(found.length >= 1);
  for (const f of found) assert.equal(f[0], Y.tableHtml(Number(f[1]), Boolean(f[2])));
});
