/*
 * 旧暦（天保暦の方式）と六曜
 *
 * 新月（朔）と中気（太陽黄経が30度の倍数になる時刻）を天文計算で求め、
 * 日本時間の日付で月の区切りと閏月を決める。
 * 計算式：J. Meeus『Astronomical Algorithms』の朔の式（49章）と、VSOP87 による太陽黄経（25章・付録III）。
 * 対象：1901年〜2099年。
 * 注意：2033年秋〜2034年春は閏月の置き方が通常の規則では決まらない（旧暦2033年問題）。
 *       ここでは一般に採用されている「閏11月」に合わせて補正する。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./jdn.js'));
  } else {
    root.Koyomi = root.Koyomi || {};
    root.Koyomi.kyureki = factory(root.Koyomi.jdn);
  }
})(typeof self !== 'undefined' ? self : this, function (jdn) {
  'use strict';

  const MIN_YEAR = 1901;
  const MAX_YEAR = 2099;
  const RAD = Math.PI / 180;
  const ROKUYO = ['大安', '赤口', '先勝', '友引', '先負', '仏滅'];
  const SYNODIC = 29.530588861;

  function sin(deg) { return Math.sin(deg * RAD); }
  function norm360(x) { x %= 360; return x < 0 ? x + 360 : x; }

  /** ΔT（地球時と世界時の差、秒）。Espenak & Meeus の近似式 */
  function deltaT(year) {
    let t;
    if (year < 1920) { t = year - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
    if (year < 1941) { t = year - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t ** 3; }
    if (year < 1961) { t = year - 1950; return 29.07 + 0.407 * t - t * t / 233 + t ** 3 / 2547; }
    if (year < 1986) { t = year - 1975; return 45.45 + 1.067 * t - t * t / 260 - t ** 3 / 718; }
    if (year < 2005) { t = year - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5; }
    if (year < 2050) { t = year - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
    const u = (year - 1820) / 100;
    return -20 + 32 * u * u - 0.5628 * (2150 - year);
  }

  /** 力学時のユリウス日 → 日本時間の日付（JDN） */
  function jstDay(jde) {
    const year = 2000 + (jde - 2451545) / 365.25;
    const jdUt = jde - deltaT(year) / 86400;
    return Math.floor(jdUt + 9 / 24 + 0.5);
  }

  /** k 番目の朔（k=0 が 2000年1月6日）の力学時ユリウス日 */
  function newMoonJde(k) {
    const T = k / 1236.85;
    const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    let jde = 2451550.09766 + SYNODIC * k + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4;
    const E = 1 - 0.002516 * T - 0.0000074 * T2;
    const M = 2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3;
    const Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4;
    const F = 160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4;
    const Om = 124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3;

    jde += -0.40720 * sin(Mp)
      + 0.17241 * E * sin(M)
      + 0.01608 * sin(2 * Mp)
      + 0.01039 * sin(2 * F)
      + 0.00739 * E * sin(Mp - M)
      - 0.00514 * E * sin(Mp + M)
      + 0.00208 * E * E * sin(2 * M)
      - 0.00111 * sin(Mp - 2 * F)
      - 0.00057 * sin(Mp + 2 * F)
      + 0.00056 * E * sin(2 * Mp + M)
      - 0.00042 * sin(3 * Mp)
      + 0.00042 * E * sin(M + 2 * F)
      + 0.00038 * E * sin(M - 2 * F)
      - 0.00024 * E * sin(2 * Mp - M)
      - 0.00017 * sin(Om)
      - 0.00007 * sin(Mp + 2 * M)
      + 0.00004 * sin(2 * Mp - 2 * F)
      + 0.00004 * sin(3 * M)
      + 0.00003 * sin(Mp + M - 2 * F)
      + 0.00003 * sin(2 * Mp + 2 * F)
      - 0.00003 * sin(Mp + M + 2 * F)
      + 0.00003 * sin(Mp - M + 2 * F)
      - 0.00002 * sin(Mp - M - 2 * F)
      - 0.00002 * sin(3 * Mp + M)
      + 0.00002 * sin(4 * Mp);

    const A = [
      [299.77 + 0.107408 * k - 0.009173 * T2, 0.000325],
      [251.88 + 0.016321 * k, 0.000165],
      [251.83 + 26.651886 * k, 0.000164],
      [349.42 + 36.412478 * k, 0.000126],
      [84.66 + 18.206239 * k, 0.000110],
      [141.74 + 53.303771 * k, 0.000062],
      [207.14 + 2.453732 * k, 0.000060],
      [154.84 + 7.306860 * k, 0.000056],
      [34.52 + 27.261239 * k, 0.000047],
      [207.19 + 0.121824 * k, 0.000042],
      [291.34 + 1.844379 * k, 0.000040],
      [161.72 + 24.198154 * k, 0.000037],
      [239.56 + 25.513099 * k, 0.000035],
      [331.55 + 3.592518 * k, 0.000023]
    ];
    for (const [arg, coef] of A) jde += coef * sin(arg);
    return jde;
  }

  function newMoonDay(k) { return jstDay(newMoonJde(k)); }

  /** その日を含む旧暦の月の朔番号 k */
  function newMoonIndexOnOrBefore(day) {
    let k = Math.floor((day - 2451550.1) / SYNODIC) + 1;
    while (newMoonDay(k) > day) k--;
    while (newMoonDay(k + 1) <= day) k++;
    return k;
  }

  /*
   * 太陽の視黄経（度）。VSOP87D の地球の項（Meeus 付録IIIの省略版）から求め、
   * FK5 への補正・章動（主要4項）・光行差を加える。誤差はおよそ1秒角（時刻で約30秒）以内。
   */
  const VSOP_L0=[[175347046,0,0],[3341656,4.6692568,6283.07585],[34894,4.6261,12566.1517],[3497,2.7441,5753.3849],[3418,2.8289,3.5231],[3136,3.6277,77713.7715],[2676,4.4181,7860.4194],[2343,6.1352,3930.2097],[1324,0.7425,11506.7698],[1273,2.0371,529.691],[1199,1.1096,1577.3435],[990,5.233,5884.927],[902,2.045,26.298],[857,3.508,398.149],[780,1.179,5223.694],[753,2.533,5507.553],[505,4.583,18849.228],[492,4.205,775.523],[357,2.92,0.067],[317,5.849,11790.629],[284,1.899,796.298],[271,0.315,10977.079],[243,0.345,5486.778],[206,4.806,2544.314],[205,1.869,5573.143],[202,2.458,6069.777],[156,0.833,213.299],[132,3.411,2942.463],[126,1.083,20.775],[115,0.645,0.98],[103,0.636,4694.003],[102,0.976,15720.839],[102,4.267,7.114],[99,6.21,2146.17],[98,0.68,155.42],[86,5.98,161000.69],[85,1.3,6275.96],[85,3.67,71430.7],[80,1.81,17260.15],[79,3.04,12036.46],[75,1.76,5088.63],[74,3.5,3154.69],[74,4.68,801.82],[70,0.83,9437.76],[62,3.98,8827.39],[61,1.82,7084.9],[57,2.78,6286.6],[56,4.39,14143.5],[56,3.47,6279.55],[52,0.19,12139.55],[52,1.33,1748.02],[51,0.28,5856.48],[49,0.49,1194.45],[41,5.37,8429.24],[41,2.4,19651.05],[39,6.17,10447.39],[37,6.04,10213.29],[37,2.57,1059.38],[36,1.71,2352.87],[36,1.78,6812.77],[33,0.59,17789.85],[30,0.44,83996.85],[30,2.74,1349.87],[25,3.16,4690.48]];
  const VSOP_L1=[[628331966747,0,0],[206059,2.678235,6283.07585],[4303,2.6351,12566.1517],[425,1.59,3.523],[119,5.796,26.298],[109,2.966,1577.344],[93,2.59,18849.23],[72,1.14,529.69],[68,1.87,398.15],[67,4.41,5507.55],[59,2.89,5223.69],[56,2.17,155.42],[45,0.4,796.3],[36,0.47,775.52],[29,2.65,7.11],[21,5.34,0.98],[19,1.85,5486.78],[19,4.97,213.3],[17,2.99,6275.96],[16,0.03,2544.31],[16,1.43,2146.17],[15,1.21,10977.08],[12,2.83,1748.02],[12,3.26,5088.63],[12,5.27,1194.45],[12,2.08,4694],[11,0.77,553.57],[10,1.3,6286.6],[10,4.24,1349.87],[9,2.7,242.73],[9,5.64,951.72],[8,5.3,2352.87],[6,2.65,9437.76],[6,4.67,4690.48]];
  const VSOP_L2=[[52919,0,0],[8720,1.0721,6283.0758],[309,0.867,12566.152],[27,0.05,3.52],[16,5.19,26.3],[16,3.68,155.42],[10,0.76,18849.23],[9,2.06,77713.77],[7,0.83,775.52],[5,4.66,1577.34],[4,1.03,7.11],[4,3.44,5573.14],[3,5.14,796.3],[3,6.05,5507.55],[3,1.19,242.73],[3,6.12,529.69],[3,0.31,398.15],[3,2.28,553.57],[2,4.38,5223.69],[2,3.75,0.98]];
  const VSOP_L3=[[289,5.844,6283.076],[35,0,0],[17,5.49,12566.15],[3,5.2,155.42],[1,4.72,3.52],[1,5.3,18849.23],[1,5.97,242.73]];
  const VSOP_L4=[[114,3.142,0],[8,4.13,6283.08],[1,3.84,12566.15]];
  const VSOP_L5=[[1,3.14,0]];
  const VSOP_R0=[[100013989,0,0],[1670700,3.0984635,6283.07585],[13956,3.05525,12566.1517],[3084,5.1985,77713.7715],[1628,1.1739,5753.3849],[1576,2.8469,7860.4194],[925,5.453,11506.77],[542,4.564,3930.21],[472,3.661,5884.927],[346,0.964,5507.553],[329,5.9,5223.694],[307,0.299,5573.143],[243,4.273,11790.629],[212,5.847,1577.344],[186,5.022,10977.079],[175,3.012,18849.228],[110,5.055,5486.778],[98,0.89,6069.78],[86,5.69,15720.84],[86,1.27,161000.69],[65,0.27,17260.15],[63,0.92,529.69],[57,2.01,83996.85],[56,5.24,71430.7],[49,3.25,2544.31],[47,2.58,775.52],[45,5.54,9437.76],[43,6.01,6275.96],[39,5.36,4694],[38,2.39,8827.39],[37,0.83,19651.05],[37,4.9,12139.55],[36,1.67,12036.46],[35,1.84,2942.46],[33,0.24,7084.9],[32,0.18,5088.63],[32,1.78,398.15],[28,1.21,6286.6],[28,1.9,6279.55],[26,4.59,10447.39]];
  const VSOP_R1=[[103019,1.10749,6283.07585],[1721,1.0644,12566.1517],[702,3.142,0],[32,1.02,18849.23],[31,2.84,5507.55],[25,1.32,5223.69],[18,1.42,1577.34],[10,5.91,10977.08],[9,1.42,6275.96],[9,0.27,5486.78]];
  const VSOP_R2=[[4359,5.7846,6283.0758],[124,5.579,12566.152],[12,3.14,0],[9,3.63,77713.77],[6,1.87,5573.14],[3,5.47,18849.23]];
  const VSOP_R3=[[145,4.273,6283.076],[7,3.92,12566.15]];
  const VSOP_R4=[[4,2.56,6283.08]];

  function vsopSum(terms, tau) {
    let x = 0;
    for (let i = 0; i < terms.length; i++) x += terms[i][0] * Math.cos(terms[i][1] + terms[i][2] * tau);
    return x;
  }

  function sunLongitude(jde) {
    const tau = (jde - 2451545) / 365250;
    const T = tau * 10;
    const L = (vsopSum(VSOP_L0, tau) + vsopSum(VSOP_L1, tau) * tau + vsopSum(VSOP_L2, tau) * tau * tau +
      vsopSum(VSOP_L3, tau) * tau ** 3 + vsopSum(VSOP_L4, tau) * tau ** 4 + vsopSum(VSOP_L5, tau) * tau ** 5) / 1e8;
    const R = (vsopSum(VSOP_R0, tau) + vsopSum(VSOP_R1, tau) * tau + vsopSum(VSOP_R2, tau) * tau * tau +
      vsopSum(VSOP_R3, tau) * tau ** 3 + vsopSum(VSOP_R4, tau) * tau ** 4) / 1e8;
    const Om = 125.04452 - 1934.136261 * T;
    const Ls = 280.4665 + 36000.7698 * T;
    const Lm = 218.3165 + 481267.8813 * T;
    const dpsi = -17.20 * sin(Om) - 1.32 * sin(2 * Ls) - 0.23 * sin(2 * Lm) + 0.21 * sin(2 * Om); // 章動（秒角）
    return norm360(L / RAD + 180 + (-0.09033 + dpsi - 20.4898 / R) / 3600);
  }

  /** 太陽黄経が target 度になる時刻（力学時ユリウス日）。guess の近くを探す */
  function solarTermJde(target, guess) {
    let jde = guess;
    for (let i = 0; i < 20; i++) {
      let diff = norm360(target - sunLongitude(jde));
      if (diff > 180) diff -= 360;
      jde += diff * 365.2422 / 360;
      if (Math.abs(diff) < 1e-7) break;
    }
    return jde;
  }

  function winterSolsticeDay(y) {
    return jstDay(solarTermJde(270, jdn.toJdn(y, 12, 21)));
  }

  /*
   * 冬至を含む月（11月）から、次の冬至を含む月の前までを1サイクルとして組み立てる。
   * cycle(G) は、西暦 G 年の冬至を含む月から始まる。
   */
  const cycleCache = new Map();

  function buildCycle(G) {
    if (cycleCache.has(G)) return cycleCache.get(G);

    const ws1 = solarTermJde(270, jdn.toJdn(G, 12, 21));
    const ws2 = solarTermJde(270, jdn.toJdn(G + 1, 12, 21));
    const k1 = newMoonIndexOnOrBefore(jstDay(ws1));
    const k2 = newMoonIndexOnOrBefore(jstDay(ws2));

    // 中気の日（冬至から次の冬至まで13個）
    const chukiDays = [];
    for (let i = 0; i <= 12; i++) {
      chukiDays.push(jstDay(solarTermJde(norm360(270 + 30 * i), ws1 + 30.44 * i)));
    }

    const months = [];
    for (let k = k1; k < k2; k++) {
      const start = newMoonDay(k);
      const end = newMoonDay(k + 1);
      const hasChuki = chukiDays.some(function (c) { return c >= start && c < end; });
      months.push({ start: start, end: end, hasChuki: hasChuki });
    }

    // 13か月あれば、最初の「中気を含まない月」を閏月にする
    let leapIndex = -1;
    if (months.length === 13) {
      leapIndex = months.findIndex(function (mo, i) { return i > 0 && !mo.hasChuki; });
    }
    // 2033年問題：通常の規則では閏7月になるが、閏11月とするのが一般的
    if (G === 2033 && months.length === 13) {
      leapIndex = 1;
    }

    let num = 11;
    let year = G;
    months.forEach(function (mo, i) {
      if (i === leapIndex) {
        mo.leap = true;
      } else {
        if (i > 0) {
          num = num === 12 ? 1 : num + 1;
          if (num === 1) year = G + 1;
        }
        mo.leap = false;
      }
      mo.month = num;
      mo.year = year;
    });

    const cycle = { start: months[0].start, months: months };
    cycleCache.set(G, cycle);
    return cycle;
  }

  function inRange(y) {
    return Number.isInteger(y) && y >= MIN_YEAR && y <= MAX_YEAR;
  }

  /** 西暦の日付 → 旧暦 { year, month, day, leap }。対象外なら null */
  function fromDate(y, m, d) {
    if (!inRange(y) || !jdn.isValidDate(y, m, d)) return null;
    const day = jdn.toJdn(y, m, d);
    let cycle = buildCycle(y);
    if (day < cycle.start) cycle = buildCycle(y - 1);
    for (const mo of cycle.months) {
      if (day >= mo.start && day < mo.end) {
        return { year: mo.year, month: mo.month, day: day - mo.start + 1, leap: mo.leap };
      }
    }
    return null;
  }

  /** 六曜（旧暦の月＋日を6で割った余りで決まる） */
  function rokuyo(y, m, d) {
    const k = fromDate(y, m, d);
    if (!k) return null;
    return ROKUYO[(k.month + k.day) % 6];
  }

  function label(k) {
    return (k.leap ? '閏' : '') + k.month + '月' + k.day + '日';
  }

  /* ---- 干支と暦注（天赦日・一粒万倍日） ---- */
  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  /** 日の干支の番号（0 = 甲子 … 59 = 癸亥）。2000年1月1日 = 戊午（54） */
  function kanshiIndex(day) { return (day + 49) % 60; }

  /** 日の干支（例：「甲子」） */
  function kanshi(y, m, d) {
    const i = kanshiIndex(jdn.toJdn(y, m, d));
    return STEMS[i % 10] + BRANCHES[i % 12];
  }

  /** 日本時間でその日が終わる瞬間（24時）の力学時ユリウス日 */
  function endOfDayJde(day) {
    const jdUt = day + 0.5 - 9 / 24;
    return jdUt + deltaT(2000 + (jdUt - 2451545) / 365.25) / 86400;
  }

  /**
   * 節月（二十四節気の「節」で区切る月）。0 = 寅月（立春から）… 11 = 丑月（小寒から）。
   * 節入りの日はその日から新しい月とする。
   */
  function sekkiMonth(day) {
    return Math.floor(norm360(sunLongitude(endOfDayJde(day)) - 315) / 30);
  }

  // 一粒万倍日：節月ごとの日の十二支（寅月から順に）
  const ICHIRYU = [[1, 6], [9, 2], [0, 3], [3, 4], [5, 6], [9, 6], [0, 7], [3, 8], [9, 6], [9, 10], [11, 0], [3, 0]];
  // 天赦日：春（寅・卯・辰月）戊寅、夏 甲午、秋 戊申、冬 甲子
  const TENSHA = [14, 30, 44, 0];

  /** 暦注の一覧（例：['天赦日', '一粒万倍日']）。対象外なら null */
  function rekichu(y, m, d) {
    if (!inRange(y) || !jdn.isValidDate(y, m, d)) return null;
    const day = jdn.toJdn(y, m, d);
    const ks = kanshiIndex(day);
    const sm = sekkiMonth(day);
    const list = [];
    if (TENSHA[Math.floor(sm / 3)] === ks) list.push('天赦日');
    if (ICHIRYU[sm].indexOf(ks % 12) >= 0) list.push('一粒万倍日');
    return list;
  }

  /*
   * 新月の時刻が日本時間の0時にごく近く、将来のΔT（地球の自転のゆらぎ）の予測しだいで
   * 旧暦の月の始まりが1日ずれるおそれがある月。2031年以降で、0時の前後3分以内のもの。
   * 返り値：[{ start, end }]（JDN。start〜end-1 の旧暦の日付・六曜がずれる可能性がある）
   */
  let uncertainCache = null;
  function uncertainRanges() {
    if (uncertainCache) return uncertainCache;
    uncertainCache = [];
    const kFrom = newMoonIndexOnOrBefore(jdn.toJdn(2031, 1, 1));
    const kTo = newMoonIndexOnOrBefore(jdn.toJdn(MAX_YEAR, 12, 31));
    for (let k = kFrom; k <= kTo; k++) {
      const jde = newMoonJde(k);
      const year = 2000 + (jde - 2451545) / 365.25;
      const x = jde - deltaT(year) / 86400 + 9 / 24 + 0.5;
      const minutes = (x - Math.floor(x)) * 1440;
      if (Math.min(minutes, 1440 - minutes) < 3) {
        // 0時より前なら翌日に、後なら前日にずれうる。どちらでも影響する範囲をまとめて返す
        uncertainCache.push({ start: newMoonDay(k - 1), end: newMoonDay(k + 1) + 1 });
      }
    }
    return uncertainCache;
  }

  /** その日の旧暦・六曜が、上の理由で1日ずれている可能性があるか */
  function isUncertain(y, m, d) {
    const day = jdn.toJdn(y, m, d);
    return uncertainRanges().some(function (r) { return day >= r.start && day < r.end; });
  }

  return { MIN_YEAR, MAX_YEAR, ROKUYO, fromDate, rokuyo, label, kanshi, rekichu, isUncertain, uncertainRanges };
});
