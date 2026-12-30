'use strict'

// Only a standalone reign period immediately after a model heading. Preserve code samples.
const period = /(<\/h2>\s*)<p><code>(\d{4}\.\d{2}\.\d{2})\s*—\s*(\d{4}\.\d{2}\.\d{2}|至今)(?:\s*·\s*((?:年内)?在位\s*\d+\s*天))?\s*<\/code><\/p>/g
const time = value => value === '至今' ? value : `<time datetime="${value.replaceAll('.', '-')}">${value}</time>`

module.exports = function eraDates(html) {
  return html.replace(period, (original, heading, start, end, days) => {
    if (!days && end !== '至今') return original
    const span = days ? `<span class="era-days">${days}</span>` : ''
    return `${heading}<p class="era-period"><span>${time(start)} <span class="era-dash">—</span> ${time(end)}</span>${span}</p>`
  })
}
