'use strict';

// 同一篇长线更新的博文只形成一个节点。按事件日期排序，和博客发文编号互不影响。
hexo.extend.helper.register('aboutTimeline', function () {
  const entries = this.site.data.about.milestones;
  return this.site.posts.toArray()
    .filter(post => post.published && post.categories.toArray().some(c => c.name === 'Hello World'))
    .map(post => {
      const event = post.milestone || entries?.[post.blog_id] || {};
      return {
        date: this.date(event.date || post.date, 'YYYY-MM-DD'),
        title: event.title || post.title.replace(/^Hello World\s*[|｜]\s*/, ''),
        quote: event.quote,
        image: event.image,
        alt: event.alt,
        url: this.url_for(post.path)
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
});
