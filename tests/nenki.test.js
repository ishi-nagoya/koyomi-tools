const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const N = require('../assets/js/nenki.js');
const kyureki = require('../assets/js/kyureki.js');

const ymd = (e) => `${e.y}-${e.m}-${e.d}`;
const byKey = (list) => Object.fromEntries(list.map((e) => [e.key, ymd(e)]));

test('基本（2026年12月18日が命日・初めの設定）：忌日は年をまたぐ', () => {
  const list = N.schedule({ y: 2026, m: 12, d: 18 });
  assert.deepEqual(byKey(list), {
    shonanoka: '2026-12-24', futanano: '2026-12-31', minano: '2027-1-7', yonano: '2027-1-14',
    itsunano: '2027-1-21', munano: '2027-1-28', shijuku: '2027-2-4', hyakka: '2027-3-27',
    kai1: '2027-12-18', kai3: '2028-12-18', kai7: '2032-12-18', kai13: '2038-12-18',
    kai17: '2042-12-18', kai23: '2048-12-18', kai27: '2052-12-18', kai33: '2058-12-18'
  });
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].jdn <= list[i].jdn);
  for (const e of list) assert.equal(e.rokuyo, kyureki.rokuyo(e.y, e.m, e.d));
  const shijuku = list.find((e) => e.key === 'shijuku');
  assert.equal(shijuku.weekday, '木');
  assert.equal(shijuku.basis, '命日を1日目として49日目');
  assert.equal(shijuku.wareki, '令和9年');
  assert.equal(list.find((e) => e.key === 'kai3').basis, '命日から満2年（亡くなった年を1回目と数えて3回目）');
  assert.equal(list.find((e) => e.key === 'kai1').basis, '命日から満1年');
});

test('回忌の数え方：一周忌は満1年、n回忌は満 n−1 年', () => {
  assert.equal(N.kaikiYears(1), 1);
  assert.equal(N.kaikiYears(3), 2);
  assert.equal(N.kaikiYears(7), 6);
  assert.equal(N.kaikiYears(33), 32);
  assert.equal(N.kaikiYears(50), 49);
});

test('命日の前日を1日目にすると、忌日だけ1日前になる', () => {
  const a = byKey(N.schedule({ y: 2026, m: 12, d: 18 }));
  const b = byKey(N.schedule({ y: 2026, m: 12, d: 18 }, { count: 'eve' }));
  assert.equal(b.shonanoka, '2026-12-23');
  assert.equal(b.shijuku, '2027-2-3');
  assert.equal(b.hyakka, '2027-3-26');
  assert.equal(b.kai1, a.kai1);
  assert.equal(b.kai33, a.kai33);
});

test('月末の命日（1月31日）：2月をまたぐ忌日', () => {
  const k = byKey(N.schedule({ y: 2027, m: 1, d: 31 }));
  assert.equal(k.shonanoka, '2027-2-6');
  assert.equal(k.yonano, '2027-2-27');
  assert.equal(k.itsunano, '2027-3-6');
  assert.equal(k.shijuku, '2027-3-20');
  assert.equal(k.hyakka, '2027-5-10');
  assert.equal(k.kai1, '2028-1-31');
  // うるう年の2月をまたぐと1日ずれる
  assert.equal(byKey(N.schedule({ y: 2028, m: 1, d: 31 })).shijuku, '2028-3-19');
});

test('2月29日の命日：うるう年でない年は2月28日', () => {
  const list = N.schedule({ y: 2024, m: 2, d: 29 }, { fifty: true });
  const k = byKey(list);
  assert.equal(k.kai1, '2025-2-28');
  assert.equal(k.kai3, '2026-2-28');
  assert.equal(k.kai7, '2030-2-28');
  assert.equal(k.kai13, '2036-2-29');
  assert.equal(k.kai33, '2056-2-29');
  assert.equal(k.kai50, '2073-2-28');
  assert.match(list.find((e) => e.key === 'kai1').note, /2月28日/);
  assert.equal(list.find((e) => e.key === 'kai13').note, '');
  assert.equal(k.shonanoka, '2024-3-6');
});

