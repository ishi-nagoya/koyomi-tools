const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const K = require('../assets/js/kyodai.js');
const gakureki = require('../assets/js/gakureki.js');

const find = (list, label) => list.find((e) => e.label === label);

test('節目の年（2015年5月10日生まれ）', () => {
  const ev = K.events({ y: 2015, m: 5, d: 10 });
  assert.equal(find(ev, '小学校入学').year, 2022);
  assert.equal(find(ev, '小学校卒業').year, 2028);
  assert.equal(find(ev, '中学校入学').year, 2028);
  assert.equal(find(ev, '高校受験').year, 2031);
  assert.equal(find(ev, '中学校卒業').year, 2031);
  assert.equal(find(ev, '高校入学').year, 2031);
  assert.equal(find(ev, '大学受験').year, 2034);
  assert.equal(find(ev, '高校卒業').year, 2034);
  assert.equal(find(ev, '大学入学').year, 2034);
  assert.equal(find(ev, '大学卒業').year, 2038);
  assert.equal(find(ev, '18歳（成年）').year, 2033);
  assert.equal(find(ev, '18歳（成年）').month, 5);
  assert.equal(find(ev, '二十歳のつどい（目安）').year, 2036);
  assert.equal(find(ev, '二十歳のつどい（目安）').guide, true);
  assert.equal(find(ev, '幼稚園入園（3年保育の目安）'), undefined);
});

test('4月1日生まれと4月2日生まれ（学歴ツールと同じ区切り）', () => {
  const a = K.events({ y: 2015, m: 4, d: 1 });
  const b = K.events({ y: 2015, m: 4, d: 2 });
  assert.equal(find(a, '小学校入学').year, 2021);
  assert.equal(find(b, '小学校入学').year, 2022);
  for (const [y, m, d] of [[2015, 4, 1], [2015, 4, 2], [2016, 1, 1], [2016, 3, 31], [2012, 12, 31]]) {
    assert.equal(find(K.events({ y, m, d }), '小学校入学').year, gakureki.elementaryEntryYear(y, m, d));
  }
});

test('二十歳のつどいは20歳になる年度の1月（早生まれも同じ学年の人と同じ年）', () => {
  assert.equal(find(K.events({ y: 2010, m: 5, d: 1 }), '二十歳のつどい（目安）').year, 2031);
  assert.equal(find(K.events({ y: 2011, m: 3, d: 1 }), '二十歳のつどい（目安）').year, 2031);
  assert.equal(find(K.events({ y: 2011, m: 4, d: 2 }), '二十歳のつどい（目安）').year, 2032);
});

test('幼稚園は選んだときだけ、目安として出す', () => {
  const ev = K.events({ y: 2020, m: 6, d: 1 }, { kinder: true });
  const k = find(ev, '幼稚園入園（3年保育の目安）');
  assert.equal(k.year, 2024);
  assert.equal(k.guide, true);
  assert.equal(k.kind, null);
});

test('学年の表記', () => {
  const c = { y: 2015, m: 5, d: 10 }; // 2022年に小学校入学
  assert.equal(K.gradeLabel(c, 2018), '');
  assert.equal(K.gradeLabel(c, 2021, { kinder: true }), '年長');
  assert.equal(K.gradeLabel(c, 2019, { kinder: true }), '年少');
  assert.equal(K.gradeLabel(c, 2021), '');
  assert.equal(K.gradeLabel(c, 2022), '小1');
  assert.equal(K.gradeLabel(c, 2027), '小6');
  assert.equal(K.gradeLabel(c, 2028), '中1');
  assert.equal(K.gradeLabel(c, 2031), '高1');
  assert.equal(K.gradeLabel(c, 2034), '大1');
  assert.equal(K.gradeLabel(c, 2037), '大4');
  assert.equal(K.gradeLabel(c, 2038), '');
});

test('3学年ちがいのきょうだいは入学・卒業・受験が重なる', () => {
  const kids = [{ name: '兄', y: 2012, m: 8, d: 1 }, { name: '妹', y: 2015, m: 8, d: 1 }];
  const t = K.timeline(kids, { from: 2026 });
  assert.equal(t.from, 2026);
  const r2028 = t.rows.find((r) => r.year === 2028); // 兄：中学卒業・高校受験、妹：小学校卒業
  assert.deepEqual(r2028.counts, { entry: 2, exam: 1, grad: 2 });
  assert.deepEqual(r2028.overlap, ['入学2人', '卒業2人']);
  const r2031 = t.rows.find((r) => r.year === 2031); // 兄：大学受験・高校卒業、妹：高校受験・中学卒業
  assert.deepEqual(r2031.overlap, ['入学2人', '受験2人', '卒業2人']);
  const r2027 = t.rows.find((r) => r.year === 2027);
  assert.deepEqual(r2027.overlap, []);
  assert.equal(r2027.cells[0].grade, '中3');
  assert.equal(r2027.cells[1].grade, '小6');
});

test('年表の範囲は節目のある年まで', () => {
  const t = K.timeline([{ y: 2020, m: 6, d: 1 }]);
  assert.equal(t.from, 2027);
  assert.equal(t.to, 2043);
  const t2 = K.timeline([{ y: 2020, m: 6, d: 1 }], { from: 2030, to: 2032 });
  assert.deepEqual(t2.rows.map((r) => r.year), [2030, 2031, 2032]);
});

test('年の表記', () => {
  assert.equal(K.yearText(2019, 'wareki'), '平成31年・令和元年');
  assert.equal(K.yearText(2027, 'wareki'), '令和9年');
  assert.equal(K.yearText(2027, 'seireki'), '2027年');
});

test('コピー用の文', () => {
  const kids = [{ name: '兄', y: 2012, m: 8, d: 1 }, { name: '', y: 2015, m: 8, d: 1 }];
  const t = K.timeline(kids, { from: 2027, to: 2028 });
  const lines = K.toText(kids, t, 'seireki').split('\n');
  assert.equal(lines[0], '年\t兄\t2人目\t重なり');
  assert.equal(lines[1], '2027年\t中3（4月から）\t小6（4月から）\t');
  assert.equal(lines[2], '2028年\t高1（4月から）・2月 高校受験・3月 中学校卒業・4月 高校入学\t中1（4月から）・3月 小学校卒業・4月 中学校入学\t入学2人・卒業2人');
});

test('ページ：共通の head と相互リンク', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'kyodai/index.html'), 'utf8');
  assert.match(html, /<script src="\.\.\/assets\/js\/analytics\.js"><\/script>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/koyomi\.lighthousemoon-lab\.com\/kyodai\/">/);
  assert.match(html, /og:image" content="https:\/\/koyomi\.lighthousemoon-lab\.com\/assets\/img\/ogp\/ogp-koyomi\.png"/);
  assert.match(html, /twitter:card/);
  assert.match(html, /href="\.\.\/gakureki\/index\.html"/);
  assert.match(html, /浪人・留年・飛び級/);
  for (const f of ['gakureki/index.html', 'index.html', 'sitemap.xml', 'wareki/index.html', 'privacy/index.html']) {
    assert.match(fs.readFileSync(path.join(root, f), 'utf8'), /kyodai\//, f);
  }
});
