const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/web/');
const timeout = 20000;

async function checkLargeMobileText(browser) {
  for (const viewport of [{width: 320, height: 700}, {width: 390, height: 844}, {width: 844, height: 390}]) {
    const page = await browser.newPage({viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce'});
    try {
      await page.goto(new URL('#story=overview', base).href);
      // Simulate enlarged default text without zooming or enlarging the viewport.
      await page.addStyleTag({content: 'html { font-size: 200% !important; }'});
      await page.waitForFunction(() => document.querySelector('#ha-scene > canvas').dataset.mode === 'webgl');
      const readLayoutIssues = () => page.evaluate(() => {
        const selectors = '.head .mast,.head .modes button,.rail button,.mobile-map-switch button,.mobile-camera-tools .compass,.mobile-camera-tools .map-help summary,.mobile-camera-tools .place-locator,.map-brand small,.map-fullscreen-toggle';
        const controls = [...document.querySelectorAll(selectors)].filter(node => node.getClientRects().length);
        const rects = controls.map(node => ({node, name: node.textContent.trim(), box: node.getBoundingClientRect()}));
        const issues = [];
        const compass = document.querySelector('.mobile-camera-tools .compass');
        const fullscreen = document.querySelector('.mobile-camera-tools .map-fullscreen-toggle');
        if (!compass || !fullscreen || compass.nextElementSibling !== fullscreen.parentElement) {
          issues.push('Fullscreen is not next to north');
        } else {
          const left = compass.getBoundingClientRect(), right = fullscreen.getBoundingClientRect();
          const gap = right.left - left.right;
          if (gap < 0 || gap > 8 || Math.abs(left.top - right.top) > 2) issues.push('Camera buttons are not aligned');
        }
        for (const [i, {node, name, box}] of rects.entries()) {
          if (box.left < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1 ||
              node.scrollWidth > node.clientWidth + 1) issues.push(name + ' is clipped');
          for (const {name: other, box: b} of rects.slice(i + 1)) {
            if (Math.min(box.right, b.right) - Math.max(box.left, b.left) > 1 &&
                Math.min(box.bottom, b.bottom) - Math.max(box.top, b.top) > 1) {
              issues.push(name + ' overlaps ' + other);
            }
          }
        }
        return issues;
      });
      assert.deepEqual(await readLayoutIssues(), [], 'Mobile controls at ' + viewport.width + ' × ' + viewport.height);
      const fs = page.locator('.map-fullscreen-toggle');
      const route = await page.evaluate(() => location.hash);
      assert.equal(await fs.textContent(), '全屏地图');
      await fs.click();
      await page.waitForFunction(() => document.fullscreenElement?.id === 'hengduan-atlas');
      assert.equal(await fs.textContent(), '退出全屏');
      assert.deepEqual(await readLayoutIssues(), [], 'Fullscreen controls at ' + viewport.width + ' × ' + viewport.height);
      const hit = await fs.evaluate(node => {
        const r = node.getBoundingClientRect();
        return r.width >= 44 && r.height >= 44 && node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      });
      assert.ok(hit, 'Exit fullscreen must remain tappable');
      const help = page.locator('.mobile-camera-tools .map-help summary');
      await help.click();
      assert.equal(await page.locator('.mobile-camera-tools .map-help').evaluate(node => node.open), true);
      await fs.click();
      await page.waitForFunction(() => !document.fullscreenElement);
      assert.equal(await fs.textContent(), '全屏地图');
      assert.equal(await page.evaluate(() => location.hash), route);
      await fs.click();
      await page.waitForFunction(() => !!document.fullscreenElement);
      await page.evaluate(() => document.exitFullscreen());
      await page.waitForFunction(() => !document.fullscreenElement && document.querySelector('.map-fullscreen-toggle').textContent === '全屏地图');
      await fs.click();
      await page.waitForFunction(() => !!document.fullscreenElement);
      await page.locator('[data-mobile-view=reading]').click();
      await page.locator('.map-fullscreen-rescue .map-fullscreen-toggle').waitFor({state: 'visible', timeout});
      assert.equal(await page.evaluate(() => document.fullscreenElement?.id), 'hengduan-atlas');
      if (viewport.width === 390) {
        await page.evaluate(() => Object.defineProperty(document, 'exitFullscreen', {
          configurable: true, value: () => Promise.reject(new Error('Test: browser denied exit'))
        }));
        await fs.click();
        await page.getByText('浏览器未能切换全屏，请重试。').waitFor({state: 'visible', timeout});
        assert.equal(await page.evaluate(() => document.fullscreenElement?.id), 'hengduan-atlas');
        await page.evaluate(() => { delete document.exitFullscreen; });
      }
      await fs.click();
      await page.waitForFunction(() => !document.fullscreenElement);
      assert.equal(await page.locator('.map-fullscreen-rescue .map-fullscreen-toggle').count(), 0);
      await page.locator('[data-mobile-view=map]').click();
      if (await page.locator('.mobile-camera-tools .map-help').evaluate(node => node.open)) await help.click();
      await page.locator('.mobile-camera-tools .map-help summary').click();
      assert.equal(await page.locator('.mobile-camera-tools .map-help').evaluate(node => node.open), true);
      await page.locator('.mobile-camera-tools .map-help summary').click();
      await page.locator('[data-mobile-view=reading]').click();
      await page.locator('#ha-reading-panel').waitFor({state: 'visible', timeout});
      await page.locator('[data-mobile-view=map]').click();
      await page.locator('#ha-scene > canvas').waitFor({state: 'visible', timeout});
      if (viewport.width === 320) {
        await page.goto(new URL('#place=yala',base).href);
        await page.waitForFunction(() => document.querySelector('#ha-scene > canvas').dataset.imagery === 'close-yala');
        assert.deepEqual(await readLayoutIssues(), [], 'Large-text closeup map with locator');
        await fs.click();
        await page.waitForFunction(() => !!document.fullscreenElement);
        assert.deepEqual(await readLayoutIssues(), [], 'Large-text fullscreen closeup with locator');
        await fs.click();
        await page.waitForFunction(() => !document.fullscreenElement);
      }
      console.log('Verified large-text mobile navigation and fullscreen at ' + viewport.width + ' × ' + viewport.height + '.');
    } finally {
      await page.close();
    }
  }
}

async function checkFullscreenNavigation(page, mobile) {
  const fs = page.getByRole('button', {name: '退出全屏', exact: true});
  const rescue = page.locator('.map-fullscreen-rescue button');
  const canvas = page.locator('#ha-scene > canvas');
  const assertActive = async (step, parked = false) => {
    assert.equal(await page.evaluate(() => document.fullscreenElement?.id), 'hengduan-atlas', step);
    await fs.waitFor({state: 'visible', timeout});
    assert.equal(await rescue.count(), Number(parked), step + ': exit position');
  };
  await page.getByRole('button', {name: '全屏地图', exact: true}).click();
  await page.waitForFunction(() => document.fullscreenElement?.id === 'hengduan-atlas');
  for (const story of ['relief', 'rivers', 'overview']) {
    await page.locator('[data-story=' + story + ']').click();
    assert.equal(new URL(page.url()).hash, '#story=' + story);
    await assertActive(story);
  }
  if (mobile) {
    await page.locator('[data-mobile-view=reading]').click();
    await assertActive('Chapter reading', true);
    await page.locator('#ha-reading-credit').click();
    await page.locator('#ha-attribution[open]').waitFor();
    await page.getByRole('button', {name: '关闭地图署名'}).click();
    await assertActive('Closing attribution', true);
    await page.locator('[data-mobile-view=map]').click();
    await assertActive('Back to the map');
  }
  await page.locator('.modes [data-mode=places]').click();
  await assertActive('Landmark directory', mobile);
  await page.locator('#ha-place-query').fill('雅拉雪山');
  await page.locator('.stop-list').getByText('雅拉雪山', {exact: true}).first().click();
  await assertActive('Landmark selected');
  await page.waitForFunction(() => document.querySelector('#ha-scene > canvas').dataset.imagery === 'close-yala');
  await page.locator('.place-locator').click();
  await assertActive('Regional view');
  await page.locator(mobile ? '.mobile-place-rail [data-mode=columns]' : '.modes [data-mode=columns]').click();
  await assertActive('Column directory', true);
  await page.locator('#ha-column-articles .column-entry').first().click();
  await assertActive('Column article', true);
  await page.locator('#ha-column-outline a').first().click();
  await page.waitForFunction(() => location.hash.includes('section=1') &&
    document.querySelector('#hengduan-atlas').scrollTop > 0);
  await assertActive('Article table of contents', true);
  await page.goBack();
  await page.waitForFunction(() => !location.hash.includes('section='));
  await assertActive('Same-document history', true);
  await page.locator('.modes [data-mode=story]').click();
  await canvas.waitFor({state: 'visible', timeout});
  await assertActive('Return to overview');
  await page.locator(mobile ? '.rail [data-mode=columns]' : '.modes [data-mode=columns]').click();
  await assertActive('Open columns again', true);
  await page.locator('#ha-column-articles .column-entry').first().click();
  await page.locator('#ha-column-outline a').first().click();
  const sectionUrl = page.url();
  await fs.click();
  await page.waitForFunction(() => !document.fullscreenElement && window.scrollY > 0);
  assert.equal(page.url(), sectionUrl, 'Exit should keep the current section');
}

async function checkStartup(browser) {
  for (const viewport of [{width: 320, height: 700}, {width: 1378, height: 950}]) {
    const mobile = viewport.width < 760;
    const page = await browser.newPage({viewport, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce'});
    try {
      // Hold the deferred runtime while the real HTML, preview, and direct-link preload run.
      let releaseRuntime;
      const runtimeGate = new Promise(resolve => { releaseRuntime = resolve; });
      const requests = [];
      page.on('request', request => requests.push(new URL(request.url()).pathname));
      await page.route(/\/tiles\/atlas-[0-9a-f]{12}\.js$/, async route => {
        await runtimeGate;
        await route.continue();
      });
      const yalaRequests = () => requests.filter(path => path.includes('/tiles/close-yala-')).length;
      let before;
      try {
        await page.goto(new URL(mobile ? '#place=yala' : '#story=overview', base).href, {waitUntil: 'commit'});
        if (mobile) await page.addStyleTag({content: 'html { font-size: 200% !important; }'});
        await page.locator('.atlas-startup-image').waitFor();
        await page.waitForFunction(() => performance.getEntriesByName('atlas-map-visible', 'mark').length);
        if (mobile) {
          await page.waitForFunction(() => performance.getEntriesByType('resource').some(
            entry => new URL(entry.name).pathname.includes('/tiles/close-yala-')));
          assert.equal(yalaRequests(), 1, 'Landmark request should start before the deferred runtime');
        }
        assert.deepEqual(await page.evaluate(() => {
          const root = document.querySelector('#hengduan-atlas'), atlas = root.querySelector('.atlas');
          return [root.dataset.view, atlas.inert, getComputedStyle(atlas).opacity,
            root.querySelector('.modes').inert, document.documentElement.scrollWidth === innerWidth];
        }), ['story', true, '0', true, true]);
        before = await page.locator('#hengduan-atlas').boundingBox();
      } finally {
        releaseRuntime();
      }
      await page.waitForFunction(() => !document.querySelector('#hengduan-atlas').hasAttribute('data-atlas-loading'));
      assert.equal(await page.locator('.atlas').evaluate(node => node.inert), false);
      assert.equal(await page.locator('.atlas-startup').isVisible(), false);
      const after = await page.locator('#hengduan-atlas').boundingBox();
      assert.ok(Math.abs(before.height - after.height) <= 1, 'Startup should reserve the atlas height');
      if (mobile) {
        await page.locator('.mobile-camera-tools .map-fullscreen-toggle').waitFor();
        await page.waitForFunction(() => document.querySelector('#ha-scene > canvas').dataset.imagery === 'close-yala');
        assert.equal(yalaRequests(), 1, 'Direct landmark requests must be reused, not repeated');
      } else {
        assert.ok(!requests.some(path => /\/tiles\/(close-|core-|range-)/.test(path)), 'Overview must not download other areas');
        const detail = page.waitForResponse(response => /\/tiles\/range-shaluli-/.test(new URL(response.url()).pathname) && response.ok(), {timeout});
        await page.goto(new URL('#story=overview&range=shaluli', base).href);
        await detail;
        await page.waitForFunction(() => document.querySelector('#ha-scene > canvas').dataset.terrain === 'range-shaluli');
      }
      console.log('Verified delayed startup at ' + viewport.width + ' × ' + viewport.height + '.');
    } finally {
      await page.close();
    }
  }
}

async function checkDesktopGestures(page) {
  const scene = page.locator('#ha-scene > canvas');
  const heading = page.locator('.compass i');
  const previousHeading = await heading.evaluate(node => node.style.transform);
  const rect = await scene.boundingBox();
  const x = rect.x + rect.width * .5, y = rect.y + rect.height * .47;
  async function drag(button) {
    await page.mouse.move(x, y);
    await page.mouse.down({button});
    await page.mouse.move(x + 44, y + 14, {steps: 5});
    await page.mouse.up({button});
  }
  await page.evaluate(() => {
    const capture = [], bubbled = [];
    window.atlasGestureProbe = {capture, bubbled};
    const record = list => event => {
      if (event.button === 2 || (event.type === 'mousemove' && event.buttons & 2)) list.push(event.type);
    };
    for (const type of ['pointerdown', 'mousedown', 'mousemove', 'mouseup', 'contextmenu', 'auxclick']) {
      document.addEventListener(type, record(capture), true);
      document.addEventListener(type, record(bubbled));
    }
  });
  const before = await page.evaluate(() => history.state.atlas.camera);
  await drag('right');
  await page.waitForFunction(({u, v}) => {
    const next = history.state?.atlas?.camera;
    return next && Math.hypot(next.u - u, next.v - v) > .00005;
  }, before, {timeout});
  assert.equal(await heading.evaluate(node => node.style.transform), previousHeading, 'Right drag should still pan without rotating');
  assert.equal(await scene.evaluate(node => node.dispatchEvent(
    new MouseEvent('contextmenu', {bubbles: true, cancelable: true, button: 2}))),
    false, 'Original map context menu suppression should remain');
  const {capture, bubbled} = await page.evaluate(() => window.atlasGestureProbe);
  assert.ok(capture.includes('pointerdown') && capture.includes('mousedown'), 'Early ancestor listeners can still observe right drag');
  assert.deepEqual(bubbled, [], 'Right mouse gesture should not bubble out of the map');
  await page.locator('.head').evaluate(node => node.dispatchEvent(
    new MouseEvent('mousedown', {button: 2, bubbles: true})));
  assert.deepEqual(await page.evaluate(() => window.atlasGestureProbe.bubbled), ['mousedown'],
    'Right mouse gestures outside the canvas must keep bubbling normally');
  await drag('left');
  await page.waitForFunction(previous => document.querySelector('.compass i').style.transform !== previous, previousHeading);
}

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
      if (!mobile) {
        assert.ok(await page.locator('#ha-scene .camera-actions > .compass + .map-fullscreen').count());
        await checkDesktopGestures(page);
      }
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
      if (mobile) {
        const fullscreen = page.locator('.map-fullscreen-toggle');
        const compassArrow = page.locator('.compass i');
        const heading = () => compassArrow.evaluate(node => node.style.transform);
        const previousHeading = await heading();
        const mapBox = await canvas.boundingBox();
        const x = mapBox.x + mapBox.width * .50, y = mapBox.y + mapBox.height * .45;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 36, y + 8, {steps: 4});
        await page.mouse.up();
        await page.waitForFunction(previous => document.querySelector('.compass i').style.transform !== previous, previousHeading);
        const rotatedHeading = await heading();
        await fullscreen.click();
        await page.waitForFunction(() => document.fullscreenElement?.id === 'hengduan-atlas');
        assert.equal(await canvas.getAttribute('data-imagery'), 'close-yala');
        await fullscreen.click();
        await page.waitForFunction(() => !document.fullscreenElement);
        assert.equal(await canvas.getAttribute('data-imagery'), 'close-yala');
        assert.equal(await page.evaluate(() => location.hash), '#place=yala');
        assert.equal(await heading(), rotatedHeading);
        await page.evaluate(() => Object.defineProperty(document, 'fullscreenEnabled', {configurable: true, value: false}));
        await fullscreen.click();
        await page.getByText('当前浏览器不支持网页全屏。').waitFor({state: 'visible', timeout});
        assert.equal(await page.evaluate(() => document.fullscreenElement), null);
      }
      await page.locator('.place-locator').click();
      await page.waitForFunction(() => {
        const scene = document.querySelector('#ha-scene');
        return scene.dataset.placeScope === 'region' && scene.dataset.model === 'true';
      }, {}, {timeout});
      if (mobile) await page.evaluate(() => { delete document.fullscreenEnabled; });
      await page.locator('.modes [data-mode=story]').click();
      await checkFullscreenNavigation(page, mobile);
      assert.deepEqual(errors, []);
      console.log(`Verified atlas navigation, fullscreen and satellite imagery at ${viewport.width} × ${viewport.height}.`);
      await page.close();
    }
    await checkLargeMobileText(browser);
    await checkStartup(browser);
  } finally {
    await browser.close();
  }
}

smoke().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