test('二十三・二十七回忌と二十五回忌の切り替え、五十回忌', () => {
  const keys = (o) => N.schedule({ y: 2000, m: 5, d: 1 }, o).filter((e) => e.group === 'nenki').map((e) => e.key);
  assert.deepEqual(keys(), ['kai1', 'kai3', 'kai7', 'kai13', 'kai17', 'kai23', 'kai27', 'kai33']);
  assert.deepEqual(keys({ set: '25' }), ['kai1', 'kai3', 'kai7', 'kai13', 'kai17', 'kai25', 'kai33']);
  assert.deepEqual(keys({ set: 'all' }), ['kai1', 'kai3', 'kai7', 'kai13', 'kai17', 'kai23', 'kai25', 'kai27', 'kai33']);
  assert.deepEqual(keys({ fifty: true }).slice(-1), ['kai50']);
  assert.equal(ymd(N.schedule({ y: 2000, m: 5, d: 1 }, { set: '25' }).find((e) => e.key === 'kai25')), '2024-5-1');
});

test('過ぎた法要と次の法要', () => {
  const list = N.schedule({ y: 2024, m: 2, d: 29 }, { today: { y: 2026, m: 12, d: 18 } });
  assert.equal(list.find((e) => e.key === 'kai3').past, true);
  assert.equal(list.find((e) => e.key === 'kai7').past, false);
  assert.equal(N.next(list).key, 'kai7');
  // 今日が法要の日なら、それを次とする
  const today = N.schedule({ y: 2026, m: 12, d: 18 }, { today: { y: 2027, m: 2, d: 4 } });
  assert.equal(N.next(today).key, 'shijuku');
  assert.equal(N.next(N.schedule({ y: 2026, m: 12, d: 18 })), null);
});

test('六曜の対応範囲外（2099年より後）は null', () => {
  const list = N.schedule({ y: 2080, m: 6, d: 1 }, { fifty: true });
  assert.equal(list.find((e) => e.key === 'kai50').y, 2129);
  assert.equal(list.find((e) => e.key === 'kai50').rokuyo, null);
});

test('正しくない日付', () => {
  assert.equal(N.schedule({ y: 2025, m: 2, d: 29 }), null);
  assert.equal(N.schedule(null), null);
});

test('コピー用の文', () => {
  const list = N.schedule({ y: 2026, m: 12, d: 18 });
  const w = N.toText({ y: 2026, m: 12, d: 18 }, list, 'wareki').split('\n');
  assert.equal(w[0], '命日：令和8年12月18日');
  assert.equal(w[1], '初七日（しょなのか）：令和8年12月24日（木） 友引');
  assert.equal(w[w.length - 1], '※日にちは目安です。');
  const s = N.toText({ y: 2026, m: 12, d: 18 }, list, 'seireki').split('\n');
  assert.equal(s[0], '命日：2026年12月18日');
  assert.match(s.join('\n'), /^七七日（なななのか）・四十九日：2027年2月4日（木） 先負$/m);
});

test('ページ：共通の head と、ナビ・トップ・about・sitemap への追加', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'nenki/index.html'), 'utf8');
  assert.match(html, /<script src="\.\.\/assets\/js\/analytics\.js"><\/script>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/koyomi\.lighthousemoon-lab\.com\/nenki\/">/);
  assert.match(html, /og:image" content="https:\/\/koyomi\.lighthousemoon-lab\.com\/assets\/img\/ogp\/ogp-nenki\.png"/);
  assert.ok(fs.existsSync(path.join(root, 'assets/img/ogp/ogp-nenki.png')));
  assert.match(html, /twitter:card/);
  assert.match(html, /<script src="\.\.\/assets\/js\/kyureki\.js"><\/script>/);
  assert.match(html, /目安/);
  for (const f of ['index.html', 'about/index.html', 'privacy/index.html', 'contact/index.html', 'wareki/index.html', 'gakureki/index.html',
    'kyodai/index.html', 'shokureki/index.html', 'rokuyo/index.html', 'akachan/index.html', 'yakudoshi/index.html']) {
    assert.match(fs.readFileSync(path.join(root, f), 'utf8'), /nenki\/index\.html/, f);
  }
  assert.match(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), /class="tool-list__item">\s*<a href="nenki\/index\.html">/);
  assert.match(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'), /<loc>https:\/\/koyomi\.lighthousemoon-lab\.com\/nenki\/<\/loc>/);
});
