'use strict';

// Each entry describes an approved original [width, height, hasWebp].
// A single 1x srcset serves the smaller copy; the lightbox still reads img.src.
const images = require('./post-images.json');

module.exports = function postImages(html) {
  return html.replace(/<img\b[^>]*>/gi, tag => {
    const src = tag.match(/\ssrc=["']((?:\.\.\/|\/)images\/blog\d+\/[^"'?#]+)["']/i)?.[1];
    if (!src || /\ssrcset=/i.test(tag)) return tag;
    let key;
    try { key = decodeURI(src.replace(/^\.\.\//, '/')); } catch { return tag; }
    const info = images[key];
    if (!info) return tag;

    const [width, height, preview] = info;
    let attrs = preview ? ` srcset="${src}.webp 1x"` : '';
    if (!/\s(?:width|height|style)=/i.test(tag)) {
      attrs += ` width="${width}" height="${height}" style="height:auto"`;
    }
    if (!/\sdecoding=/i.test(tag)) attrs += ' decoding="async"';
    return tag.replace(/\s*\/?>$/, end => attrs + end);
  });
};
