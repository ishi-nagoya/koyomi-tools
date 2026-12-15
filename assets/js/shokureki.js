/*
 * 職歴の在職期間を数える（履歴書・職務経歴書用）
 * 年月だけで数える。日付は見ない。
 *   both  : 入社月と退社月の両方を数える（月初に入社して月末に退社した数え方）
 *   start : 入社月は数え、退社月は数えない（退社月 − 入社月）
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./jdn.js'), require('./wareki.js'));
  } else {
    root.Koyomi = root.Koyomi || {};
    root.Koyomi.shokureki = factory(root.Koyomi.jdn, root.Koyomi.wareki);
  }
})(typeof self !== 'undefined' ? self : this, function (jdn, wareki) {
  'use strict';

  const MODES = {
    both: '入社月と退社月の両方を数える',
    start: '入社月だけ数える（退社月は数えない）'
  };

  /** 年月を通し番号にする（1か月ごとに1増える） */
  function monthIndex(y, m) {
    return y * 12 + (m - 1);
  }

  function fromIndex(i) {
    return { y: Math.floor(i / 12), m: (i % 12) + 1 };
  }

  /** 在籍として数える月の範囲 [first, last]。0か月なら null */
  function coveredRange(s, e, mode) {
    const last = mode === 'start' ? e - 1 : e;
    return last >= s ? { first: s, last: last } : null;
  }

  /** 在籍の月数（数え方 mode） */
  function monthsBetween(s, e, mode) {
    const r = coveredRange(s, e, mode);
    return r ? r.last - r.first + 1 : 0;
  }

  /** 「3年2か月」の形。0か月は「1か月未満」 */
  function durationText(months) {
    if (months <= 0) return '1か月未満';
    const y = Math.floor(months / 12);
    const m = months % 12;
    if (y === 0) return m + 'か月';
    if (m === 0) return y + '年';
    return y + '年' + m + 'か月';
  }

  /*
   * 年月の和暦。入社は月の1日、退社はその月の末日の元号で書く
   * （月の途中で改元した 1989年1月だけ、入社と退社で元号が変わる）。
   */
  function warekiOf(y, m, kind) {
    const d = kind === 'end' ? jdn.daysInMonth(y, m) : 1;
    return wareki.fromDate(y, m, d);
  }

  /** 年の表記（calendar: 'wareki' | 'seireki'） */
  function yearText(y, m, kind, calendar) {
    if (calendar === 'wareki') {
      const w = warekiOf(y, m, kind);
      if (w) return w.era + wareki.yearLabel(w.year) + '年';
    }
    return y + '年';
  }

  function ymText(y, m, kind, calendar) {
    return yearText(y, m, kind, calendar) + m + '月';
  }

  /**
   * 1社分の入力を確かめる。問題がなければ null、あればその文。
   * job: { start: {y, m}, end: {y, m} | null, current: boolean }
   */
  function check(job, today) {
    const now = monthIndex(today.y, today.m);
    if (!job.start || !job.start.y || !job.start.m) return '入社した年と月を選んでください。';
    const s = monthIndex(job.start.y, job.start.m);
    if (s > now) return '入社年月が今月より後になっています。';
    if (job.current) return null;
    if (!job.end || !job.end.y || !job.end.m) return '退社した年と月を選ぶか、「在職中」にチェックを入れてください。';
    const e = monthIndex(job.end.y, job.end.m);
    if (e < s) return '退社年月が入社年月より前になっています。';
    if (e > now) return '退社年月が今月より後になっています。退社予定の場合は「在職中」を選んでください。';
    return null;
  }

  /**
   * 在職期間をまとめて数える。
   * jobs: [{ name, start: {y, m}, end: {y, m} | null, current }]（入力の順）
   * options.mode: 'both' | 'start'（既定 'both'）
   * options.today: { y, m, d }（在職中の終わりに使う。既定は日本時間の今日）
   * 戻り値の rows は入社の早い順。total は重なりを1回だけ数えた月数、sum は各社の単純合計。
   */
  function summarize(jobs, options) {
    const o = options || {};
    const mode = MODES[o.mode] ? o.mode : 'both';
    const today = o.today || jdn.todayJst();
    const now = monthIndex(today.y, today.m);
    const errors = [];
    const rows = [];

    jobs.forEach(function (job, i) {
      const err = check(job, today);
      if (err) {
        errors.push({ index: i, message: err });
        return;
      }
      const s = monthIndex(job.start.y, job.start.m);
      const e = job.current ? now : monthIndex(job.end.y, job.end.m);
      rows.push({
        index: i,
        name: (job.name || '').trim(),
        start: fromIndex(s),
        end: fromIndex(e),
        current: !!job.current,
        s: s,
        e: e,
        months: monthsBetween(s, e, mode)
      });
    });
    if (errors.length) return { mode: mode, errors: errors };

    rows.sort(function (a, b) { return a.s - b.s || a.e - b.e || a.index - b.index; });

    // 合計：どこかの会社に在籍していた月を1回ずつ数える
    const ranges = rows.map(function (r) { return coveredRange(r.s, r.e, mode); })
      .filter(Boolean)
      .sort(function (a, b) { return a.first - b.first; });
    let total = 0;
    let cur = null;
    ranges.forEach(function (r) {
      if (cur && r.first <= cur.last) {
        cur.last = Math.max(cur.last, r.last);
      } else {
        if (cur) total += cur.last - cur.first + 1;
        cur = { first: r.first, last: r.last };
      }
    });
    if (cur) total += cur.last - cur.first + 1;
    const sum = rows.reduce(function (a, r) { return a + r.months; }, 0);

    // 空白期間：前の会社の退社月の翌月から、次の会社の入社月の前月まで（数え方によらない）
    const gaps = [];
    let maxEnd = null;
    let prev = null;
    rows.forEach(function (r) {
      if (maxEnd !== null && r.s > maxEnd + 1) {
        gaps.push({
          after: prev,
          before: r,
          from: fromIndex(maxEnd + 1),
          to: fromIndex(r.s - 1),
          months: r.s - maxEnd - 1
        });
      }
      if (maxEnd === null || r.e >= maxEnd) {
        maxEnd = r.e;
        prev = r;
      }
    });

    return {
      mode: mode,
      errors: [],
      rows: rows,
      total: total,
      sum: sum,
      overlap: sum - total,
      gaps: gaps
    };
  }

  function companyName(r) {
    return r.name || '株式会社○○';
  }

  /*
   * 履歴書の職歴欄の形（年・月・内容をタブ区切り）。在職中があれば「現在に至る」。
   * 入社・退社を年月の順に並べる。同じ月なら、ほかの会社の退社を先に書く。
   */
  function resumeRows(result, calendar) {
    const events = [];
    result.rows.forEach(function (r, i) {
      events.push({ at: r.s, job: i, exit: false, line: { year: yearText(r.start.y, r.start.m, 'start', calendar), month: r.start.m + '月', text: companyName(r) + ' 入社' } });
      if (!r.current) {
        events.push({ at: r.e, job: i, exit: true, line: { year: yearText(r.end.y, r.end.m, 'end', calendar), month: r.end.m + '月', text: companyName(r) + ' 退社' } });
      }
    });
    events.sort(function (a, b) {
      if (a.at !== b.at) return a.at - b.at;
      if (a.job === b.job) return a.exit - b.exit; // 同じ会社は入社が先
      if (a.exit !== b.exit) return a.exit ? -1 : 1;
      return a.job - b.job;
    });
    const lines = events.map(function (e) { return e.line; });
    if (result.rows.some(function (r) { return r.current; })) lines.push({ year: '', month: '', text: '現在に至る' });
    lines.push({ year: '', month: '', text: '以上' });
    return lines;
  }

  function resumeText(result, calendar) {
    return ['職歴'].concat(resumeRows(result, calendar).map(function (l) {
      return l.year + '\t' + l.month + '\t' + l.text;
    })).join('\n');
  }

  /** 1社分の期間「2015年4月〜2020年3月」。在職中は「〜現在」 */
  function periodText(r, calendar) {
    return ymText(r.start.y, r.start.m, 'start', calendar) + '〜' +
      (r.current ? '現在' : ymText(r.end.y, r.end.m, 'end', calendar));
  }

  /** 職務経歴書などに貼る一覧 */
  function listText(result, calendar) {
    const lines = result.rows.map(function (r) {
      return periodText(r, calendar) + '（' + durationText(r.months) + '）' + companyName(r) + (r.current ? '（在職中）' : '');
    });
    lines.push('合計 ' + durationText(result.total) + (result.overlap > 0 ? '（重なる' + result.overlap + 'か月は1回だけ数えています）' : ''));
    lines.push('数え方：' + MODES[result.mode]);
    return lines.join('\n');
  }

  return {
    MODES, monthIndex, fromIndex, monthsBetween, durationText, warekiOf, yearText, ymText,
    check, summarize, resumeRows, resumeText, periodText, listText
  };
});
