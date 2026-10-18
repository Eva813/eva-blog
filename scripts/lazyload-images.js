/* global hexo */
'use strict';

// 文章圖片改用瀏覽器原生 lazy loading。
// 不用 NexT 的 lazyload：它把 src 換成 data-src 再靠 JS 載入，不執行 JS 的 AI 爬蟲與 RSS 閱讀器會看不到圖片。
// 第一張圖通常在首屏，延遲載入會拖慢 LCP，所以保留正常載入。

hexo.extend.filter.register('after_post_render', data => {
  let index = 0;
  data.content = data.content.replace(/<img(?![^>]*\sloading=)([^>]*)>/gi, (match, attrs) => {
    index += 1;
    if (index === 1) return match;
    return `<img loading="lazy" decoding="async"${attrs}>`;
  });
  return data;
});
