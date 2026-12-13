// アクセス解析（Google アナリティクス 4）。公開サイトでだけ読み込む（手元での確認は計測しない）。
(function () {
  if (location.hostname !== 'koyomi.lighthousemoon-lab.com') return;
  var id = 'G-MWPBEJHH68';

  // URL の ?ym= など、ツールの操作内容は送らない（流入元を示す utm_ だけ残す）
  var utm = location.search.replace(/^\?/, '').split('&').filter(function (p) {
    return p.indexOf('utm_') === 0;
  }).join('&');

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id, {
    page_location: location.origin + location.pathname + (utm ? '?' + utm : '')
  });

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(s);
})();
