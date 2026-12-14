/*
 * 入学・卒業年ページの「生まれ年度別 早見表」（HTMLに直接載せる分）を作り直す。
 * 使い方: node tools/build-gakureki.js
 * 載せる年度を変えるときは、下の GROUPS を直してから実行する。
 */
const fs = require('node:fs');
const path = require('node:path');
const gakureki = require('../assets/js/gakureki.js');

// [最初の年度, 最後の年度]。新しい順。履歴書を書く年齢（高校入学前の中学3年生〜60代半ば）に合わせる
const GROUPS = [[2000, 2011], [1990, 1999], [1980, 1989], [1970, 1979], [1960, 1969]];

const file = path.join(__dirname, '../gakureki/index.html');
const START = '<!-- 早見表ここから -->';
const END = '<!-- 早見表ここまで -->';

const html = fs.readFileSync(file, 'utf8');
const a = html.indexOf(START);
const b = html.indexOf(END);
if (a < 0 || b < a) throw new Error('早見表の目印が見つかりません');

const tables = GROUPS.map((g, i) => gakureki.hayamiHtml(g[0], g[1], i === 0));
fs.writeFileSync(file, html.slice(0, a + START.length) + '\n' + tables.join('\n') + '\n' + html.slice(b));
console.log(GROUPS.map((g) => g.join('〜')).join('、') + ' 年度を書き出しました');
