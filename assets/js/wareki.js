/*
 * 和暦 ⇔ 西暦
 * 日付の変換は、日本がグレゴリオ暦に切り替えた 1873年1月1日（明治6年）以降を対象にする。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./jdn.js'));
  } else {
    root.Koyomi = root.Koyomi || {};
    root.Koyomi.wareki = factory(root.Koyomi.jdn);
  }
})(typeof self !== 'undefined' ? self : this, function (jdn) {
  'use strict';

  // 新しい元号から順に並べる。start は改元日（グレゴリオ暦）。
  const ERAS = [
    { name: '令和', start: { y: 2019, m: 5, d: 1 } },
    { name: '平成', start: { y: 1989, m: 1, d: 8 } },
    { name: '昭和', start: { y: 1926, m: 12, d: 25 } },
    { name: '大正', start: { y: 1912, m: 7, d: 30 } },
    { name: '明治', start: { y: 1868, m: 10, d: 23 } }
  ];

  const MIN_DATE = { y: 1873, m: 1, d: 1 };
  const MIN_YEAR = 1868;

  function eraIndex(name) {
    return ERAS.findIndex(function (e) { return e.name === name; });
  }

  function yearLabel(n) {
    return n === 1 ? '元' : String(n);
  }

  /** 西暦の日付 → 和暦。対象外なら null */
  function fromDate(y, m, d) {
    if (!jdn.isValidDate(y, m, d)) return null;
    const j = jdn.toJdn(y, m, d);
    if (j < jdn.toJdn(MIN_DATE.y, MIN_DATE.m, MIN_DATE.d)) return null;
    for (const era of ERAS) {
      if (j >= jdn.toJdn(era.start.y, era.start.m, era.start.d)) {
        const year = y - era.start.y + 1;
        return {
          era: era.name,
          year: year,
          label: era.name + yearLabel(year) + '年' + m + '月' + d + '日'
        };
      }
    }
    return null;
  }

  /**
   * 西暦の年 → その年にかかる元号（改元の年は2つ）。
   * 返す順番は古い元号から。各要素に、その元号だった期間（月日）も付ける。
   */
  function fromYear(y) {
    if (!Number.isInteger(y) || y < MIN_YEAR) return [];
    const result = [];
    for (let i = ERAS.length - 1; i >= 0; i--) {
      const era = ERAS[i];
      const next = ERAS[i - 1]; // 次の（新しい）元号
      if (era.start.y > y) continue;
      if (next && (next.start.y < y || (next.start.y === y && next.start.m === 1 && next.start.d === 1))) continue;
      const year = y - era.start.y + 1;
      const from = era.start.y === y ? { m: era.start.m, d: era.start.d } : { m: 1, d: 1 };
      let to = { m: 12, d: 31 };
      if (next && next.start.y === y) {
        const last = jdn.fromJdn(jdn.toJdn(next.start.y, next.start.m, next.start.d) - 1);
        to = { m: last.m, d: last.d };
      }
      result.push({ era: era.name, year: year, label: era.name + yearLabel(year) + '年', from: from, to: to });
    }
    return result;
  }

  /**
   * 和暦 → 西暦。
   * 元号の範囲外の年（例：平成32年）は valid: false を返す。
   */
  function toSeireki(eraName, eraYear) {
    const i = eraIndex(eraName);
    if (i < 0 || !Number.isInteger(eraYear) || eraYear < 1) return null;
    const era = ERAS[i];
    const next = ERAS[i - 1];
    const y = era.start.y + eraYear - 1;
    const lastYear = next ? next.start.y - era.start.y + 1 : Infinity;
    const valid = eraYear <= lastYear;
    let from = { m: 1, d: 1 };
    let to = { m: 12, d: 31 };
    if (eraYear === 1) from = { m: era.start.m, d: era.start.d };
    if (valid && next && eraYear === lastYear) {
      const last = jdn.fromJdn(jdn.toJdn(next.start.y, next.start.m, next.start.d) - 1);
      to = { m: last.m, d: last.d };
    }
    return { year: y, valid: valid, lastYear: lastYear, from: from, to: to };
  }

  /**
   * 和暦の年月日 → 西暦の日付。
   * 日付そのものがない（2月30日など）・元号や年が不正なら null。
   * 返り値：{ y, m, d, valid, beforeMin, actual }
   *   valid     … その日がたしかにその元号の期間内か
   *   beforeMin … 1873年1月1日より前（旧暦の時代）で日付単位の変換に対応しない
   *   actual    … その日の正しい和暦（fromDate の結果。beforeMin のときは null）
   */
  function toDate(eraName, eraYear, m, d) {
    const r = toSeireki(eraName, eraYear);
    if (!r) return null;
    const y = r.year;
    if (!jdn.isValidDate(y, m, d)) return null;
    const j = jdn.toJdn(y, m, d);
    const beforeMin = j < jdn.toJdn(MIN_DATE.y, MIN_DATE.m, MIN_DATE.d);
    const actual = beforeMin ? null : fromDate(y, m, d);
    const valid = !beforeMin && actual !== null && actual.era === eraName && actual.year === eraYear;
    return { y: y, m: m, d: d, valid: valid, beforeMin: beforeMin, actual: actual };
  }

  /**
   * 入力欄の文字列 → 整数。全角数字と「元」（＝1）も受けつける。読めなければ NaN。
   */
  function parseNumber(s) {
    let t = String(s == null ? '' : s).trim()
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/\s+/g, '')
      .replace(/年$/, '');
    if (t === '元') return 1;
    if (!/^\d+$/.test(t)) return NaN;
    return parseInt(t, 10);
  }

  const JIKKAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const JUNISHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  /** 西暦の年 → 干支（1月1日で切り替える一般的な数え方）。{ shi: '午', kanshi: '丙午' } */
  function eto(y) {
    const k = ((y - 4) % 10 + 10) % 10;
    const s = ((y - 4) % 12 + 12) % 12;
    return { shi: JUNISHI[s], kanshi: JIKKAN[k] + JUNISHI[s] };
  }

  return { ERAS, MIN_DATE, MIN_YEAR, fromDate, fromYear, toSeireki, yearLabel, toDate, parseNumber, eto };
});
