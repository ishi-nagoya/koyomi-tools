const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../assets/js/akachan.js');
const kyureki = require('../assets/js/kyureki.js');

const ymd = (e) => `${e.y}-${e.m}-${e.d}`;
const byKey = (list) => Object.fromEntries(list.map((e) => [e.key, ymd(e)]));

test('基本（2026年12月18日生まれ・初めの設定）', () => {
  const list = A.events({ y: 2026, m: 12, d: 18 });
  assert.deepEqual(byKey(list), {
    oshichiya: '2026-12-24', 'miya-boy': '2027-1-17', 'miya-girl': '2027-1-18', 'sekku-girl': '2027-3-3',
    okuizome: '2027-3-27', 'sekku-boy': '2027-5-5', half: '2027-6-18', tanjo: '2027-12-18'
  });
  // 日付順で、曜日と六曜は既存の計算と同じ
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].jdn <= list[i].jdn);
  for (const e of list) assert.equal(e.rokuyo, kyureki.rokuyo(e.y, e.m, e.d));
  const okuizome = list.find((e) => e.key === 'okuizome');
  assert.equal(okuizome.weekday, '土');
  assert.equal(okuizome.basis, '生まれた日を1日目として100日目');
  assert.match(list.find((e) => e.key === 'sekku-girl').note, /75日後/);
});

test('数え方の切り替え：翌日を1日目にすると1日後になる', () => {
  const a = byKey(A.events({ y: 2026, m: 12, d: 18 }, { sex: 'boy' }));
  const b = byKey(A.events({ y: 2026, m: 12, d: 18 }, { sex: 'boy', count: 'next' }));
  assert.equal(a.oshichiya, '2026-12-24');
  assert.equal(b.oshichiya, '2026-12-25');
  assert.equal(b['miya-boy'], '2027-1-18');
  assert.equal(b.okuizome, '2027-3-28');
  assert.equal(b.half, a.half); // 月で数えるものは変わらない
  assert.equal(b.tanjo, a.tanjo);
});

test('お宮参りの男女の日数', () => {
  const birth = { y: 2027, m: 1, d: 10 };
  assert.deepEqual([A.events(birth, { sex: 'boy' }), A.events(birth, { sex: 'girl' })].map((l) => ymd(l.find((e) => e.key.startsWith('miya')))), ['2027-2-9', '2027-2-10']);
  assert.equal(ymd(A.events(birth, { sex: 'boy', miya: '30-31' }).find((e) => e.key === 'miya-boy')), '2027-2-8');
  assert.equal(ymd(A.events(birth, { sex: 'girl', miya: '31-33' }).find((e) => e.key === 'miya-girl')), '2027-2-11');
  // 性別を選ぶと、お宮参りと初節句は1つずつ。ラベルに男女を付けない
  const girl = A.events(birth, { sex: 'girl' });
  assert.deepEqual(girl.filter((e) => /miya|sekku/.test(e.key)).map((e) => e.label), ['お宮参り', '初節句（桃の節句）']);
});

test('月末・うるう年・年またぎ', () => {
  // 1月31日生まれ：お宮参り（31日目）は3月2日（2028年はうるう年で3月1日）
  assert.equal(byKey(A.events({ y: 2027, m: 1, d: 31 }))['miya-boy'], '2027-3-2');
  assert.equal(byKey(A.events({ y: 2028, m: 1, d: 31 }))['miya-boy'], '2028-3-1');
  // 8月31日生まれのハーフバースデーは2月の末日
  const aug = A.events({ y: 2027, m: 8, d: 31 });
  assert.equal(byKey(aug).half, '2028-2-29');
  assert.equal(byKey(A.events({ y: 2026, m: 8, d: 31 })).half, '2027-2-28');
  assert.match(aug.find((e) => e.key === 'half').note, /月末/);
  // 2月29日生まれ：初誕生は翌年の2月28日
  const leap = A.events({ y: 2028, m: 2, d: 29 });
  assert.equal(byKey(leap).tanjo, '2029-2-28');
  assert.match(leap.find((e) => e.key === 'tanjo').note, /2月28日/);
  assert.equal(byKey(leap).okuizome, '2028-6-7');
  // 年末生まれ：お七夜・お宮参り・お食い初めが年をまたぐ
  const dec = byKey(A.events({ y: 2027, m: 12, d: 31 }));
  assert.equal(dec.oshichiya, '2028-1-6');
  assert.equal(dec['miya-girl'], '2028-1-31');
  assert.equal(dec.okuizome, '2028-4-8');
  assert.equal(dec.half, '2028-6-30');
  assert.equal(dec.tanjo, '2028-12-31');
});

