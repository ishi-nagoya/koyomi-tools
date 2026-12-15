/*
 * きょうだいの進学年表
 * 学年の区切りは入学・卒業年ツール（gakureki.js）と同じ：4月2日生まれ〜翌年4月1日生まれが同じ学年。
 * 浪人・留年・飛び級などがなく、大学は4年制として並べる。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./jdn.js'), require('./wareki.js'), require('./gakureki.js'));
  } else {
    root.Koyomi = root.Koyomi || {};
    root.Koyomi.kyodai = factory(root.Koyomi.jdn, root.Koyomi.wareki, root.Koyomi.gakureki);
  }
})(typeof self !== 'undefined' ? self : this, function (jdn, wareki, gakureki) {
  'use strict';

  /*
   * 節目の種類。kind は重なりを数える分類（null は数えない）。
   * guide: 目安（施設や自治体で違う）
   */
  function events(child, options) {
    const o = options || {};
    const e = gakureki.elementaryEntryYear(child.y, child.m, child.d);
    const list = [];
    const add = function (year, month, label, kind, guide) {
      list.push({ year: year, month: month, label: label, kind: kind || null, guide: !!guide });
    };
    if (o.kinder) add(e - 3, 4, '幼稚園入園（3年保育の目安）', null, true);
    add(e, 4, '小学校入学', 'entry');
    add(e + 6, 3, '小学校卒業', 'grad');
    add(e + 6, 4, '中学校入学', 'entry');
    add(e + 9, 2, '高校受験', 'exam');
    add(e + 9, 3, '中学校卒業', 'grad');
    add(e + 9, 4, '高校入学', 'entry');
    add(e + 12, 1, '大学受験', 'exam');
    add(e + 12, 3, '高校卒業', 'grad');
    add(e + 12, 4, '大学入学', 'entry');
    add(e + 16, 3, '大学卒業', 'grad');
    add(child.y + 18, child.m, '18歳（成年）', null);
    // 20歳になる年度（4月2日〜翌年4月1日）の1月に開く自治体が多い
    add(e + 14, 1, '二十歳のつどい（目安）', null, true);
    list.sort(function (a, b) { return a.year - b.year || a.month - b.month; });
    return list;
  }

  /** その年の4月からの学年（年度の学年）。学校に通っていない年は '' */
  function gradeLabel(child, year, options) {
    const g = year - gakureki.elementaryEntryYear(child.y, child.m, child.d);
    if (g < -3) return '';
    if (g < 0) return (options && options.kinder) ? ['年少', '年中', '年長'][g + 3] : '';
    if (g < 6) return '小' + (g + 1);
    if (g < 9) return '中' + (g - 5);
    if (g < 12) return '高' + (g - 8);
    if (g < 16) return '大' + (g - 11);
    return '';
  }

  const KIND_NAMES = { entry: '入学', exam: '受験', grad: '卒業' };

  /**
   * 年表を作る。
   * children: [{ name, y, m, d }]
   * options.from / options.to: 表示する西暦年の範囲（省略時は節目のある年すべて）
   * options.kinder: 幼稚園入園の目安と年少〜年長を出す
   * 戻り値 rows: [{ year, cells: [{ grade, events }], counts: { entry, exam, grad }, overlap: ['入学2人', ...] }]
   */
  function timeline(children, options) {
    const o = options || {};
    const lists = children.map(function (c) { return events(c, o); });
    let min = Infinity;
    let max = -Infinity;
    lists.forEach(function (l) {
      l.forEach(function (ev) {
        min = Math.min(min, ev.year);
        max = Math.max(max, ev.year);
      });
    });
    const from = Math.max(min, o.from || min);
    const to = Math.min(max, o.to || max);
    const rows = [];
    for (let y = from; y <= to; y++) {
      const counts = { entry: 0, exam: 0, grad: 0 };
      const cells = children.map(function (c, i) {
        const evs = lists[i].filter(function (ev) { return ev.year === y; });
        const kinds = {};
        evs.forEach(function (ev) { if (ev.kind) kinds[ev.kind] = true; });
        Object.keys(kinds).forEach(function (k) { counts[k]++; });
        return { grade: gradeLabel(c, y, o), events: evs };
      });
      const overlap = ['entry', 'exam', 'grad'].filter(function (k) { return counts[k] >= 2; })
        .map(function (k) { return KIND_NAMES[k] + counts[k] + '人'; });
      rows.push({ year: y, cells: cells, counts: counts, overlap: overlap });
    }
    return { from: from, to: to, rows: rows };
  }

  /** 年の表記。和暦は改元の年なら2つ（2019年は平成31年・令和元年） */
  function yearText(y, calendar) {
    if (calendar === 'wareki') {
      const eras = wareki.fromYear(y).map(function (e) { return e.label; });
      if (eras.length) return eras.join('・');
    }
    return y + '年';
  }

  /** 節目1つの表記「4月 小学校入学」 */
  function eventText(ev) {
    return ev.month + '月 ' + ev.label;
  }

  /** コピー用（年・各人の欄をタブ区切り） */
  function toText(children, result, calendar) {
    const head = ['年'].concat(children.map(function (c, i) { return c.name || (i + 1) + '人目'; }));
    if (result.rows.some(function (r) { return r.overlap.length; })) head.push('重なり');
    const withOverlap = head.length > children.length + 1;
    const lines = [head.join('\t')];
    result.rows.forEach(function (r) {
      const cols = [yearText(r.year, calendar)].concat(r.cells.map(function (cell) {
        const parts = [];
        if (cell.grade) parts.push(cell.grade + '（4月から）');
        cell.events.forEach(function (ev) { parts.push(eventText(ev)); });
        return parts.join('・');
      }));
      if (withOverlap) cols.push(r.overlap.join('・'));
      lines.push(cols.join('\t'));
    });
    return lines.join('\n');
  }

  return { events, gradeLabel, timeline, yearText, eventText, toText, KIND_NAMES };
});
