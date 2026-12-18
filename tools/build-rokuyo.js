/*
 * 六曜カレンダーのページに載せる「◯年の大安の日」の一覧（HTMLに最初から書き込む分）を作り直す。
 * 使い方: node tools/build-rokuyo.js [年]　（省略すると来年。毎年12月ごろに翌年の分で実行して差し替える）
 * 日付は kyureki.js の計算から作る。tests/rokuyo-taian.test.js がページの一覧と計算の一致を確かめる。
 */
const fs = require('node:fs');
const path = require('node:path');
const jdn = require('../assets/js/jdn.js');
const kyureki = require('../assets/js/kyureki.js');

const START = '<!-- 大安の年間一覧ここから -->';
const END = '<!-- 大安の年間一覧ここまで -->';

/** その年の大安の日を月ごとに [{ m, days: [{ d, wd, uncertain }] }] */
function taianByMonth(year) {
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const days = [];
    for (let d = 1; d <= jdn.daysInMonth(year, m); d++) {
      if (kyureki.rokuyo(year, m, d) !== '大安') continue;
      days.push({ d: d, wd: jdn.WEEKDAYS[jdn.weekday(jdn.toJdn(year, m, d))], uncertain: kyureki.isUncertain(year, m, d) });
    }
    months.push({ m: m, days: days });
  }
  return months;
}

function sectionHtml(year) {
  const months = taianByMonth(year);
  const total = months.reduce((n, mo) => n + mo.days.length, 0);
  const anyUncertain = months.some((mo) => mo.days.some((x) => x.uncertain));
  const rows = months.map((mo) =>
    `          <tr><td>${mo.m}月</td><td>${mo.days.map((x) => `<span>${x.d}日（${x.wd}）${x.uncertain ? '※' : ''}</span>`).join(' ')}</td><td>${mo.days.length}日</td></tr>`
  ).join('\n');
  return [
    `    <section id="taian-${year}" data-year="${year}">`,
    `    <h2 class="section-title">${year}年の大安の日</h2>`,
    `    <p class="text">${year}年の大安は${total}日あります。月ごとの日付と曜日は次のとおりです。</p>`,
    '    <div class="table-wrap">',
    '      <table class="table rk-days rk-year">',
    '        <thead>',
    '          <tr><th>月</th><th>大安の日</th><th>日数</th></tr>',
    '        </thead>',
    '        <tbody>',
    rows,
    '        </tbody>',
    '      </table>',
    '    </div>',
    `    <p class="note">六曜は、このページと同じ方法で旧暦から計算した目安です。祝日は入れていません。${anyUncertain ? '※の日は、旧暦の月の境目の計算が微妙で、六曜が1日ずれる可能性があります。' : ''}</p>`,
    '    </section>'
  ].join('\n');
}

module.exports = { START, END, taianByMonth, sectionHtml };

if (require.main === module) {
  const year = Number(process.argv[2] || new Date().getFullYear() + 1);
  if (!Number.isInteger(year) || year < kyureki.MIN_YEAR || year > kyureki.MAX_YEAR) throw new Error('年は1901〜2099で指定してください');
  const file = path.join(__dirname, '../rokuyo/index.html');
  let html = fs.readFileSync(file, 'utf8');
  const nl = html.includes('\r\n') ? '\r\n' : '\n';
  const a = html.indexOf(START);
  const b = html.indexOf(END);
  if (a < 0 || b < a) throw new Error('大安の年間一覧の目印が見つかりません');
  html = html.slice(0, a + START.length) + nl + sectionHtml(year).split('\n').join(nl) + nl + '    ' + html.slice(b);
  fs.writeFileSync(file, html);
  console.log(year + '年の大安の一覧を書き出しました');
}
