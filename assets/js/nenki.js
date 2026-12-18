/*
 * 年忌法要の早見（忌日と年忌の日付）
 * 日にちは数え方の慣習や宗派・地域で変わるため、すべて「目安」として扱う。六曜は kyureki.js の計算をそのまま使う。
 * ブラウザでは window.Koyomi.nenki、Node では require('./nenki.js') で使う。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./jdn.js'), require('./wareki.js'), require('./kyureki.js'));
  } else {
    root.Koyomi = root.Koyomi || {};
    root.Koyomi.nenki = factory(root.Koyomi.jdn, root.Koyomi.wareki, root.Koyomi.kyureki);
  }
})(typeof self !== 'undefined' ? self : this, function (jdn, wareki, kyureki) {
  'use strict';

  // 忌日（亡くなってから100日目まで）。n は何日目か
  const KIJITSU = [
    { key: 'shonanoka', n: 7, label: '初七日（しょなのか）' },
    { key: 'futanano', n: 14, label: '二七日（ふたなのか）' },
    { key: 'minano', n: 21, label: '三七日（みなのか）' },
    { key: 'yonano', n: 28, label: '四七日（よなのか）' },
    { key: 'itsunano', n: 35, label: '五七日（いつなのか）・三十五日' },
    { key: 'munano', n: 42, label: '六七日（むなのか）' },
    { key: 'shijuku', n: 49, label: '七七日（なななのか）・四十九日' },
    { key: 'hyakka', n: 100, label: '百か日' }
  ];

  // 年忌。kai は何回忌か（一周忌は 1）。後の年は kai − 1 年後（一周忌だけは満1年）
  const KAIKI_NAMES = {
    1: '一周忌', 3: '三回忌', 7: '七回忌', 13: '十三回忌', 17: '十七回忌', 23: '二十三回忌',
    25: '二十五回忌', 27: '二十七回忌', 33: '三十三回忌', 50: '五十回忌'
  };

  // 二十三回忌・二十七回忌のかわりに二十五回忌を行うところもある
  const SETS = {
    '23-27': [1, 3, 7, 13, 17, 23, 27, 33],
    '25': [1, 3, 7, 13, 17, 25, 33],
    'all': [1, 3, 7, 13, 17, 23, 25, 27, 33]
  };

  const DEFAULTS = { count: 'death', set: '23-27', fifty: false };

  /** 命日から数えて n 日目（count：'death' は命日を1日目、'eve' は命日の前日を1日目） */
  function nthDay(deathJdn, n, count) {
    return deathJdn + n - (count === 'eve' ? 2 : 1);
  }

  /** 年忌の年 */
  function kaikiYears(kai) {
    return kai === 1 ? 1 : kai - 1;
  }

  function make(key, group, label, day, basis, note, todayJdn) {
    const q = jdn.fromJdn(day);
    const w = wareki.fromDate(q.y, q.m, q.d);
    return {
      key: key, group: group, label: label, y: q.y, m: q.m, d: q.d, jdn: day,
      weekday: jdn.WEEKDAYS[jdn.weekday(day)],
      wareki: w ? w.era + wareki.yearLabel(w.year) + '年' : '',
      rokuyo: kyureki.rokuyo(q.y, q.m, q.d), // 対応範囲（1901〜2099年）の外は null
      basis: basis, note: note || '',
      past: todayJdn === undefined ? null : day < todayJdn // today を渡さないときは null
    };
  }

  /**
   * 法要の一覧（日付順）。death = { y, m, d }（命日）。
   * options：count（'death' | 'eve'）、set（'23-27' | '25' | 'all'）、fifty（五十回忌も出す）、
   *          today（{ y, m, d }。過ぎたかどうかの判定。省略すると判定しない）
   */
  function schedule(death, options) {
    if (!death || !jdn.isValidDate(death.y, death.m, death.d)) return null;
    const o = Object.assign({}, DEFAULTS, options || {});
    const dj = jdn.toJdn(death.y, death.m, death.d);
    const tj = o.today ? jdn.toJdn(o.today.y, o.today.m, o.today.d) : undefined;
    const list = [];

    KIJITSU.forEach(function (k) {
      const basis = (o.count === 'eve' ? '命日の前日を1日目として' : '命日を1日目として') + k.n + '日目';
      list.push(make(k.key, 'kijitsu', k.label, nthDay(dj, k.n, o.count), basis, '', tj));
    });

    const kais = (SETS[o.set] || SETS['23-27']).slice();
    if (o.fifty) kais.push(50);
    kais.forEach(function (kai) {
      const n = kaikiYears(kai);
      const y = death.y + n;
      let d = death.d;
      let note = '';
      if (death.m === 2 && death.d === 29 && !jdn.isLeapYear(y)) {
        d = 28;
        note = 'この年は2月29日がないため、2月28日にしています（3月1日とする考え方もあります）。';
      }
      list.push(make('kai' + kai, 'nenki', KAIKI_NAMES[kai], jdn.toJdn(y, death.m, d),
        '命日から満' + n + '年' + (kai === 1 ? '' : '（亡くなった年を1回目と数えて' + kai + '回目）'), note, tj));
    });

    list.sort(function (a, b) { return a.jdn - b.jdn; });
    return list;
  }

  /** これから先で最も近い法要（today 未指定なら null） */
  function next(list) {
    for (const e of list) if (e.past === false) return e;
    return null;
  }

  function dateText(e, calendar) {
    const y = calendar === 'wareki' && e.wareki ? e.wareki : e.y + '年';
    return y + e.m + '月' + e.d + '日（' + e.weekday + '）';
  }

  /** コピー用の文（1行に1つ） */
  function toText(death, list, calendar) {
    const w = wareki.fromDate(death.y, death.m, death.d);
    const head = '命日：' + (calendar === 'wareki' && w ? w.label : death.y + '年' + death.m + '月' + death.d + '日');
    return [head].concat(list.map(function (e) {
      return e.label + '：' + dateText(e, calendar) + (e.rokuyo ? ' ' + e.rokuyo : '');
    })).concat(['※日にちは目安です。']).join('\n');
  }

  return { KIJITSU, KAIKI_NAMES, SETS, DEFAULTS, nthDay, kaikiYears, schedule, next, dateText, toText };
});
