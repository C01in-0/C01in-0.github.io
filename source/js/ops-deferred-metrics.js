(() => {
  'use strict';

  if (window.__COLIN_METRICS_SCHEDULED__) return;
  window.__COLIN_METRICS_SCHEDULED__ = true;

  const REMOTE_SRC = 'https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js';
  // Retired article URLs, 2027-01-01. Each subtotal excludes its audit visit.
  // These visits are already in the site total. Only adjust the article display.
  const legacyViews = {
    '/posts/fd2c60d3': 161 + 2 + 64,
    '/posts/5501a000': 168,
    '/posts/ff2cdf7c': 107 + 36,
    '/posts/pwn-refined-01': 8 + 30,
    '/posts/550fb896': 5 + 55,
    '/posts/hackaprompt-tutorial': 9
  };
  let loaded = false;
  let remoteScript;
  let viewObserver;

  function watchArticleViews() {
    viewObserver?.disconnect();
    viewObserver = null;
    const extra = legacyViews[location.pathname.replace(/\.html$/, '')];
    const counter = document.getElementById('busuanzi_value_page_pv');
    if (!extra || !counter || location.hostname !== 'c01in.com') return;

    // Busuanzi fills this element asynchronously on both direct and PJAX loads.
    viewObserver = new MutationObserver((_, observer) => {
      const value = counter.textContent.trim();
      if (!/^\d+$/.test(value)) return;
      counter.textContent = String(Number(value) + extra);
      observer.takeRecords(); // Ignore our own write, even when the counter refreshes.
    });
    viewObserver.observe(counter, { childList: true });
  }

  function loadMetrics() {
    if (loaded || document.querySelector('script[data-ops-metrics-remote]')) return;
    loaded = true;
    watchArticleViews();
    ['pointerdown', 'keydown', 'scroll'].forEach(type => {
      window.removeEventListener(type, loadMetrics);
    });
    remoteScript = document.createElement('script');
    remoteScript.async = true;
    remoteScript.src = REMOTE_SRC;
    remoteScript.dataset.opsMetricsRemote = 'true';
    document.head.appendChild(remoteScript);
  }

  function scheduleMetrics() {
    setTimeout(() => {
      if ('requestIdleCallback' in window) requestIdleCallback(loadMetrics, { timeout: 2200 });
      else loadMetrics();
    }, 5200);
  }

  ['pointerdown', 'keydown', 'scroll'].forEach(type => window.addEventListener(type, loadMetrics, { passive: true }));

  if (document.readyState === 'complete') scheduleMetrics();
  else window.addEventListener('load', scheduleMetrics, { once: true });

  document.addEventListener('pjax:complete', () => {
    if (!loaded) return;
    loaded = false;
    remoteScript?.remove();
    document.querySelectorAll('script[src*="busuanzi?jsonpCallback="]').forEach(script => script.remove());
    loadMetrics();
  });
})();
