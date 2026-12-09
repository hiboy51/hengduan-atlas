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
      // Load the real HTML and CSS first, but hold back application initialization.
      await page.route(base.href, async route => {
        const response = await route.fetch();
        const body = await response.text();
        assert.ok(body.includes('<script>\n(() => {'));
        await route.fulfill({response, body: body.replace('<script>\n(() => {', '<script id="deferred-atlas" type="text/plain">\n(() => {')});
      });
      await page.goto(new URL(mobile ? '#place=yala' : '#story=overview', base).href);
      if (mobile) await page.addStyleTag({content: 'html { font-size: 200% !important; }'});
      await page.getByRole('status').filter({hasText: '正在准备地图'}).waitFor();
      assert.deepEqual(await page.evaluate(() => {
        const root = document.querySelector('#hengduan-atlas'), atlas = root.querySelector('.atlas');
        return [root.dataset.view, atlas.inert, getComputedStyle(atlas).opacity,
          root.querySelector('.modes').inert, document.documentElement.scrollWidth === innerWidth];
      }), ['story', true, '0', true, true]);
      const before = await page.locator('#hengduan-atlas').boundingBox();
      await page.evaluate(() => {
        const script = document.createElement('script');
        script.textContent = document.querySelector('#deferred-atlas').textContent;
        document.body.append(script);
      });
      await page.waitForFunction(() => !document.querySelector('#hengduan-atlas').hasAttribute('data-atlas-loading'));
      assert.equal(await page.locator('.atlas').evaluate(node => node.inert), false);
      assert.equal(await page.locator('.atlas-startup').isVisible(), false);
      const after = await page.locator('#hengduan-atlas').boundingBox();
      assert.ok(Math.abs(before.height - after.height) <= 1, 'Startup should reserve the atlas height');
      if (mobile) {
        await page.locator('.mobile-camera-tools .map-fullscreen-toggle').waitFor();
        await page.waitForFunction(() => document.querySelector('#ha-scene > canvas').dataset.imagery === 'close-yala');
      }
      console.log('Verified delayed startup at ' + viewport.width + ' × ' + viewport.height + '.');
    } finally {
      await page.close();
    }
  }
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
      if (!mobile) assert.ok(await page.locator('#ha-scene .camera-actions > .compass + .map-fullscreen').count());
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
