/*
 * 生年月日から入学・卒業年を出す（履歴書の学歴欄用）
 * 日本の学年は4月2日生まれ〜翌年4月1日生まれで区切る。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./jdn.js'), require('./wareki.js'));
  } else {
    root.Koyomi = root.Koyomi || {};
    root.Koyomi.gakureki = factory(root.Koyomi.jdn, root.Koyomi.wareki);
  }
})(typeof self !== 'undefined' ? self : this, function (jdn, wareki) {
  'use strict';

  /** 早生まれ（1月1日〜4月1日生まれ）か */
  function isEarly(m, d) {
    return m < 4 || (m === 4 && d === 1);
  }

  /** 小学校に入学する年（4月） */
  function elementaryEntryYear(y, m, d) {
    return isEarly(m, d) ? y + 6 : y + 7;
  }

  function entry(label, year) {
    return { label: label, year: year, month: 4, wareki: wareki.fromDate(year, 4, 1) };
  }

  function graduation(label, year) {
    return { label: label, year: year, month: 3, wareki: wareki.fromDate(year, 3, 31) };
  }

  /**
   * 学歴の一覧を返す（すべての学校をまとめた早見表）。
   * options.ronin: 大学（短大・専門）入学までの浪人年数
   */
  function timeline(y, m, d, options) {
    if (!jdn.isValidDate(y, m, d)) return null;
    const ronin = (options && options.ronin) || 0;
    const e = elementaryEntryYear(y, m, d);
    const u = e + 12 + ronin; // 大学などに入学する年
    return {
      early: isEarly(m, d),
      rows: [
        entry('小学校 入学', e),
        graduation('小学校 卒業', e + 6),
        entry('中学校 入学', e + 6),
        graduation('中学校 卒業', e + 9),
        entry('高等学校 入学', e + 9),
        graduation('高等学校 卒業', e + 12),
        entry('大学・短大・専門学校 入学', u),
        graduation('短大・専門学校（2年制）卒業', u + 2),
        graduation('大学（4年制）卒業', u + 4),
        graduation('大学院（修士）修了', u + 6)
      ]
    };
  }

  /*
   * 最終学歴の種類。
   * school: 履歴書に書く学校名の例 / years: 在学年数
   */
  const COURSES = {
    high:    { name: '高等学校' },
    kosen:   { name: '高等専門学校（5年制）', school: '○○高等専門学校 ○○学科', years: 5 },
    tandai:  { name: '短期大学（2年制）', school: '○○短期大学 ○○学科', years: 2 },
    senmon2: { name: '専門学校（2年制）', school: '○○専門学校 ○○学科', years: 2 },
    senmon3: { name: '専門学校（3年制）', school: '○○専門学校 ○○学科', years: 3 },
    univ4:   { name: '大学（4年制）', school: '○○大学 ○○学部 ○○学科', years: 4 },
    univ6:   { name: '大学（6年制：医・歯・薬・獣医）', school: '○○大学 ○○学部 ○○学科', years: 6 },
    master:  { name: '大学院 修士課程（博士前期課程）', school: '○○大学 ○○学部 ○○学科', years: 4 },
    doctor:  { name: '大学院 博士課程（前期2年＋後期3年）', school: '○○大学 ○○学部 ○○学科', years: 4 }
  };

  function dateValue(y, m, d) {
    return y * 10000 + m * 100 + d;
  }

  /**
   * 履歴書の学歴欄に写す形で返す。
   * options.course: COURSES のキー（既定 'univ4'）
   * options.ronin: 高校卒業から次の学校に入るまでの浪人年数
   * options.delay: 最後の学校（大学院の場合は学部）での留年・休学年数
   * options.includeElementary: 小学校入学〜中学校入学も入れるか
   * options.today: { y, m, d }（卒業見込み・入学予定の判定に使う。既定は日本時間の今日）
   */
  function resume(y, m, d, options) {
    if (!jdn.isValidDate(y, m, d)) return null;
    const o = options || {};
    const courseKey = COURSES[o.course] ? o.course : 'univ4';
    const course = COURSES[courseKey];
    const ronin = Math.max(0, o.ronin | 0);
    const delay = Math.max(0, o.delay | 0);
    const today = o.today || jdn.todayJst();
    const todayValue = dateValue(today.y, today.m, today.d);
    const e = elementaryEntryYear(y, m, d);
    const rows = [];

    function add(year, school, event) {
      const isEntry = event === '入学';
      const month = isEntry ? 4 : 3;
      const day = isEntry ? 1 : 31;
      const future = dateValue(year, month, day) > todayValue;
      const eventText = future ? (isEntry ? '入学予定' : event + '見込み') : event;
      rows.push({
        year: year,
        month: month,
        wareki: wareki.fromDate(year, month, day),
        school: school,
        event: event,
        future: future,
        text: school + ' ' + eventText
      });
    }

    if (o.includeElementary) {
      add(e, '○○小学校', '入学');
      add(e + 6, '○○小学校', '卒業');
      add(e + 6, '○○中学校', '入学');
    }
    add(e + 9, '○○中学校', '卒業');

    if (courseKey === 'kosen') {
      add(e + 9, course.school, '入学');
      add(e + 14 + delay, course.school, '卒業');
    } else {
      add(e + 9, '○○高等学校 ○○科', '入学');
      add(e + 12 + (courseKey === 'high' ? delay : 0), '○○高等学校 ○○科', '卒業');
    }

    if (courseKey !== 'high' && courseKey !== 'kosen') {
      const u = e + 12 + ronin;
      const g = u + course.years + delay;
      add(u, course.school, '入学');
      add(g, course.school, '卒業');
      if (courseKey === 'master' || courseKey === 'doctor') {
        add(g, '○○大学大学院 ○○研究科 ○○専攻 修士課程', '入学');
        add(g + 2, '○○大学大学院 ○○研究科 ○○専攻 修士課程', '修了');
      }
      if (courseKey === 'doctor') {
        add(g + 2, '○○大学大学院 ○○研究科 ○○専攻 博士後期課程', '入学');
        add(g + 5, '○○大学大学院 ○○研究科 ○○専攻 博士後期課程', '修了');
      }
    }

    return { early: isEarly(m, d), course: courseKey, rows: rows };
  }

  /** 行の年を表示用の文字にする（calendar: 'wareki' | 'seireki'） */
  function yearText(row, calendar) {
    if (calendar === 'wareki' && row.wareki) {
      return row.wareki.era + wareki.yearLabel(row.wareki.year) + '年';
    }
    return row.year + '年';
  }

  /** コピー用のテキスト（年・月・学歴をタブ区切り） */
  function toText(rows, calendar) {
    const lines = ['学歴'];
    rows.forEach(function (r) {
      lines.push(yearText(r, calendar) + '\t' + r.month + '月\t' + r.text);
    });
    return lines.join('\n');
  }

  return { COURSES, isEarly, elementaryEntryYear, timeline, resume, yearText, toText };
});
