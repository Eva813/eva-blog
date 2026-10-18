'use strict';

// seo-jsonld.js 與 llms-txt.js 共用的工具函式

const { stripHTML, truncate, unescapeHTML } = require('hexo-util');

const AUTHOR = {
  github: 'https://github.com/Eva813',
  linkedin: 'https://www.linkedin.com/in/eva-chan-671b82156',
  avatar: '/images/eva-round.png'
};

function toArray(field) {
  if (!field) return [];
  return typeof field.toArray === 'function' ? field.toArray() : [].concat(field);
}

// 優先用 front-matter 的 description，沒有就取摘要或內文前 120 字（略過程式碼區塊）
function describe(page) {
  if (page.description) return page.description;
  const source = (page.excerpt || page.content || '')
    .replace(/<figure class="highlight[\s\S]*?<\/figure>/g, ' ')
    .replace(/<pre[\s\S]*?<\/pre>/g, ' ');
  const text = unescapeHTML(stripHTML(source))
    // Hexo 會把 { } 轉成 &#123; &#125;，unescapeHTML 不處理數字實體
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code))
    .replace(/\s+/g, ' ')
    .trim();
  return truncate(text, { length: 120 });
}

module.exports = { AUTHOR, toArray, describe };
