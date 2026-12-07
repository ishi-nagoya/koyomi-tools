/*
 * 日付の基本計算（ユリウス通日 = JDN を使う）
 * ブラウザでは window.Koyomi.jdn、Node では require('./jdn.js') で使う。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Koyomi = root.Koyomi || {};
    root.Koyomi.jdn = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** グレゴリオ暦の年月日 → ユリウス通日（整数） */
  function toJdn(y, m, d) {
    const a = Math.floor((14 - m) / 12);
    const yy = y + 4800 - a;
    const mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy +
      Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }

  /** ユリウス通日 → グレゴリオ暦の年月日 */
  function fromJdn(j) {
    const a = j + 32044;
    const b = Math.floor((4 * a + 3) / 146097);
    const c = a - Math.floor(146097 * b / 4);
    const d = Math.floor((4 * c + 3) / 1461);
    const e = c - Math.floor(1461 * d / 4);
    const m = Math.floor((5 * e + 2) / 153);
    return {
      y: 100 * b + d - 4800 + Math.floor(m / 10),
      m: m + 3 - 12 * Math.floor(m / 10),
      d: e - Math.floor((153 * m + 2) / 5) + 1
    };
  }

  /** 曜日（0 = 日曜 … 6 = 土曜） */
  function weekday(j) {
    return (j + 1) % 7;
  }

  function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  }

  function daysInMonth(y, m) {
    return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }

  function isValidDate(y, m, d) {
    return Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) &&
      m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
  }

  /** 日本時間の今日 */
  function todayJst() {
    const now = new Date(Date.now() + 9 * 3600 * 1000);
    return { y: now.getUTCFullYear(), m: now.getUTCMonth() + 1, d: now.getUTCDate() };
  }

  const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

  return { toJdn, fromJdn, weekday, isLeapYear, daysInMonth, isValidDate, todayJst, WEEKDAYS };
});
