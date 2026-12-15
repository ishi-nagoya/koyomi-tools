const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../assets/js/shokureki.js');

const today = { y: 2026, m: 12, d: 15 };
const job = (sy, sm, ey, em, name) => ({ name: name || '', start: { y: sy, m: sm }, end: ey ? { y: ey, m: em } : null, current: !ey });

test('在職期間の表記', () => {
  assert.equal(S.durationText(0), '1か月未満');
  assert.equal(S.durationText(1), '1か月');
  assert.equal(S.durationText(11), '11か月');
  assert.equal(S.durationText(12), '1年');
  assert.equal(S.durationText(36), '3年');
  assert.equal(S.durationText(38), '3年2か月');
});

test('数え方：2020年4月入社〜2023年3月退社', () => {
  const s = S.monthIndex(2020, 4);
  const e = S.monthIndex(2023, 3);
  assert.equal(S.monthsBetween(s, e, 'both'), 36); // 3年
  assert.equal(S.monthsBetween(s, e, 'start'), 35); // 2年11か月
});

test('同じ月に入社して退社', () => {
  const s = S.monthIndex(2024, 6);
  assert.equal(S.monthsBetween(s, s, 'both'), 1);
  assert.equal(S.monthsBetween(s, s, 'start'), 0);
  assert.equal(S.summarize([job(2024, 6, 2024, 6)], { mode: 'start', today }).rows[0].months, 0);
});

test('年をまたぐ月数（2019年11月〜2020年2月）', () => {
  assert.equal(S.monthsBetween(S.monthIndex(2019, 11), S.monthIndex(2020, 2), 'both'), 4);
  assert.equal(S.monthsBetween(S.monthIndex(2019, 11), S.monthIndex(2020, 2), 'start'), 3);
});

test('在職中は今月までで数える', () => {
  const r = S.summarize([job(2024, 4)], { mode: 'both', today });
  assert.equal(r.rows[0].current, true);
  assert.deepEqual(r.rows[0].end, { y: 2026, m: 12 });
  assert.equal(r.rows[0].months, 33); // 2024年4月〜2026年12月
  assert.equal(S.summarize([job(2024, 4)], { mode: 'start', today }).rows[0].months, 32);
});

test('転職：空白期間と合計', () => {
  const r = S.summarize([
    job(2015, 4, 2020, 3, 'A社'),
    job(2020, 7, 2023, 6, 'B社')
  ], { mode: 'both', today });
  assert.equal(r.rows[0].months, 60);
  assert.equal(r.rows[1].months, 36);
  assert.equal(r.total, 96);
  assert.equal(r.overlap, 0);
  assert.equal(r.gaps.length, 1);
  assert.equal(r.gaps[0].months, 3); // 2020年4月〜6月
  assert.deepEqual(r.gaps[0].from, { y: 2020, m: 4 });
  assert.deepEqual(r.gaps[0].to, { y: 2020, m: 6 });
});

test('翌月に入社した場合は空白期間なし', () => {
  const r = S.summarize([job(2015, 4, 2020, 3), job(2020, 4, 2022, 3)], { mode: 'both', today });
  assert.equal(r.gaps.length, 0);
  assert.equal(r.total, 84);
  assert.equal(r.overlap, 0);
});

test('同じ月に退社と入社：入社月と退社月を両方数えると1か月重なる', () => {
  const r = S.summarize([job(2015, 4, 2020, 3), job(2020, 3, 2022, 3)], { mode: 'both', today });
  assert.equal(r.sum, 60 + 25);
  assert.equal(r.total, 84);
  assert.equal(r.overlap, 1);
  assert.equal(r.gaps.length, 0);
  const r2 = S.summarize([job(2015, 4, 2020, 3), job(2020, 3, 2022, 3)], { mode: 'start', today });
  assert.equal(r2.overlap, 0);
  assert.equal(r2.total, 83);
});

test('副業などで期間が重なる場合、合計では1回だけ数える', () => {
  const r = S.summarize([job(2018, 4, 2024, 3, '本業'), job(2020, 1, 2021, 12, '副業')], { mode: 'both', today });
  assert.equal(r.sum, 72 + 24);
  assert.equal(r.total, 72);
  assert.equal(r.overlap, 24);
  assert.equal(r.gaps.length, 0);
});

test('入社の早い順に並べ替え、空白は長く在籍した会社の退社から数える', () => {
  const r = S.summarize([
    job(2021, 4, 2022, 3, 'C'),
    job(2010, 4, 2020, 3, 'A'),
    job(2012, 1, 2013, 12, 'B')
  ], { mode: 'both', today });
  assert.deepEqual(r.rows.map((x) => x.name), ['A', 'B', 'C']);
  assert.equal(r.gaps.length, 1);
  assert.equal(r.gaps[0].after.name, 'A');
  assert.equal(r.gaps[0].months, 12); // 2020年4月〜2021年3月
});

