const test = require('node:test');
const assert = require('node:assert/strict');
const gakureki = require('../assets/js/gakureki.js');

test('学年の区切り（4月1日生まれは早生まれ）', () => {
  assert.equal(gakureki.elementaryEntryYear(2000, 4, 1), 2006);
  assert.equal(gakureki.elementaryEntryYear(2000, 4, 2), 2007);
  assert.equal(gakureki.elementaryEntryYear(2001, 1, 1), 2007);
  assert.equal(gakureki.elementaryEntryYear(2000, 12, 31), 2007);
});

test('1990年5月10日生まれの学歴', () => {
  const rows = gakureki.timeline(1990, 5, 10).rows;
  const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));
  assert.equal(byLabel['小学校 入学'].year, 1997);
  assert.equal(byLabel['中学校 卒業'].year, 2006);
  assert.equal(byLabel['高等学校 卒業'].year, 2009);
  assert.equal(byLabel['大学（4年制）卒業'].year, 2013);
  assert.equal(byLabel['大学（4年制）卒業'].wareki.era, '平成');
  assert.equal(byLabel['大学（4年制）卒業'].wareki.year, 25);
});

test('改元をまたぐ年の和暦（2019年4月入学は平成31年）', () => {
  const rows = gakureki.timeline(2012, 6, 1).rows;
  const first = rows[0];
  assert.equal(first.year, 2019);
  assert.equal(first.wareki.era, '平成');
  assert.equal(first.wareki.year, 31);
});

test('浪人年数は大学以降だけずれる', () => {
  const rows = gakureki.timeline(1990, 5, 10, { ronin: 1 }).rows;
  const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));
  assert.equal(byLabel['高等学校 卒業'].year, 2009);
  assert.equal(byLabel['大学・短大・専門学校 入学'].year, 2010);
  assert.equal(byLabel['大学（4年制）卒業'].year, 2014);
});

const PAST = { y: 2100, m: 1, d: 1 }; // すべて過去扱いにする「今日」
const texts = (t) => t.rows.map((r) => `${r.year}/${r.month} ${r.text}`);

test('isEarly：1月1日〜4月1日が早生まれ', () => {
  assert.equal(gakureki.isEarly(1, 1), true);
  assert.equal(gakureki.isEarly(3, 31), true);
  assert.equal(gakureki.isEarly(4, 1), true);
  assert.equal(gakureki.isEarly(4, 2), false);
  assert.equal(gakureki.isEarly(12, 31), false);
});

test('resume：4年制大学（中学校卒業から）', () => {
  const t = gakureki.resume(1990, 5, 10, { course: 'univ4', today: PAST });
  assert.deepEqual(texts(t), [
    '2006/3 ○○中学校 卒業',
    '2006/4 ○○高等学校 ○○科 入学',
    '2009/3 ○○高等学校 ○○科 卒業',
    '2009/4 ○○大学 ○○学部 ○○学科 入学',
    '2013/3 ○○大学 ○○学部 ○○学科 卒業'
  ]);
});

test('resume：4月1日生まれと4月2日生まれで1学年ずれる', () => {
  const a = gakureki.resume(2000, 4, 1, { course: 'high', today: PAST });
  const b = gakureki.resume(2000, 4, 2, { course: 'high', today: PAST });
  assert.equal(a.early, true);
  assert.equal(b.early, false);
  assert.equal(a.rows.at(-1).year, 2018);
  assert.equal(b.rows.at(-1).year, 2019);
});

test('resume：小学校から表示', () => {
  const t = gakureki.resume(1990, 5, 10, { course: 'high', includeElementary: true, today: PAST });
  assert.deepEqual(texts(t).slice(0, 4), [
    '1997/4 ○○小学校 入学',
    '2003/3 ○○小学校 卒業',
    '2003/4 ○○中学校 入学',
    '2006/3 ○○中学校 卒業'
  ]);
  assert.equal(t.rows.length, 6);
});

test('resume：浪人と留年・休学', () => {
  const t = gakureki.resume(1990, 5, 10, { course: 'univ4', ronin: 1, delay: 2, today: PAST });
  const r = t.rows;
  assert.equal(r[2].year, 2009); // 高校卒業は変わらない
  assert.equal(r[3].year, 2010); // 大学入学は浪人1年
  assert.equal(r[4].year, 2016); // 4年＋留年2年
});

