const test = require('node:test');
const assert = require('node:assert/strict');
const wareki = require('../assets/js/wareki.js');

test('改元日の前後で元号が切り替わる', () => {
  assert.equal(wareki.fromDate(2019, 4, 30).label, '平成31年4月30日');
  assert.equal(wareki.fromDate(2019, 5, 1).label, '令和元年5月1日');
  assert.equal(wareki.fromDate(1989, 1, 7).label, '昭和64年1月7日');
  assert.equal(wareki.fromDate(1989, 1, 8).label, '平成元年1月8日');
  assert.equal(wareki.fromDate(1926, 12, 24).label, '大正15年12月24日');
  assert.equal(wareki.fromDate(1926, 12, 25).label, '昭和元年12月25日');
  assert.equal(wareki.fromDate(1912, 7, 29).label, '明治45年7月29日');
  assert.equal(wareki.fromDate(1912, 7, 30).label, '大正元年7月30日');
  assert.equal(wareki.fromDate(1873, 1, 1).label, '明治6年1月1日');
  assert.equal(wareki.fromDate(2026, 12, 7).label, '令和8年12月7日');
});

test('対象外・不正な日付は null', () => {
  assert.equal(wareki.fromDate(1872, 12, 31), null);
  assert.equal(wareki.fromDate(2023, 2, 29), null);
});

test('西暦年 → 和暦（改元の年は2つ）', () => {
  assert.deepEqual(wareki.fromYear(2019).map((r) => r.label), ['平成31年', '令和元年']);
  assert.deepEqual(wareki.fromYear(1989).map((r) => r.label), ['昭和64年', '平成元年']);
  assert.deepEqual(wareki.fromYear(2000).map((r) => r.label), ['平成12年']);
  assert.deepEqual(wareki.fromYear(1926).map((r) => r.label), ['大正15年', '昭和元年']);
  const r = wareki.fromYear(1989);
  assert.deepEqual(r[0].to, { m: 1, d: 7 });
  assert.deepEqual(r[1].from, { m: 1, d: 8 });
});

test('和暦 → 西暦', () => {
  assert.equal(wareki.toSeireki('昭和', 50).year, 1975);
  assert.equal(wareki.toSeireki('平成', 31).valid, true);
  assert.equal(wareki.toSeireki('平成', 32).valid, false);
  assert.equal(wareki.toSeireki('平成', 32).year, 2020);
  assert.equal(wareki.toSeireki('令和', 8).year, 2026);
  assert.deepEqual(wareki.toSeireki('昭和', 64).to, { m: 1, d: 7 });
  assert.equal(wareki.toSeireki('大正', 16).valid, false);
});

test('和暦の年月日 → 西暦（改元の境界）', () => {
  const a = wareki.toDate('平成', 31, 4, 30);
  assert.equal(a.valid, true);
  assert.deepEqual([a.y, a.m, a.d], [2019, 4, 30]);
  const b = wareki.toDate('平成', 31, 5, 1);
  assert.equal(b.valid, false);
  assert.equal(b.actual.label, '令和元年5月1日');
  const c = wareki.toDate('令和', 1, 4, 1);
  assert.equal(c.valid, false);
  assert.equal(c.actual.label, '平成31年4月1日');
  assert.equal(wareki.toDate('昭和', 64, 1, 7).valid, true);
  assert.equal(wareki.toDate('昭和', 64, 1, 8).actual.label, '平成元年1月8日');
  assert.equal(wareki.toDate('平成', 1, 1, 8).valid, true);
  assert.equal(wareki.toDate('昭和', 1, 12, 24).actual.label, '大正15年12月24日');
  assert.equal(wareki.toDate('大正', 1, 7, 30).valid, true);
  assert.equal(wareki.toDate('平成', 32, 5, 1).actual.label, '令和2年5月1日');
});

test('和暦の年月日：旧暦の時代・存在しない日付', () => {
  const r = wareki.toDate('明治', 5, 12, 2);
  assert.equal(r.beforeMin, true);
  assert.equal(r.valid, false);
  assert.equal(r.actual, null);
  assert.equal(wareki.toDate('明治', 6, 1, 1).valid, true);
  assert.equal(wareki.toDate('令和', 5, 2, 29), null);
  assert.equal(wareki.toDate('令和', 6, 2, 29).valid, true);
  assert.equal(wareki.toDate('慶応', 1, 1, 1), null);
  assert.equal(wareki.toDate('令和', 0, 1, 1), null);
});

test('入力文字列の読み取り（全角・元年）', () => {
  assert.equal(wareki.parseNumber('1975'), 1975);
  assert.equal(wareki.parseNumber('１９７５'), 1975);
  assert.equal(wareki.parseNumber(' 50 '), 50);
  assert.equal(wareki.parseNumber('元'), 1);
  assert.equal(wareki.parseNumber('元年'), 1);
  assert.equal(wareki.parseNumber('12年'), 12);
  assert.ok(Number.isNaN(wareki.parseNumber('')));
  assert.ok(Number.isNaN(wareki.parseNumber('1.5')));
  assert.ok(Number.isNaN(wareki.parseNumber('-3')));
  assert.ok(Number.isNaN(wareki.parseNumber('abc')));
});

test('干支', () => {
  assert.deepEqual(wareki.eto(2026), { shi: '午', kanshi: '丙午' });
  assert.deepEqual(wareki.eto(1966), { shi: '午', kanshi: '丙午' });
  assert.deepEqual(wareki.eto(2024), { shi: '辰', kanshi: '甲辰' });
  assert.deepEqual(wareki.eto(1984), { shi: '子', kanshi: '甲子' });
  assert.deepEqual(wareki.eto(1900), { shi: '子', kanshi: '庚子' });
});

test('既存の戻り値は変わらない（入学・卒業年ツールが利用）', () => {
  assert.deepEqual(wareki.fromDate(2019, 4, 1), { era: '平成', year: 31, label: '平成31年4月1日' });
  assert.deepEqual(wareki.fromYear(1868).map((r) => r.label), ['明治元年']);
  assert.deepEqual(wareki.fromYear(1867), []);
});
