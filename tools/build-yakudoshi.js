/*
 * 厄年・年祝いページの早見表（HTMLに最初から載せる分）を作り直す。
 * 使い方: node tools/build-yakudoshi.js [最初の年] [年数]
 * 載せていない年はブラウザ側で作るので、更新を忘れても内容が古くなることはない。
 */
const fs = require('node:fs');
const path = require('node:path');
const yakudoshi = require('../assets/js/yakudoshi.js');

const file = path.join(__dirname, '../yakudoshi/index.html');
const first = Number(process.argv[2] || 2027);
const count = Number(process.argv[3] || 5);
const START = '<!-- 早見表ここから -->';
const END = '<!-- 早見表ここまで -->';

const html = fs.readFileSync(file, 'utf8');
const a = html.indexOf(START);
const b = html.indexOf(END);
if (a < 0 || b < a) throw new Error('早見表の目印が見つかりません');

const tables = [];
for (let y = first; y < first + count; y++) tables.push(yakudoshi.tableHtml(y, y === first));
fs.writeFileSync(file, html.slice(0, a + START.length) + '\n' + tables.join('\n') + '\n' + html.slice(b));
console.log(first + '年から' + count + '年分を書き出しました');
