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

const fs = require('node:fs');
const path = require('node:path');
const hayamiPage = fs.readFileSync(path.join(__dirname, '../gakureki/index.html'), 'utf8').replace(/\r\n/g, '\n');

test('何年卒：浪人・留年、学校の種類を反映する', () => {
  const f = (o) => gakureki.sotsuText(gakureki.resume(2004, 6, 1, o).rows);
  assert.equal(f({ course: 'univ4' }), '27卒（2027年3月卒業）');
  assert.equal(f({ course: 'univ4', ronin: 1 }), '28卒（2028年3月卒業）');
  assert.equal(f({ course: 'univ4', ronin: 1, delay: 2 }), '30卒（2030年3月卒業）');
  assert.equal(f({ course: 'high', ronin: 1 }), '23卒（2023年3月卒業）');
  assert.equal(f({ course: 'kosen' }), '25卒（2025年3月卒業）');
  assert.equal(f({ course: 'tandai' }), '25卒（2025年3月卒業）');
  assert.equal(f({ course: 'senmon3' }), '26卒（2026年3月卒業）');
  assert.equal(f({ course: 'univ6' }), '29卒（2029年3月卒業）');
  assert.equal(f({ course: 'master', delay: 1 }), '30卒（2030年3月修了）');
  assert.equal(f({ course: 'doctor' }), '32卒（2032年3月修了）');
});

test('何年卒：4月1日と4月2日の境目、2000年代は2桁', () => {
  const f = (y, m, d) => gakureki.sotsuText(gakureki.resume(y, m, d, { course: 'univ4' }).rows);
  assert.equal(f(2004, 4, 1), '26卒（2026年3月卒業）');
  assert.equal(f(2004, 4, 2), '27卒（2027年3月卒業）');
  assert.equal(f(2005, 4, 1), '27卒（2027年3月卒業）');
  assert.equal(gakureki.sotsu(1999), '99卒');
  assert.equal(gakureki.sotsu(2000), '00卒');
  assert.equal(gakureki.sotsu(2005), '05卒');
});

test('何年卒はコピーの内容に入らない', () => {
  const text = gakureki.toText(gakureki.resume(2004, 6, 1, { course: 'univ4' }).rows, 'seireki');
  assert.doesNotMatch(text, /\d卒/);
});

test('早見表：改元の年の和暦', () => {
  const w = (fy, i) => gakureki.yearText(gakureki.hayamiRow(fy).years[i], 'wareki');
  assert.equal(w(1982, 0), '平成元年'); // 1989年4月 小学校入学
  assert.equal(w(1966, 4), '平成元年'); // 1989年3月 大学卒業
  assert.equal(w(2000, 3), '平成31年'); // 2019年3月 高校卒業・4月 大学入学
  assert.equal(w(1996, 4), '平成31年'); // 2019年3月 大学卒業
  assert.equal(w(1997, 4), '令和2年');
});

test('HTMLに載せた早見表：1960〜2011年度が抜けなく並び、生成結果と一致する', () => {
  const found = [...hayamiPage.matchAll(/<details class="yk-year" data-from="(\d+)" data-to="(\d+)"( open)?>[\s\S]*?<\/details>/g)];
  const years = [];
  for (const f of found) {
    assert.equal(f[0], gakureki.hayamiHtml(Number(f[1]), Number(f[2]), Boolean(f[3])));
    for (let y = Number(f[2]); y >= Number(f[1]); y--) years.push(y);
  }
  assert.deepEqual(years, Array.from({ length: 52 }, (_, i) => 2011 - i));
});

test('HTMLに載せた早見表の各行が、年度内のどの誕生日の計算結果とも一致する', () => {
  const rows = [...hayamiPage.matchAll(/<tr><td><strong>(\d+)年度生まれ<\/strong>.*<\/tr>/g)];
  assert.equal(rows.length, 52);
  for (const [html, fyText] of rows) {
    const fy = Number(fyText);
    const cells = [...html.matchAll(/<td>(.*?)<\/td>/g)].slice(1).map((c) => c[1]);
    const printed = cells.map((c) => Number(c.match(/(\d{4})年/)[1]));
    const eras = cells.map((c) => c.match(/yk-era">(.*?)</)[1]);
    for (const b of [[fy, 4, 2], [fy, 12, 31], [fy + 1, 1, 1], [fy + 1, 4, 1]]) {
      const r = gakureki.resume(...b, { course: 'univ4', includeElementary: true, today: PAST }).rows;
      // 小入, 小卒, 中入, 中卒, 高入, 高卒, 大入, 大卒
      const p = printed;
      assert.deepEqual(r.map((x) => x.year), [p[0], p[1], p[1], p[2], p[2], p[3], p[3], p[4]]);
      const e = eras;
      assert.deepEqual(r.map((x) => gakureki.yearText(x, 'wareki')), [e[0], e[1], e[1], e[2], e[2], e[3], e[3], e[4]]);
      assert.ok(cells[4].startsWith('<strong>' + gakureki.sotsuText(r).split('（')[0] + '</strong>'));
    }
    // 境目の外側（4月1日と翌年4月2日）は別の行になる
    assert.equal(gakureki.elementaryEntryYear(fy, 4, 1), printed[0] - 1);
    assert.equal(gakureki.elementaryEntryYear(fy + 1, 4, 2), printed[0] + 1);
  }
});
