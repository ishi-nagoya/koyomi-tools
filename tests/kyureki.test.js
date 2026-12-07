const test = require('node:test');
const assert = require('node:assert/strict');
const kyureki = require('../assets/js/kyureki.js');

// 旧暦の元日（旧正月）
const NEW_YEARS = [
  [2012, 1, 23], [2013, 2, 10], [2014, 1, 31], [2015, 2, 19], [2016, 2, 8],
  [2017, 1, 28], [2018, 2, 16], [2019, 2, 5], [2020, 1, 25], [2021, 2, 12],
  [2022, 2, 1], [2023, 1, 22], [2024, 2, 10], [2025, 1, 29], [2026, 2, 17],
  [2027, 2, 7], [2028, 1, 27] // 2027・2028年は中国（春節）より1日遅い
];

test('旧正月の日付', () => {
  for (const [y, m, d] of NEW_YEARS) {
    const k = kyureki.fromDate(y, m, d);
    assert.deepEqual({ month: k.month, day: k.day, leap: k.leap }, { month: 1, day: 1, leap: false }, `${y}-${m}-${d}`);
    assert.equal(k.year, y);
    assert.equal(kyureki.rokuyo(y, m, d), '先勝', `${y}-${m}-${d} の六曜`);
    const prev = kyureki.fromDate(y, m, d - 1 || 1);
    if (d > 1) assert.equal(prev.month, 12, `${y}-${m}-${d - 1} は12月`);
  }
});

// 閏月の初日
const LEAP_MONTHS = [
  [2012, 4, 21, 3], [2014, 10, 24, 9], [2017, 6, 24, 5], [2020, 5, 23, 4],
  [2023, 3, 22, 2], [2025, 7, 25, 6]
];

test('閏月', () => {
  for (const [y, m, d, month] of LEAP_MONTHS) {
    const k = kyureki.fromDate(y, m, d);
    assert.deepEqual({ month: k.month, day: k.day, leap: k.leap }, { month: month, day: 1, leap: true }, `${y}-${m}-${d}`);
  }
});

test('六曜の具体例', () => {
  assert.equal(kyureki.rokuyo(2024, 1, 1), '赤口');
  assert.equal(kyureki.label(kyureki.fromDate(2024, 1, 1)), '11月20日');
});

test('範囲外は null', () => {
  assert.equal(kyureki.fromDate(1900, 6, 1), null);
  assert.equal(kyureki.fromDate(2100, 1, 1), null);
});

test('1901〜2099年の全日付で旧暦が求まり、日付が連続する', () => {
  const jdn = require('../assets/js/jdn.js');
  const start = jdn.toJdn(1901, 2, 20);
  const end = jdn.toJdn(2099, 12, 31);
  let prev = null;
  for (let j = start; j <= end; j++) {
    const { y, m, d } = jdn.fromJdn(j);
    const k = kyureki.fromDate(y, m, d);
    assert.ok(k, `${y}-${m}-${d}`);
    assert.ok(k.day >= 1 && k.day <= 30, `${y}-${m}-${d} day=${k.day}`);
    if (prev && k.day !== 1) assert.equal(k.day, prev.day + 1, `${y}-${m}-${d}`);
    prev = k;
  }
});

test('範囲の端（1901年1月・2099年12月）', () => {
  assert.equal(kyureki.label(kyureki.fromDate(1901, 1, 1)), '11月11日');
  assert.equal(kyureki.fromDate(1901, 1, 1).year, 1900);
  assert.equal(kyureki.rokuyo(1901, 1, 1), '先負');
  assert.equal(kyureki.label(kyureki.fromDate(2099, 12, 31)), '11月20日');
});

test('新月が日本時間0時のすぐ前後にある日（実際の暦と照合済み）', () => {
  // 2005-12-02 00:01 JST、2012-06-20 00:02 JST、2017-02-26 23:58 JST の新月
  assert.equal(kyureki.label(kyureki.fromDate(2005, 12, 2)), '11月1日');
  assert.equal(kyureki.label(kyureki.fromDate(2012, 6, 20)), '5月1日');
  assert.equal(kyureki.label(kyureki.fromDate(2017, 2, 26)), '2月1日');
  // 中気が0時の15分後：2012年閏3月、2017年閏5月（上の「閏月」テスト）が正しく出ること
  assert.equal(kyureki.label(kyureki.fromDate(2033, 12, 22)), '閏11月1日');
});

test('日の干支', () => {
  assert.equal(kyureki.kanshi(2000, 1, 1), '戊午');
  assert.equal(kyureki.kanshi(2024, 1, 1), '甲子');
});

function daysWith(year, name) {
  const jdn = require('../assets/js/jdn.js');
  const out = [];
  for (let j = jdn.toJdn(year, 1, 1); j <= jdn.toJdn(year, 12, 31); j++) {
    const q = jdn.fromJdn(j);
    if (kyureki.rekichu(q.y, q.m, q.d).includes(name)) out.push(q.m + '/' + q.d);
  }
  return out;
}

test('天赦日', () => {
  assert.deepEqual(daysWith(2025, '天赦日'), ['3/10', '5/25', '7/24', '8/7', '10/6', '12/21']);
  assert.deepEqual(daysWith(2026, '天赦日'), ['3/5', '5/4', '5/20', '7/19', '10/1', '12/16']);
  assert.deepEqual(kyureki.rekichu(2024, 1, 1), ['天赦日', '一粒万倍日']);
});

test('一粒万倍日（2026年）', () => {
  assert.deepEqual(daysWith(2026, '一粒万倍日'), [
    '1/1', '1/2', '1/5', '1/14', '1/17', '1/26', '1/29', '2/8', '2/13', '2/20', '2/25',
    '3/4', '3/5', '3/12', '3/17', '3/24', '3/29', '4/8', '4/11', '4/20', '4/23',
    '5/2', '5/5', '5/6', '5/17', '5/18', '5/29', '5/30', '6/12', '6/13', '6/24', '6/25',
    '7/6', '7/7', '7/10', '7/19', '7/22', '7/31', '8/3', '8/13', '8/18', '8/25', '8/30',
    '9/6', '9/7', '9/14', '9/19', '9/26', '10/1', '10/11', '10/14', '10/23', '10/26',
    '11/4', '11/7', '11/8', '11/19', '11/20', '12/1', '12/2', '12/15', '12/16', '12/27', '12/28'
  ]);
  assert.equal(kyureki.rekichu(1900, 1, 1), null);
});

test('新月が0時にごく近く、1日ずれうる月の注意', () => {
  assert.equal(kyureki.isUncertain(2097, 1, 13), true);   // 新月 23:59:54 ごろ
  assert.equal(kyureki.isUncertain(2074, 8, 22), true);
  assert.equal(kyureki.isUncertain(2005, 12, 2), false);  // 過去は実際の暦で確認済み
  assert.equal(kyureki.isUncertain(2027, 2, 7), false);
});