test('入力の誤り', () => {
  assert.match(S.check(job(2020, 4, 2019, 3), today), /入社年月より前/);
  assert.match(S.check(job(2027, 1), today), /今月より後/);
  assert.match(S.check(job(2020, 4, 2027, 3), today), /在職中/);
  assert.match(S.check({ start: { y: 2020, m: 4 }, end: null, current: false }, today), /退社した年と月/);
  assert.match(S.check({ start: { y: 2020 }, end: null, current: true }, today), /入社した年と月/);
  assert.equal(S.check(job(2026, 12), today), null);
  const r = S.summarize([job(2020, 4, 2021, 3), job(2020, 4, 2019, 3)], { today });
  assert.equal(r.errors.length, 1);
  assert.equal(r.errors[0].index, 1);
});

test('和暦：改元の月', () => {
  assert.equal(S.ymText(2019, 4, 'start', 'wareki'), '平成31年4月');
  assert.equal(S.ymText(2019, 4, 'end', 'wareki'), '平成31年4月');
  assert.equal(S.ymText(2019, 5, 'start', 'wareki'), '令和元年5月');
  assert.equal(S.ymText(1989, 1, 'start', 'wareki'), '昭和64年1月');
  assert.equal(S.ymText(1989, 1, 'end', 'wareki'), '平成元年1月');
  assert.equal(S.ymText(1989, 4, 'start', 'wareki'), '平成元年4月');
  assert.equal(S.ymText(2019, 5, 'start', 'seireki'), '2019年5月');
});

test('履歴書の職歴欄の形', () => {
  const r = S.summarize([job(2020, 7, null, null, '株式会社B'), job(2015, 4, 2020, 3, '')], { mode: 'both', today });
  assert.equal(S.resumeText(r, 'wareki'), [
    '職歴',
    '平成27年\t4月\t株式会社○○ 入社',
    '令和2年\t3月\t株式会社○○ 退社',
    '令和2年\t7月\t株式会社B 入社',
    '\t\t現在に至る',
    '\t\t以上'
  ].join('\n'));
  const done = S.summarize([job(2015, 4, 2020, 3, 'A社')], { today });
  const rows = S.resumeRows(done, 'seireki');
  assert.equal(rows[rows.length - 1].text, '以上');
  assert.ok(!rows.some((l) => l.text === '現在に至る'));
});

test('一覧のコピー', () => {
  const r = S.summarize([job(2018, 4, 2024, 3, '本業'), job(2020, 1, null, null, '副業')], { mode: 'both', today });
  const text = S.listText(r, 'seireki');
  assert.match(text, /^2018年4月〜2024年3月（6年）本業$/m);
  assert.match(text, /^2020年1月〜現在（7年）副業（在職中）$/m);
  assert.match(text, /^合計 8年9か月（重なる51か月は1回だけ数えています）$/m);
  assert.match(text, /数え方：入社月と退社月の両方を数える/);
});

test('ページ：共通の head と相互リンク', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'shokureki/index.html'), 'utf8');
  assert.match(html, /<script src="\.\.\/assets\/js\/analytics\.js"><\/script>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/koyomi\.lighthousemoon-lab\.com\/shokureki\/">/);
  assert.match(html, /og:image" content="https:\/\/koyomi\.lighthousemoon-lab\.com\/assets\/img\/ogp\/ogp-koyomi\.png"/);
  assert.match(html, /twitter:card/);
  assert.match(html, /href="\.\.\/gakureki\/index\.html"/);
  assert.match(html, /資格判定には使えません/);
  const gakureki = fs.readFileSync(path.join(root, 'gakureki/index.html'), 'utf8');
  assert.match(gakureki, /href="\.\.\/shokureki\/index\.html"/);
  const top = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(top, /class="tool-list__item">\s*<a href="shokureki\/index\.html">/);
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/koyomi\.lighthousemoon-lab\.com\/shokureki\/<\/loc>/);
});

test('職歴欄は入社・退社を年月の順に並べる（期間が重なる場合・同じ月の転職）', () => {
  const r = S.summarize([
    job(2015, 4, 2020, 3, 'A'),
    job(2019, 1, 2021, 12, 'B'),
    job(2021, 12, null, null, 'C'),
    job(2018, 6, 2018, 6, 'D')
  ], { mode: 'both', today });
  assert.deepEqual(S.resumeRows(r, 'seireki').map((l) => l.year + l.month + ' ' + l.text), [
    '2015年4月 A 入社',
    '2018年6月 D 入社',
    '2018年6月 D 退社',
    '2019年1月 B 入社',
    '2020年3月 A 退社',
    '2021年12月 B 退社',
    '2021年12月 C 入社',
    ' 現在に至る',
    ' 以上'
  ]);
});