test('resume：高校で終わる場合、留年は高校卒業に反映し浪人は無視', () => {
  const t = gakureki.resume(1990, 5, 10, { course: 'high', ronin: 2, delay: 1, today: PAST });
  assert.equal(t.rows.length, 3);
  assert.equal(t.rows[2].year, 2010);
});

test('resume：6年制大学・高専・短大・専門3年', () => {
  const last = (course) => gakureki.resume(1990, 5, 10, { course, today: PAST }).rows.at(-1);
  assert.equal(last('univ6').year, 2015);
  assert.equal(last('tandai').year, 2011);
  assert.equal(last('senmon3').year, 2012);
  const k = gakureki.resume(1990, 5, 10, { course: 'kosen', today: PAST });
  assert.deepEqual(texts(k), [
    '2006/3 ○○中学校 卒業',
    '2006/4 ○○高等専門学校 ○○学科 入学',
    '2011/3 ○○高等専門学校 ○○学科 卒業'
  ]);
});

test('resume：大学院は「修了」、留年は学部に反映', () => {
  const t = gakureki.resume(1990, 5, 10, { course: 'doctor', delay: 1, today: PAST });
  assert.deepEqual(texts(t).slice(4), [
    '2014/3 ○○大学 ○○学部 ○○学科 卒業',
    '2014/4 ○○大学大学院 ○○研究科 ○○専攻 修士課程 入学',
    '2016/3 ○○大学大学院 ○○研究科 ○○専攻 修士課程 修了',
    '2016/4 ○○大学大学院 ○○研究科 ○○専攻 博士後期課程 入学',
    '2019/3 ○○大学大学院 ○○研究科 ○○専攻 博士後期課程 修了'
  ]);
});

test('resume：未来の卒業は「見込み」、未来の入学は「予定」', () => {
  const today = { y: 2026, m: 12, d: 7 };
  const t = gakureki.resume(2004, 6, 1, { course: 'master', today });
  const last3 = texts(t).slice(-3);
  assert.deepEqual(last3, [
    '2027/3 ○○大学 ○○学部 ○○学科 卒業見込み',
    '2027/4 ○○大学大学院 ○○研究科 ○○専攻 修士課程 入学予定',
    '2029/3 ○○大学大学院 ○○研究科 ○○専攻 修士課程 修了見込み'
  ]);
  // 3月31日当日は卒業済み
  const g = gakureki.resume(2004, 6, 1, { course: 'univ4', today: { y: 2027, m: 3, d: 31 } });
  assert.equal(g.rows.at(-1).text, '○○大学 ○○学部 ○○学科 卒業');
});

test('resume：不正な日付は null', () => {
  assert.equal(gakureki.resume(2001, 2, 29), null);
  assert.equal(gakureki.resume(2000, 13, 1), null);
});

test('和暦の表示：2019年3月卒業・4月入学は平成31年、1989年は平成元年', () => {
  const t = gakureki.resume(2000, 6, 1, { course: 'univ4', ronin: 0, today: PAST });
  // 高校卒業 2019/3、大学入学 2019/4
  assert.equal(gakureki.yearText(t.rows[2], 'wareki'), '平成31年');
  assert.equal(gakureki.yearText(t.rows[3], 'wareki'), '平成31年');
  assert.equal(gakureki.yearText(t.rows[4], 'wareki'), '令和5年');
  assert.equal(gakureki.yearText(t.rows[4], 'seireki'), '2023年');
  const h = gakureki.resume(1973, 5, 1, { course: 'high', today: PAST });
  assert.equal(h.rows[0].year, 1989); // 中学校卒業 1989/3
  assert.equal(gakureki.yearText(h.rows[0], 'wareki'), '平成元年');
});

test('toText：タブ区切りでコピーできる', () => {
  const t = gakureki.resume(1990, 5, 10, { course: 'high', today: PAST });
  assert.equal(gakureki.toText(t.rows, 'wareki'),
    '学歴\n平成18年\t3月\t○○中学校 卒業\n平成18年\t4月\t○○高等学校 ○○科 入学\n平成21年\t3月\t○○高等学校 ○○科 卒業');
});
