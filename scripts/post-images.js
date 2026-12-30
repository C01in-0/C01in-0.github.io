'use strict';

const postImages = require('../lib/post-images.cjs');

// Apply only to rendered pages, leaving Markdown, feeds and search data intact.
hexo.extend.filter.register('after_render:html', html =>
  html.includes('id="article-container"') ? postImages(html) : html
);
