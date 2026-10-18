/* global hexo */
'use strict';

// 在文章頁輸出 BlogPosting、在首頁輸出 WebSite + Person 的 JSON-LD 結構化資料。
// 用 after_render:html filter 而不是 injector：injector 的內容在註冊時就固定，無法依頁面變化。

const { stripHTML, truncate, full_url_for } = require('hexo-util');

const AUTHOR = {
  github: 'https://github.com/Eva813',
  linkedin: 'https://www.linkedin.com/in/eva-chan-671b82156',
  avatar: '/images/eva-round.png'
};

function fullUrl(path) {
  return full_url_for.call(hexo, path);
}

function person() {
  const { config } = hexo;
  return {
    '@type': 'Person',
    name: config.author,
    url: fullUrl('/'),
    image: fullUrl(AUTHOR.avatar),
    sameAs: [AUTHOR.github, AUTHOR.linkedin]
  };
}

function toArray(field) {
  if (!field) return [];
  return typeof field.toArray === 'function' ? field.toArray() : [].concat(field);
}

function describe(page) {
  if (page.description) return page.description;
  const source = page.excerpt || page.content || '';
  return truncate(stripHTML(source).replace(/\s+/g, ' ').trim(), { length: 120 });
}

function firstImage(page) {
  const match = /<img[^>]+src="([^"]+)"/i.exec(page.content || '');
  if (!match) return undefined;
  return /^https?:\/\//.test(match[1]) ? match[1] : fullUrl(match[1]);
}

function blogPosting(page) {
  const { config } = hexo;
  const url = page.permalink;
  const tags = toArray(page.tags).map(tag => tag.name);
  const categories = toArray(page.categories).map(category => category.name);

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: page.title,
    description: describe(page),
    image: firstImage(page),
    datePublished: page.date && page.date.format(),
    dateModified: (page.updated || page.date).format(),
    inLanguage: config.language,
    keywords: tags.length ? tags.join(', ') : undefined,
    articleSection: categories[0],
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    author: person(),
    publisher: person()
  };
}

function website() {
  const { config } = hexo;
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: config.title,
    alternateName: config.subtitle || undefined,
    description: config.description,
    url: fullUrl('/'),
    inLanguage: config.language,
    author: person()
  };
}

function toScript(data) {
  // 跳脫 <，避免內容裡的 </script> 提早結束標籤
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

hexo.extend.filter.register('after_render:html', (html, locals) => {
  const page = locals && locals.page;
  if (!page) return html;

  let data;
  if (page.__post) data = blogPosting(page);
  else if (page.__index && (page.current || 1) === 1) data = website();
  if (!data) return html;

  return html.replace('</head>', `${toScript(data)}</head>`);
});
