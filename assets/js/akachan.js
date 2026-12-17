/*
 * 赤ちゃんの行事日（お七夜・お宮参り・お食い初め・ハーフバースデー・初節句・初誕生）
 * 日付は数え方の慣習しだいで変わるため、すべて「目安」として扱う。六曜は kyureki.js の計算をそのまま使う。
 * ブラウザでは window.Koyomi.akachan、Node では require('./akachan.js') で使う。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./jdn.js'), require('./kyureki.js'));
  } else {
    root.Koyomi = root.Koyomi || {};
    root.Koyomi.akachan = factory(root.Koyomi.jdn, root.Koyomi.kyureki);
  }
})(typeof self !== 'undefined' ? self : this, function (jdn, kyureki) {
  'use strict';

  // お宮参りの日数（男の子・女の子）。地域によって違う
  const MIYA = {
    '31-32': { boy: 31, girl: 32 },
    '30-31': { boy: 30, girl: 31 },
    '31-33': { boy: 31, girl: 33 }
  };

  const DEFAULTS = { sex: 'unknown', count: 'birth', miya: '31-32', sekkuDelay: 0 };

  /** n か月後の同じ日。その月にその日がなければ月末（例：8月31日の6か月後 → 2月28日か29日） */
  function addMonths(y, m, d, n) {
    const total = (y * 12 + (m - 1)) + n;
    const ny = Math.floor(total / 12);
    const nm = total % 12 + 1;
    return { y: ny, m: nm, d: Math.min(d, jdn.daysInMonth(ny, nm)) };
  }

  /** 生まれた日から数えて n 日目の日（count：'birth' は生まれた日を1日目、'next' は翌日を1日目） */
  function nthDay(birthJdn, n, count) {
    return birthJdn + (count === 'next' ? n : n - 1);
  }

  function countText(n, count) {
    return (count === 'next' ? '生まれた日の翌日を1日目として' : '生まれた日を1日目として') + n + '日目';
  }

  function make(key, label, day, basis, note) {
    const q = jdn.fromJdn(day);
    return {
      key: key, label: label, y: q.y, m: q.m, d: q.d, jdn: day,
      weekday: jdn.WEEKDAYS[jdn.weekday(day)],
      rokuyo: kyureki.rokuyo(q.y, q.m, q.d), // 対応範囲（1901〜2099年）の外は null
      basis: basis, note: note || ''
    };
  }

  /** 初節句（女の子は3月3日の桃の節句、男の子は5月5日の端午の節句） */
  function sekku(birth, birthJdn, sex, delayMonths) {
    const sm = sex === 'girl' ? 3 : 5;
    const sd = sex === 'girl' ? 3 : 5;
    let year = birth.y;
    if (jdn.toJdn(year, sm, sd) <= birthJdn) year++; // 節句の当日やその後に生まれたら翌年
    let note = '';
    let nth = '最初';
    const firstDay = jdn.toJdn(year, sm, sd);
    const after = firstDay - birthJdn;
    if (delayMonths > 0) {
      const limit = addMonths(birth.y, birth.m, birth.d, delayMonths);
      if (firstDay < jdn.toJdn(limit.y, limit.m, limit.d)) {
        year++;
        nth = '2回目';
        note = year - 1 + '年の節句は生まれて' + after + '日後のため、翌年にしています。';
      }
    } else if (after < 92) {
      note = '生まれて' + after + '日後です。生まれてすぐの場合は、翌年に回すこともあります。';
    }
    const name = sex === 'girl' ? '初節句（桃の節句）' : '初節句（端午の節句）';
    return make('sekku-' + sex, name, jdn.toJdn(year, sm, sd),
      '生まれて' + nth + 'の' + (sex === 'girl' ? '3月3日' : '5月5日'), note);
  }

  /**
   * 行事日の一覧（日付順）。birth = { y, m, d }。
   * options：sex（'boy' | 'girl' | 'unknown'＝両方）、count（'birth' | 'next'）、
   *          miya（'31-32' | '30-31' | '31-33'）、sekkuDelay（生まれて何か月未満なら初節句を翌年に回すか。0 は回さない）
   */
  function events(birth, options) {
    if (!birth || !jdn.isValidDate(birth.y, birth.m, birth.d)) return null;
    const o = Object.assign({}, DEFAULTS, options || {});
    const b = jdn.toJdn(birth.y, birth.m, birth.d);
    const sexes = o.sex === 'unknown' ? ['boy', 'girl'] : [o.sex];
    const miya = MIYA[o.miya] || MIYA['31-32'];
    const list = [];

    list.push(make('oshichiya', 'お七夜（命名）', nthDay(b, 7, o.count), countText(7, o.count)));
    sexes.forEach(function (s) {
      const n = miya[s];
      list.push(make('miya-' + s, 'お宮参り' + (o.sex === 'unknown' ? (s === 'boy' ? '（男の子）' : '（女の子）') : ''),
        nthDay(b, n, o.count), countText(n, o.count)));
    });
    list.push(make('okuizome', 'お食い初め（百日祝い）', nthDay(b, 100, o.count), countText(100, o.count)));

    const half = addMonths(birth.y, birth.m, birth.d, 6);
    list.push(make('half', 'ハーフバースデー', jdn.toJdn(half.y, half.m, half.d), '生まれて6か月の日',
      half.d !== birth.d ? 'その月に' + birth.d + '日がないため、月末の日にしています。' : ''));

    sexes.forEach(function (s) { list.push(sekku(birth, b, s, o.sekkuDelay)); });

    const first = addMonths(birth.y, birth.m, birth.d, 12);
    list.push(make('tanjo', '初誕生（1歳の誕生日）', jdn.toJdn(first.y, first.m, first.d), '1歳の誕生日',
      first.d !== birth.d ? '2月29日生まれのため、2月28日にしています（3月1日に祝う家庭もあります）。' : ''));

    list.sort(function (a, c) { return a.jdn - c.jdn; });
    return list;
  }

  /** コピー用の文（1行に1つ） */
  function toText(birth, list) {
    return ['生年月日：' + birth.y + '年' + birth.m + '月' + birth.d + '日'].concat(list.map(function (e) {
      return e.label + '：' + e.y + '年' + e.m + '月' + e.d + '日（' + e.weekday + '）' + (e.rokuyo ? ' ' + e.rokuyo : '');
    })).join('\n');
  }

  return { MIYA, DEFAULTS, addMonths, events, toText };
});
