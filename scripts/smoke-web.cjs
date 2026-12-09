const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/web/');
const timeout = 20000;

async function smoke() {
  const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  try {
    for (const viewport of [{width: 390, height: 844}, {width: 1378, height: 950}]) {
      const mobile = viewport.width < 760;
      const page = await browser.newPage({viewport, hasTouch: mobile, reducedMotion: 'reduce'});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL('#story=overview', base).href);
      const canvas = page.locator('#ha-scene > canvas');
      await canvas.waitFor({state: 'visible', timeout});
      const closeup = page.waitForResponse(response =>
        new URL(response.url()).pathname.includes('/tiles/close-yala-') && response.ok(), {timeout});
      await page.goto(new URL('#place=yala', base).href);
      await closeup;
      await page.waitForFunction(() => {
        const map = document.querySelector('#ha-scene > canvas');
        return map.dataset.mode === 'webgl' && map.dataset.imagery === 'close-yala' && map.clientHeight > 180;
      }, {}, {timeout});
      if (mobile) {
        await page.locator('[data-mobile-view=reading]').click();
        await page.locator('#ha-reading-panel').waitFor({state: 'visible', timeout});
        await page.locator('[data-mobile-view=map]').click();
        await canvas.waitFor({state: 'visible', timeout});
      }
      await page.locator('.place-locator').click();
      await page.waitForFunction(() => {
        const scene = document.querySelector('#ha-scene');
        return scene.dataset.placeScope === 'region' && scene.dataset.model === 'true';
      }, {}, {timeout});
      assert.deepEqual(errors, []);
      console.log(`Verified atlas navigation and satellite imagery at ${viewport.width} × ${viewport.height}.`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

smoke().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
