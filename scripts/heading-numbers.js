'use strict';
const eraDates = require('../lib/era-dates.cjs');

// Insert numbers after Markdown has assigned its IDs, before Hexo builds the TOC.
// Treat skipped heading levels like Hexo's toc helper does.
const unnumbered = /^(?:Intro|前言(?:与论文信息)?|题目描述|参考文献|参考资料|持续更新ing…|20\d\d[.年/-]\d{1,2}[.月/-]\d{1,2}日?)$/i;
const ordinal = /^(?:[一二三四五六七八九十]+、|第[一二三四五六七八九十\d]+[步章节]|解法[一二三四五六七八九十\d]+|(?:Week\s*|Pwn)\d+)/i;

hexo.extend.filter.register('after_post_render', data => {
  if (!/^_posts\//.test(data.source || '')) return;

  // The chronology already carries its own Roman numerals and section structure.
  const timeline = eraDates(data.content);
  if (timeline !== data.content) {
    data.content = timeline;
    return;
  }

  const stack = [{ level: 0, prefix: '', count: 0 }];
  data.content = data.content.replace(/(<h([1-6])\b[^>]*>)([\s\S]*?)(<\/h\2>)/gi,
    (html, open, level, body, close) => {
      while (stack[stack.length - 1].level >= +level) stack.pop();
      const parent = stack[stack.length - 1];
      const node = { level: +level, prefix: '', count: 0 };
      stack.push(node);
      const title = body.replace(/<[^>]+>/g, '').trim();
      if (!title || unnumbered.test(title)) return html;

      const label = title.match(/^(\d+(?:\.\d+)*)(?:\.(?!\d)|、|｜|[ \t])/);
      if (label) {
        node.prefix = label[1];
        parent.count = Number(node.prefix.split('.').pop());
        if (label[0].endsWith('｜')) parent.width = node.prefix.length;
        return html;
      }
      parent.count++;
      if (ordinal.test(title)) return html;
      if (parent.width) {
        node.prefix = String(parent.count).padStart(parent.width, '0');
        return open + node.prefix + '｜' + body + close;
      }
      node.prefix = parent.prefix ? parent.prefix + '.' + parent.count : String(parent.count);
      const separator = parent.prefix ? ' ' : '. ';
      return open + node.prefix + separator + body + close;
    });
}, 8);
