// Compare cold mobile startup under the same synthetic network profile.
// Usage: node scripts/measure-startup.cjs http://127.0.0.1:8765/web/ [runs=3]
// Optional: ATLAS_DOWN_MBPS=8 ATLAS_LATENCY_MS=80 ATLAS_TIMEOUT_MS=60000
const {chromium} = require('playwright');

const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/web/');
const runs = Number(process.argv[3] || 3);
const mbps = Number(process.env.ATLAS_DOWN_MBPS ?? 8);
const latency = Number(process.env.ATLAS_LATENCY_MS ?? 80);
const timeout = Number(process.env.ATLAS_TIMEOUT_MS ?? 60000);
if (!Number.isInteger(runs) || runs < 1 || !Number.isFinite(mbps) || mbps <= 0 ||
    !Number.isFinite(latency) || latency < 0 || !Number.isFinite(timeout) || timeout <= 0) {
  throw new Error('Invalid runs, bandwidth, latency, or timeout');
}

const routes = {overview: '#story=overview', yala: '#place=yala'};
const metrics = ['htmlBytes', 'interactiveBytes', 'htmlEndMs', 'mapVisibleMs', 'mapInteractiveMs', 'satelliteReadyMs', 'satelliteVisibleMs', 'coreVisibleMs'];

function captureStartup() {
  // Older builds revealed the map and controls together after the initial draw.
  const fallback = {ready: null, satellite: null, visible: null, core: null, error: null};
  window.atlasStartupFallback = fallback;
  addEventListener('error', event => {
    if (event.error) fallback.error = event.error.message;
  });
  new MutationObserver(() => {
    const root = document.querySelector('#hengduan-atlas');
    const canvas = root?.querySelector('#ha-scene > canvas');
    if (!canvas) return;
    if (fallback.ready === null && !root.hasAttribute('data-atlas-loading') && canvas.dataset.mode) {
      fallback.ready = performance.now();
    }
    if (fallback.satellite === null && canvas.dataset.imagery === 'close-yala') {
      fallback.satellite = performance.now();
    }
    // A decoded local image can be selected while the simulated basemap
    // still covers it. Time the completed blend separately from selection.
    if (fallback.visible === null && fallback.ready !== null && canvas.dataset.imagery === 'close-yala' &&
        (!canvas.hasAttribute('data-model-blend') || canvas.dataset.modelBlend === '0.000')) {
      fallback.visible = performance.now();
    }
    if (fallback.core === null && fallback.visible !== null && canvas.dataset.core === 'core-yala') {
      fallback.core = performance.now();
    }
  }).observe(document, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ['data-atlas-loading', 'data-mode', 'data-imagery', 'data-core', 'data-model-blend'],
  });
}

async function measure(browser, hash) {
  const context = await browser.newContext({
    viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', {cacheDisabled: true});
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency, downloadThroughput: mbps * 1e6 / 8, uploadThroughput: mbps * 1e6 / 8,
    });
    await page.addInitScript(captureStartup);
    const response = await page.goto(new URL(hash, base).href, {waitUntil: 'commit', timeout});
    if (!response?.ok()) throw new Error('Navigation returned HTTP ' + response?.status());
    await page.waitForFunction(() => {
      const fallback = window.atlasStartupFallback;
      if (fallback.error) throw new Error(fallback.error);
      const marks = name => performance.getEntriesByName(name, 'mark').length > 0;
      return marks('atlas-map-interactive') ? marks('atlas-map-visible') : fallback.ready !== null;
    }, null, {timeout});
    if (hash === routes.yala) {
      await page.waitForFunction(() => window.atlasStartupFallback.core !== null, null, {timeout});
    }
    const measured = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const mark = name => performance.getEntriesByName(name, 'mark')[0]?.startTime;
      const fallback = window.atlasStartupFallback;
      const visible = mark('atlas-map-visible'), interactive = mark('atlas-map-interactive');
      const readyAt = interactive ?? fallback.ready;
      // Completed response bodies only; an in-flight upgrade is not charged to this milestone.
      const criticalResources = performance.getEntriesByType('resource').filter(entry => entry.responseEnd <= readyAt);
      return {
        htmlBytes: nav.encodedBodySize,
        interactiveBytes: nav.encodedBodySize + criticalResources.reduce((bytes, entry) => bytes + entry.encodedBodySize, 0),
        htmlEndMs: Math.round(nav.responseEnd),
        mapVisibleMs: Math.round(visible ?? fallback.ready),
        mapInteractiveMs: Math.round(readyAt),
        satelliteReadyMs: fallback.satellite === null ? null : Math.round(fallback.satellite),
        satelliteVisibleMs: fallback.visible === null ? null : Math.round(fallback.visible),
        coreVisibleMs: fallback.core === null ? null : Math.round(fallback.core),
        source: visible !== undefined && interactive !== undefined ? 'app marks' : 'initial canvas reveal',
      };
    });

    // The timestamp reflects when input is ready; now prove a real touch drag rotates the map.
    const map = page.locator('#ha-scene > canvas');
    const rect = await map.boundingBox();
    if (!rect) throw new Error('Map canvas not visible');
    const heading = page.locator('.compass i');
    const before = await heading.evaluate(node => node.style.transform);
    const sendTouch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints});
    const y = rect.y + rect.height * .57, x = rect.x + rect.width * .46;
    await sendTouch('touchStart', [{x, y}]);
    for (const delta of [12, 26, 41, 58]) await sendTouch('touchMove', [{x: x + delta, y}]);
    await sendTouch('touchEnd', []);
    await page.waitForFunction(previous => document.querySelector('.compass i').style.transform !== previous,
      before, {timeout: 8000});
    return measured;
  } finally {
    await context.close();
  }
}

function median(values) {
  const sorted = values.filter(value => value !== null).sort((a, b) => a - b);
  if (!sorted.length) return null;
  return Math.round((sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2);
}

async function main() {
  const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  try {
    console.log(JSON.stringify({url: base.href, runs, mbps, latency, viewport: '390x844', deviceScaleFactor: 2}));
    for (const [route, hash] of Object.entries(routes)) {
      const samples = [];
      for (let run = 0; run < runs; run++) {
        const sample = await measure(browser, hash);
        samples.push(sample);
        console.log(JSON.stringify({route, run: run + 1, ...sample}));
      }
      console.log(JSON.stringify({
        route,
        median: Object.fromEntries(metrics.map(metric => [metric, median(samples.map(sample => sample[metric]))])),
      }));
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
