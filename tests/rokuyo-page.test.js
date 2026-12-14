// 六曜ページの動き。ページ内のスクリプトを、最小限の DOM の代用品の上でそのまま動かす
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const jdn = require('../assets/js/jdn.js');
const kyureki = require('../assets/js/kyureki.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const html = read('rokuyo/index.html');
const inline = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
const text = (s) => s.replace(/<[^>]*>/g, '');

/** now（端末の現地時刻）に開いたページ */
function openPage(now, search = '') {
  const elements = {};
  for (const m of html.matchAll(/<[a-z0-9]+\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
    elements[m[1]] = {
      hidden: /\shidden\b/.test(m[0]), textContent: '', innerHTML: '', value: '', disabled: false, className: '',
      listeners: {},
      addEventListener(type, fn) { this.listeners[type] = fn; },
      click() { this.listeners.click(); }
    };
  }
  const page = { now: now, urls: [], el: (id) => elements[id], listeners: {} };
  class FakeDate extends Date {
    constructor(...args) { if (args.length) super(...args); else super(page.now); }
  }
  const context = vm.createContext({
    Date: FakeDate,
    location: { search, pathname: '/rokuyo/', hash: '' },
    history: { replaceState(a, b, url) { page.urls.push(url); } },
    document: {
      hidden: false,
      getElementById: (id) => elements[id],
      querySelectorAll: () => [],
      addEventListener(type, fn) { page.listeners[type] = fn; }
    }
  });
  for (const code of [read('assets/js/jdn.js'), read('assets/js/kyureki.js'), inline]) vm.runInContext(code, context);
  return page;
}

/** カレンダーの表から、その六曜の日を「1日（火）」の形で拾う */
function daysInCalendar(page, name) {
  const days = [];
  page.el('cal-body').innerHTML.split('<tr>').slice(1).forEach((row) => {
    row.split('<td').slice(1).forEach((cell, wd) => {
      const m = /cal__day">(\d+)<.*?cal__rokuyo[^>]*>([^<]+)</.exec(cell);
      if (m && m[2] === name) days.push(`${m[1]}日（${jdn.WEEKDAYS[wd]}）`);
    });
  });
  return days;
}

function assertMonth(page, y, m) {
  assert.equal(page.el('cal-title').textContent, `${y}年${m}月`);
  assert.equal(page.el('month-days-title').textContent, `${y}年${m}月の大安・友引`);
  for (const [id, name] of [['month-taian', '大安'], ['month-tomobiki', '友引']]) {
    const listed = text(page.el(id).innerHTML).split(' ');
    assert.ok(listed.length >= 3, `${y}-${m} ${name}`);
    assert.deepEqual(listed, daysInCalendar(page, name), `${y}-${m} ${name}`);
  }
}

test('今日の六曜：端末の日付で曜日つきで出る', () => {
  const page = openPage(new Date(2026, 11, 14, 12));
  assert.equal(page.el('today').hidden, false);
  assert.equal(page.el('today-date').textContent, '2026年12月14日（月）');
  assert.equal(page.el('today-rokuyo').textContent, kyureki.rokuyo(2026, 12, 14));
  // 端末の日付の変わり目（標準時の設定に関係なく現地の日付）
  assert.equal(openPage(new Date(2026, 2, 5, 0, 0)).el('today-date').textContent, '2026年3月5日（木）');
  const night = openPage(new Date(2026, 2, 5, 23, 59));
  assert.equal(night.el('today-date').textContent, '2026年3月5日（木）');
  assert.equal(night.el('today-rokuyo').textContent, '大安');
  assert.match(night.el('today-rokuyo').className, /is-taian/);
});

test('今日の六曜：月を送っても変わらず、日付が変わって戻ると直る', () => {
  const page = openPage(new Date(2026, 11, 31, 23, 50), '?ym=2030-05');
  assert.equal(page.el('cal-title').textContent, '2030年5月');
  page.el('next').click();
  assert.equal(page.el('today-date').textContent, '2026年12月31日（木）');
  page.now = new Date(2027, 0, 1, 0, 10);
  page.listeners.visibilitychange();
  assert.equal(page.el('today-date').textContent, '2027年1月1日（金）');
  assert.equal(page.el('today-rokuyo').textContent, '仏滅');
  assert.equal(page.el('next-year').textContent, '来年（2028年）のカレンダーを見る');
  assertMonth(page, 2030, 6); // 見ている月はそのまま
});

test('大安・友引の一覧がカレンダーと一致し、月送りで変わる', () => {
  const page = openPage(new Date(2026, 0, 10));
  for (let i = 0; i < 36; i++) {
    assertMonth(page, 2026 + Math.floor(i / 12), i % 12 + 1);
    page.el('next').click();
  }
  page.el('prev').click();
  assertMonth(page, 2028, 12);
});

test('来年の入口：年末からでも1回で来年1月へ移る', () => {
  const page = openPage(new Date(2026, 11, 31, 23, 59));
  assert.equal(page.el('next-year').hidden, false);
  assert.equal(page.el('next-year').textContent, '来年（2027年）のカレンダーを見る');
  assert.deepEqual(page.urls, []); // 開いただけではURLを変えない
  page.el('next-year').click();
  assertMonth(page, 2027, 1);
  assert.deepEqual(page.urls, ['/rokuyo/?ym=2027-01']);
  assert.equal(openPage(new Date(2027, 0, 1)).el('next-year').textContent, '来年（2028年）のカレンダーを見る');
});

test('対応範囲の端', () => {
  const first = openPage(new Date(2026, 5, 1), '?ym=1901-01');
  assertMonth(first, 1901, 1);
  assert.equal(first.el('prev').disabled, true);

  const y2098 = openPage(new Date(2098, 11, 31));
  y2098.el('next-year').click();
  assertMonth(y2098, 2099, 1);

  const last = openPage(new Date(2099, 11, 31));
  assert.equal(last.el('today').hidden, false);
  assert.equal(last.el('next-year').hidden, true);
  assert.equal(last.el('next').disabled, true);
  assertMonth(last, 2099, 12);

  const out = openPage(new Date(2100, 0, 1));
  assert.equal(out.el('today').hidden, true);
  assert.equal(out.el('next-year').hidden, true);
  assertMonth(out, 2099, 12);
});

test('JavaScriptが動かないとき、空の枠や日付を残さない', () => {
  for (const id of ['today', 'cal-card', 'month-days', 'next-year']) {
    assert.match(html, new RegExp(`<[^>]*id="${id}"[^>]*\\shidden\\b`), id);
  }
  for (const id of ['today-date', 'today-rokuyo', 'month-days-title', 'month-taian', 'month-tomobiki', 'next-year']) {
    assert.match(html, new RegExp(`id="${id}"[^>]*></`), id);
  }
  assert.match(html, /<noscript>/);
});
