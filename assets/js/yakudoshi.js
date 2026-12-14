/*
 * 厄年・年祝い（長寿祝い）
 *
 * 根拠（2026年12月14日に各ページを確認）
 * ■厄年：数え年で 男性25・42・61歳、女性19・33・37・61歳。前の年が前厄、次の年が後厄
 *   - 宮城県神社庁「人生儀礼」 https://miyagi-jinjacho.or.jp/oharai/jinsei.html
 *     （本文の女性は19・33・37歳、表には61歳もある。数え年は新年を迎えるたびに1歳加える）
 *   - 警固神社「厄年早見表」 https://kegojinja.or.jp/taizen/yakudoshi-hayamihyo/
 *     （男女とも61歳を含む。元日区切りと立春区切りの両方の表がある）
 *   違う数え方の例
 *   - 川崎大師「厄年」 https://www.kawasakidaishi.com/yakuyoke/yakudoshi/
 *     （その年の満年齢で、男性25・42歳、女性19・33歳、男女とも60歳）
 * ■年祝い：還暦60、古希70、喜寿77、傘寿80、米寿88、卒寿90、白寿99、百寿100
 *   - nippon.com「長寿のお祝い」 https://www.nippon.com/ja/japan-data/h01872/
 *   - All About「長寿のお祝い」 https://allabout.co.jp/gm/gc/485500/
 *     （還暦の項目はない。数え年・満年齢のどちらで祝うか決まりはない）
 *   - 楽天市場「長寿・賀寿のお祝い」 https://event.rakuten.co.jp/keirou/special/gaju/
 *     （本来は数え年、最近は満年齢で祝う人が増えている）
 *   還暦は生まれ年の干支に還る年（生まれ年＋60年）なので、満60歳＝数え61歳で、年は1つに決まる。
 *   ほかの年祝いは、数え年なら満年齢より1年早い。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./jdn.js'), require('./wareki.js'));
  } else {
    root.Koyomi = root.Koyomi || {};
    root.Koyomi.yakudoshi = factory(root.Koyomi.jdn, root.Koyomi.wareki);
  }
})(typeof self !== 'undefined' ? self : this, function (jdn, wareki) {
  'use strict';

  // 本厄の数え年
  const YAKU = { male: [25, 42, 61], female: [19, 33, 37, 61] };
  const SEX_LABEL = { male: '男性', female: '女性' };

  // kazoe：数え年で祝うときの数え年、man：満年齢で祝うときの満年齢
  const IWAI = [
    { name: '還暦', kazoe: 61, man: 60 },
    { name: '古希', kazoe: 70, man: 70 },
    { name: '喜寿', kazoe: 77, man: 77 },
    { name: '傘寿', kazoe: 80, man: 80 },
    { name: '米寿', kazoe: 88, man: 88 },
    { name: '卒寿', kazoe: 90, man: 90 },
    { name: '白寿', kazoe: 99, man: 99 },
    { name: '百寿', kazoe: 100, man: 100 }
  ];

  /** 数え年（生まれた年が1歳、元日ごとに1歳増える） */
  function kazoe(birthYear, year) {
    return year - birthYear + 1;
  }

  /** その年の厄年。{ type: '前厄'|'本厄'|'後厄', kazoe, honyaku } か null */
  function yaku(birthYear, sex, year) {
    const k = kazoe(birthYear, year);
    for (const age of YAKU[sex] || []) {
      if (k === age - 1) return { type: '前厄', kazoe: k, honyaku: age };
      if (k === age) return { type: '本厄', kazoe: k, honyaku: age };
      if (k === age + 1) return { type: '後厄', kazoe: k, honyaku: age };
    }
    return null;
  }

  /** その年の年祝い。by は '両方'（還暦）・'数え年'・'満年齢' */
  function iwai(birthYear, year) {
    const k = kazoe(birthYear, year);
    const result = [];
    IWAI.forEach(function (i) {
      const byKazoe = k === i.kazoe;
      const byMan = k - 1 === i.man;
      if (byKazoe && byMan) result.push({ name: i.name, by: '両方', label: i.name + '（満' + i.man + '歳・数え' + i.kazoe + '歳）' });
      else if (byKazoe) result.push({ name: i.name, by: '数え年', label: i.name + '（数え年で祝う場合・数え' + i.kazoe + '歳）' });
      else if (byMan) result.push({ name: i.name, by: '満年齢', label: i.name + '（満年齢で祝う場合・満' + i.man + '歳）' });
    });
    return result;
  }

  /**
   * その年の年齢。before：誕生日の前までの満年齢、after：誕生日からの満年齢。
   * 2月29日生まれは、うるう年でない年は3月1日から1歳増えるものとして表示する。
   */
  function ages(birth, year) {
    const shift = birth.m === 2 && birth.d === 29 && !jdn.isLeapYear(year);
    return {
      kazoe: kazoe(birth.y, year),
      before: year - birth.y - 1,
      after: year - birth.y,
      turn: shift ? { m: 3, d: 1 } : { m: birth.m, d: birth.d }
    };
  }

  function ageText(birth, year) {
    const a = ages(birth, year);
    const head = '数え' + a.kazoe + '歳・満';
    if (a.after === 0) return head + '0歳';
    if (a.turn.m === 1 && a.turn.d === 1) return head + a.after + '歳';
    return head + a.before + '歳（' + a.turn.m + '月' + a.turn.d + '日から' + a.after + '歳）';
  }

  /** 1人分。sex は 'male' | 'female' | 'none'（厄年を調べない）。日付が不正・生まれる前の年は null */
  function person(birth, sex, year) {
    if (!jdn.isValidDate(birth.y, birth.m, birth.d) || year < birth.y) return null;
    return {
      ageText: ageText(birth, year),
      checked: sex in YAKU,
      yaku: yaku(birth.y, sex, year),
      iwai: iwai(birth.y, year),
      // 立春で年を区切る寺社では、前の年の生まれとして数える可能性がある
      beforeRisshun: birth.m === 1 || (birth.m === 2 && birth.d <= 4)
    };
  }

  function yakuText(p) {
    if (!p.checked) return '調べていません';
    return p.yaku ? p.yaku.type + '（数え' + p.yaku.kazoe + '歳）' : 'なし';
  }

  function iwaiText(p) {
    return p.iwai.length ? p.iwai.map(function (i) { return i.label; }).join('、') : 'なし';
  }

  function yearLabel(y) {
    return wareki.fromYear(y).map(function (e) { return e.label; }).join('・');
  }

  /** コピー用の文章。list は { name, result } の配列 */
  function toText(list, year) {
    return [year + '年（' + yearLabel(year) + '）の厄年・年祝い'].concat(list.map(function (x) {
      return '\n' + x.name + '：' + x.result.ageText + '\n厄年：' + yakuText(x.result) + '\n年祝い：' + iwaiText(x.result);
    })).concat('\n※厄年は数え年（元日区切り）の一般的な年齢です。寺社や地域で違うことがあります。').join('\n');
  }

  /** 最初に選んでおく年。11月・12月は翌年を調べる人が多いので翌年にする */
  function defaultYear(today) {
    return today.m >= 11 ? today.y + 1 : today.y;
  }

  function birthCell(y) {
    return '<td>' + y + '年<span class="yk-era">' + yearLabel(y) + '</span></td>';
  }

  /** 早見表1年分のHTML（HTMLに載せる分と、ブラウザで作る分の両方で使う） */
  function tableHtml(year, open) {
    let h = '<details class="yk-year" data-year="' + year + '"' + (open ? ' open' : '') + '>' +
      '<summary class="yk-year__title">' + year + '年（' + yearLabel(year) + '）の早見表</summary>';
    ['male', 'female'].forEach(function (sex) {
      h += '\n<div class="table-wrap"><table class="table yk-table"><caption class="yk-caption">' + SEX_LABEL[sex] +
        'の厄年（生まれ年）</caption><thead><tr><th>本厄の数え年</th><th>前厄</th><th>本厄</th><th>後厄</th></tr></thead><tbody>';
      YAKU[sex].forEach(function (age) {
        h += '\n<tr><td>' + age + '歳</td>' + [age - 1, age, age + 1].map(function (k) {
          return birthCell(year - k + 1);
        }).join('') + '</tr>';
      });
      h += '</tbody></table></div>';
    });
    h += '\n<div class="table-wrap"><table class="table yk-table"><caption class="yk-caption">年祝い（生まれ年）</caption>' +
      '<thead><tr><th>年祝い</th><th>数え年で祝う</th><th>満年齢で祝う</th></tr></thead><tbody>';
    IWAI.forEach(function (i) {
      h += '\n<tr><td>' + i.name + '<span class="yk-era">' +
        (i.kazoe === i.man ? i.man + '歳' : '満' + i.man + '歳・数え' + i.kazoe + '歳') + '</span></td>' +
        birthCell(year - i.kazoe + 1) + birthCell(year - i.man) + '</tr>';
    });
    return h + '</tbody></table></div></details>';
  }

  return { YAKU, IWAI, kazoe, yaku, iwai, ages, ageText, person, yakuText, iwaiText, yearLabel, toText, defaultYear, tableHtml };
});
