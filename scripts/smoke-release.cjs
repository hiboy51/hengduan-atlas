// Exercise a real overview and a direct HD link. The long gesture, camera
// and layout suites are selected separately when preparing the candidate.
const assert = require('node:assert/strict');
const {launchAtlasBrowser} = require('./atlas-browser.cjs');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8890/');
const views = [
  {width:1378, height:900, hash:'#story=overview', label:'overview'},
  {width:390, height:844, hash:'#group=jiuzhai&member=jiuzhai-five-color&detail=1', label:'Jiuzhai HD'},
];

async function check(browser, {width,height,hash,label}) {
  const mobile = width < 760;
  const page = await browser.newPage({viewport:{width,height}, isMobile:mobile, hasTouch:mobile, reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    const started = Date.now();
    await page.goto(new URL(hash, base).href, {waitUntil:'commit', timeout:15000});
    await page.waitForFunction(({hash,mobile}) => {
      const scene = document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene');
      const canvas = scene?.querySelector(':scope > canvas');
      if (!canvas?.clientWidth || !canvas.clientHeight || canvas.dataset.mode !== 'webgl' ||
          location.hash !== hash || history.state?.atlas?.route !== hash) return false;
      if (mobile) return scene.dataset.groupMember === 'jiuzhai-five-color' &&
        canvas.dataset.imagery === 'close-jiuzhai' && canvas.dataset.core === 'core-jiuzhai-five-color';
      return scene.dataset.model === 'true' && canvas.dataset.modelBlend === '1.000' &&
        !!scene.querySelector('.range-marker[data-mountain=shaluli]')?.getClientRects().length;
    }, {hash,mobile}, {timeout:45000, polling:100});
    const icons = await page.locator('head link[rel="icon"]').evaluateAll(links =>
      Promise.all(links.map(async link => {
        const image = new Image();
        image.src = link.href;
        await image.decode();
        return [link.type, image.naturalWidth, image.naturalHeight];
      })));
    assert.deepEqual(icons[0], ['image/png', 32, 32]);
    assert.equal(icons[1][0], 'image/svg+xml');
    assert.deepEqual(errors, []);
    console.log(width, label, 'WebGL ready in', Date.now()-started, 'ms');
  } finally {
    await page.close();
  }
}

(async()=>{
  const browser = await launchAtlasBrowser();
  try {
    for (const view of views) await check(browser, view);
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1});
