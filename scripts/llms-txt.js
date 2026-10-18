/* global hexo */
'use strict';

// 依照 https://llmstxt.org 格式產生 /llms.txt：網站簡介 + 依分類分組的文章索引

const { full_url_for } = require('hexo-util');
const { AUTHOR, toArray, describe } = require('./lib/seo-utils');

const UNCATEGORIZED = '其他';

function oneLine(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function link(post) {
  // 標題裡的方括號會破壞 Markdown 連結語法
  const title = oneLine(post.title).replace(/[[\]]/g, '');
  return `- [${title}](${post.permalink}): ${oneLine(describe(post))}`;
}

hexo.extend.generator.register('llms-txt', locals => {
  const { config } = hexo;
  const groups = new Map();

  locals.posts.sort('-date').forEach(post => {
    const category = toArray(post.categories).map(c => c.name)[0] || UNCATEGORIZED;
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(post);
  });

  // 分類依文章數由多到少排序，「其他」放最後
  const sections = [...groups.entries()]
    .sort(([a, x], [b, y]) => (a === UNCATEGORIZED) - (b === UNCATEGORIZED) || y.length - x.length)
    .map(([category, posts]) => [`## ${category}`, '', ...posts.map(link)].join('\n'));

  const lines = [
    `# ${config.title}`,
    '',
    `> ${oneLine(config.description)}`,
    '',
    `作者：${config.author}。網站：${full_url_for.call(hexo, '/')}；GitHub：${AUTHOR.github}；LinkedIn：${AUTHOR.linkedin}。`,
    `完整文章清單請見 sitemap：${full_url_for.call(hexo, '/sitemap.xml')}；最新 20 篇全文請見 RSS：${full_url_for.call(hexo, '/atom.xml')}。`,
    '',
    ...sections.flatMap(section => [section, ''])
  ];

  return { path: 'llms.txt', data: lines.join('\n') };
});
