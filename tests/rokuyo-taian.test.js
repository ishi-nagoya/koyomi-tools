// 六曜ページにHTMLで載せた「◯年の大安の日」が、kyureki.js の計算と一致するか
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jdn = require('../assets/js/jdn.js');
const kyureki = require('../assets/js/kyureki.js');
const build = require('../tools/build-rokuyo.js');

const html = fs.readFileSync(path.join(__dirname, '../rokuyo/index.html'), 'utf8').replace(/\r\n/g, '\n');
const block = html.slice(html.indexOf(build.START) + build.START.length, html.indexOf(build.END));
const year = Number((/data-year="(\d{4})"/.exec(block) || [])[1]);

test('大安の年間一覧がページにある', () => {
  assert.ok(html.indexOf(build.START) > 0 && html.indexOf(build.END) > html.indexOf(build.START), '目印がない');
  assert.ok(year >= kyureki.MIN_YEAR && year <= kyureki.MAX_YEAR, `年が読めない: ${year}`);
  assert.match(block, new RegExp(`<h2 class="section-title">${year}年の大安の日</h2>`));
  assert.match(block, /旧暦から計算した目安/);
});

test('ページの一覧が、生成スクリプトの出力と完全に一致する（手で直していない）', () => {
  assert.equal(block.trim(), build.sectionHtml(year).trim());
});

test('ページの一覧の日付が、kyureki.js の大安の日とすべて一致する', () => {
  const rows = [...block.matchAll(/<tr><td>(\d+)月<\/td><td>(.*?)<\/td><td>(\d+)日<\/td><\/tr>/g)];
  assert.equal(rows.length, 12);
  let total = 0;
  for (const [, m, cells, count] of rows) {
    const listed = [...cells.matchAll(/<span>(\d+)日（(.)）※?<\/span>/g)].map((x) => `${x[1]}${x[2]}`);
    const expected = [];
    for (let d = 1; d <= jdn.daysInMonth(year, +m); d++) {
      if (kyureki.rokuyo(year, +m, d) === '大安') expected.push(`${d}${jdn.WEEKDAYS[jdn.weekday(jdn.toJdn(year, +m, d))]}`);
    }
    assert.deepEqual(listed, expected, `${year}年${m}月`);
    assert.equal(+count, expected.length, `${year}年${m}月の日数`);
    total += expected.length;
  }
  assert.match(block, new RegExp(`${year}年の大安は${total}日あります`));
});

test('一覧の年が古くなっていない（年が変わったら node tools/build-rokuyo.js で差し替える）', () => {
  const now = new Date(Date.now() + 9 * 3600 * 1000).getUTCFullYear();
  assert.ok(year >= now, `ページの大安の一覧は${year}年のままです。node tools/build-rokuyo.js ${now} などで差し替えてください`);
});

test('2027年の具体例', () => {
  const months = build.taianByMonth(2027);
  assert.deepEqual(months[0].days.map((x) => `${x.d}${x.wd}`), ['2土', '13水', '19火', '25月', '31日']);
  assert.equal(months.reduce((n, mo) => n + mo.days.length, 0), 60);
});