test('初節句：節句の当日・その後に生まれたら翌年、翌年に回す設定', () => {
  assert.equal(byKey(A.events({ y: 2027, m: 3, d: 2 })) ['sekku-girl'], '2027-3-3');
  assert.equal(byKey(A.events({ y: 2027, m: 3, d: 3 }))['sekku-girl'], '2028-3-3');
  assert.equal(byKey(A.events({ y: 2027, m: 5, d: 6 }))['sekku-boy'], '2028-5-5');
  // 4月10日生まれの男の子：5月5日は25日後
  const birth = { y: 2027, m: 4, d: 10 };
  assert.equal(byKey(A.events(birth, { sex: 'boy' }))['sekku-boy'], '2027-5-5');
  const moved = A.events(birth, { sex: 'boy', sekkuDelay: 1 }).find((e) => e.key === 'sekku-boy');
  assert.equal(ymd(moved), '2028-5-5');
  assert.equal(moved.basis, '生まれて2回目の5月5日');
  assert.match(moved.note, /2027年の節句は生まれて25日後のため、翌年/);
  // 境目：ちょうど1か月後が節句なら回さない（1か月「未満」だけ回す）
  assert.equal(byKey(A.events({ y: 2027, m: 4, d: 5 }, { sex: 'boy', sekkuDelay: 1 }))['sekku-boy'], '2027-5-5');
  assert.equal(byKey(A.events({ y: 2027, m: 4, d: 6 }, { sex: 'boy', sekkuDelay: 1 }))['sekku-boy'], '2028-5-5');
  // 12月生まれの女の子：3月3日は2か月以上あと
  assert.equal(byKey(A.events({ y: 2026, m: 12, d: 18 }, { sex: 'girl', sekkuDelay: 2 }))['sekku-girl'], '2027-3-3');
  assert.equal(byKey(A.events({ y: 2026, m: 12, d: 18 }, { sex: 'girl', sekkuDelay: 3 }))['sekku-girl'], '2028-3-3');
});

test('対応範囲の端と入力の誤り', () => {
  assert.equal(A.events({ y: 2027, m: 2, d: 29 }), null);
  assert.equal(A.events({ y: 2027, m: 13, d: 1 }), null);
  // 2099年生まれ：2100年の行事は六曜なし（null）。日付は出す
  const late = A.events({ y: 2099, m: 12, d: 1 });
  assert.equal(byKey(late).tanjo, '2100-12-1');
  assert.equal(late.find((e) => e.key === 'tanjo').rokuyo, null);
  assert.ok(late.find((e) => e.key === 'oshichiya').rokuyo);
  assert.doesNotMatch(A.toText({ y: 2099, m: 12, d: 1 }, late), /null|undefined/);
});

test('コピー用の文', () => {
  const birth = { y: 2026, m: 12, d: 18 };
  const lines = A.toText(birth, A.events(birth, { sex: 'girl' })).split('\n');
  assert.equal(lines[0], '生年月日：2026年12月18日');
  assert.equal(lines[1], `お七夜（命名）：2026年12月24日（木） ${kyureki.rokuyo(2026, 12, 24)}`);
  assert.equal(lines.length, 7);
});

test('ページ：共通の head・ナビ・相互リンク', () => {
  const root = path.join(__dirname, '..');
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const html = read('akachan/index.html');
  assert.match(html, /<script src="\.\.\/assets\/js\/analytics\.js"><\/script>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/koyomi\.lighthousemoon-lab\.com\/akachan\/">/);
  assert.match(html, /og:image" content="https:\/\/koyomi\.lighthousemoon-lab\.com\/assets\/img\/ogp\/ogp-akachan\.png"/);
  assert.match(html, /twitter:card/);
  assert.match(html, /<script src="\.\.\/assets\/js\/kyureki\.js"><\/script>/);
  assert.ok(fs.existsSync(path.join(root, 'assets/img/ogp/ogp-akachan.png')));
  assert.match(html, /href="\.\.\/akachan\/index\.html" aria-current="page"/);
  // 全ページのナビとトップ・sitemap・六曜ページから来られる
  for (const f of ['index.html', 'wareki/index.html', 'gakureki/index.html', 'kyodai/index.html', 'shokureki/index.html',
    'rokuyo/index.html', 'yakudoshi/index.html', 'about/index.html', 'contact/index.html', 'privacy/index.html']) {
    assert.match(read(f), /<li><a href="(\.\.\/)?akachan\/index\.html"( aria-current="page")?>赤ちゃんの行事日<\/a><\/li>/, f);
  }
  assert.match(read('index.html'), /tool-list__name">赤ちゃんの行事日カレンダー/);
  assert.match(read('sitemap.xml'), /\/akachan\/<\/loc>/);
  assert.match(read('rokuyo/index.html'), /href="\.\.\/akachan\/index\.html">赤ちゃんの行事日カレンダー/);
});
