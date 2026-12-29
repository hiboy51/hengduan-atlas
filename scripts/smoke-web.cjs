const assert = require('node:assert/strict');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {webURL}=require('./atlas-web.cjs');
const {checkMapClick,checkReadingClick,checkViewport} = require('./check-interaction.cjs');

const base = new URL(webURL(process.argv[2] ?? 'http://127.0.0.1:8765/web/'));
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
        const selectors = '.head .mast,.head .modes button,.rail button,.mobile-map-switch button,.camera-actions .compass,.camera-actions .map-help summary,.mobile-camera-tools [data-locator-scale],.mobile-camera-tools [data-place-group],.mobile-camera-tools [data-locator-map],.map-brand small,.map-fullscreen-toggle';
        const controls = [...document.querySelectorAll(selectors)].filter(node => node.getClientRects().length);
        const rects = controls.map(node => ({node, name: node.textContent.trim(), box: node.getBoundingClientRect()}));
        const issues = [];
        const compass = document.querySelector('.camera-actions .compass');
        const fullscreen = document.querySelector('.camera-actions .map-fullscreen-toggle');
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
      assert.equal(await page.locator('.mobile-map-switch button svg:visible').count(),2);
      const readDock=()=>page.evaluate(()=>{
        const style=selector=>getComputedStyle(document.querySelector(selector));
        const surface=selector=>[style(selector).backgroundColor,style(selector).backgroundImage];
        return {
          tools:surface('.mobile-map-tools'), tabs:surface('.mobile-map-switch'),
          header:surface('.head'), chapters:surface('.rail'), intro:surface('.map-intro'),
          chapter:style('.rail button[aria-pressed=true]').color,
          active:style('.mobile-map-switch button[aria-pressed=true]').color,
          activeBackground:surface('.mobile-map-switch button[aria-pressed=true]')[0]
        };
      });
      for(const colorScheme of ['dark','light']){
        await page.emulateMedia({colorScheme});
        await page.waitForSelector('#hengduan-atlas[data-theme='+colorScheme+']');
        const dock=await readDock();
        for(const part of ['intro','tools','tabs']){
          assert.deepEqual(dock[part],dock.chapters,'Continuous atlas paper from chapters to '+part);
        }
        if(colorScheme==='light'){
          assert.deepEqual(dock.chapters,dock.header,'Day masthead shares the paper background');
          assert.equal(dock.activeBackground,dock.chapter,'Day selection uses the chapter accent as a fill');
          assert.equal(dock.active,dock.tabs[0],'Day selection reverses the text to paper');
        }else{
          assert.notEqual(dock.header[0],dock.chapters[0],'Night masthead is distinct from the reading surface');
          assert.equal(dock.active,dock.chapter,'Night selection uses the chapter accent as its text');
        }
        assert.notEqual(dock.active,dock.activeBackground,'Selected label remains visible');
      }
      assert.equal(await page.locator('.mobile-camera-tools .dock-caption:visible, .mobile-camera-tools .map-fullscreen-label:visible').count(),3);
      const compactControls=await page.locator('.mobile-camera-tools button:visible,.mobile-camera-tools summary:visible,.mobile-map-switch button:visible').evaluateAll(nodes=>
        nodes.filter(n=>n.offsetWidth<44||n.offsetHeight<44||parseFloat(getComputedStyle(n).borderTopWidth)>0).map(n=>n.outerHTML.slice(0,80)));
      assert.deepEqual(compactControls,[],'Toolbar controls retain borderless 44px hit areas');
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
      await checkReadingClick(page);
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
      const hint=await page.locator('.mobile-camera-tools .map-help p').boundingBox();
      assert.ok(hint&&hint.x>=0&&hint.y>=0&&hint.x+hint.width<=viewport.width+1,'Help stays inside the viewport');
      await page.locator('.mobile-camera-tools .map-help summary').click();
      await checkReadingClick(page);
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

async function waitForOverviewFrame(page, fullscreen) {
  await page.waitForFunction(fullscreen => {
    const scene = document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene');
    const canvas = scene?.querySelector(':scope > canvas');
    const target = history.state?.atlas;
    return canvas && location.hash === '#story=overview' && target?.route === location.hash &&
      Boolean(document.fullscreenElement) === fullscreen && scene.dataset.model === 'true' &&
      canvas.dataset.modelBlend === '1.000' && canvas.width === canvas.clientWidth &&
      canvas.height === canvas.clientHeight && canvas.dataset.cameraZoom === target.camera.zoom.toFixed(3) &&
      canvas.dataset.cameraPitch === target.camera.angle.toFixed(3);
  }, fullscreen, {timeout, polling: 100});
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
  let stage = 'overview frame';
  try {
    await waitForOverviewFrame(page, false);
    stage = 'enter fullscreen';
    await checkMapClick(page.getByRole('button', {name: '全屏地图', exact: true}), stage,
      budget => page.waitForFunction(() => document.fullscreenElement?.id === 'hengduan-atlas',
        null, {polling: 100, timeout: budget}));
    stage = 'fullscreen overview frame';
    await waitForOverviewFrame(page, true);
    for (const story of ['relief', 'rivers', 'overview']) {
      stage = story;
      await checkMapClick(page.locator('[data-story=' + story + ']'), story, async () => {
        assert.equal(new URL(page.url()).hash, '#story=' + story);
        await assertActive(story);
      });
    }
  } catch (error) {
    const state = await page.evaluate(stage => {
      const button = document.querySelector(['relief', 'rivers', 'overview'].includes(stage)
        ? '[data-story=' + stage + ']' : '.map-fullscreen-toggle');
      const rect = button?.getBoundingClientRect();
      const hit = rect && document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      return {route: location.hash, fullscreen: document.fullscreenElement?.id,
        button: button?.getAttribute('aria-label') || button?.textContent, inert: !!button?.closest('[inert]'),
        rect: rect?.toJSON(), hit: hit?.outerHTML.slice(0, 160),
        layers: {...document.querySelector('#ha-scene > canvas')?.dataset}};
    }, stage).catch(() => null);
    console.error('Fullscreen navigation failed', JSON.stringify({stage, state}));
    throw error;
  }
  if (mobile) {
    await checkReadingClick(page);
    await assertActive('Chapter reading', true);
    await page.locator('#ha-reading-credit').click();
    await page.locator('#ha-attribution[open]').waitFor();
    await page.getByRole('button', {name: '关闭地图署名'}).click();
    await assertActive('Closing attribution', true);
    await page.locator('[data-mobile-view=map]').click();
    await assertActive('Back to the map');
  }
  await page.locator('.modes [data-mode=places]').click();
  assert.equal(await page.evaluate(()=>document.fullscreenElement?.id),'hengduan-atlas');
  await page.locator('#atlas-explore input').fill('雅拉雪山');
  await page.locator('[data-destination=yala]').filter({hasText:'山峰'}).click();
  await assertActive('Landmark selected');
  await page.waitForFunction(() => document.querySelector('#ha-scene > canvas').dataset.imagery === 'close-yala');
  await page.locator('.place-locator').click();
  await assertActive('Regional view');
  // Yala now opens its observation article directly. Use the visible
  // directory button to exercise the full list and section history too.
  const openTopic = page.locator(mobile ? '.mobile-place-rail [data-mode=columns]' : '.modes [data-mode=columns]');
  await checkMapClick(openTopic, 'Yala observation article', async () => {
    await assertActive('Yala observation article', true);
    assert.equal(new URL(page.url()).hash, '#topic=ranges&article=mountain-stations');
  });
  const directory = page.locator('.journal-tools').getByRole('button', {name: '专题目录', exact: true});
  await checkMapClick(directory, 'Column directory', async () => {
    await assertActive('Column directory', true);
    assert.equal(new URL(page.url()).hash, '#topic=ranges');
  });
  const firstEntry = page.locator('#ha-column-articles .column-entry').first();
  const article = await firstEntry.getAttribute('href');
  assert.match(article, /^#topic=ranges&article=[a-z0-9-]+$/);
  const openFirstSection = async () => {
    await checkMapClick(firstEntry, 'Column article', async () => {
      await assertActive('Column article', true);
      assert.equal(new URL(page.url()).hash, article);
    });
    await checkMapClick(page.locator('#ha-column-outline a').first(), 'Article table of contents', async budget => {
      await page.waitForFunction(hash => location.hash === hash && document.querySelector('#ha-column-view').scrollTop > 0,
        article + '&section=1', {timeout: budget});
      await assertActive('Article table of contents', true);
    });
  };
  await openFirstSection();
  await page.goBack();
  await page.waitForFunction(hash => location.hash === hash, article, {timeout});
  await assertActive('Same-document history', true);
  await checkMapClick(page.locator('.journal-tools button').first(), 'Return to column directory', async budget => {
    await firstEntry.waitFor({timeout: budget});
    assert.equal(new URL(page.url()).hash, '#topic=ranges');
    await assertActive('Return to column directory', true);
  });
  await canvas.waitFor({state: 'visible', timeout});
  await openFirstSection();
  const sectionUrl = page.url();
  await fs.click();
  await page.waitForFunction(() => !document.fullscreenElement && document.querySelector('#ha-column-view').scrollTop > 0);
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
        await page.locator('#ha-scene .camera-actions .map-fullscreen-toggle').waitFor();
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

async function checkViewpointScenes(browser) {
  for (const viewport of [{width: 1378, height: 950}, {width: 320, height: 700}]) {
    await checkViewport(browser, viewport.width, () => visit(viewport));
  }
  async function visit(viewport) {
    const mobile = viewport.width < 760;
    const page = await browser.newPage({viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce'});
    try {
      for (const [id, name] of [['yunrao-yala', '云绕雅拉'], ['balang-shengdu', '八郎生都']]) {
        await page.goto(new URL('#place=' + id, base).href);
        if (mobile) await page.addStyleTag({content: 'html { font-size: 150% !important; }'});
        const together = page.getByRole('button', {name:'观景视角', exact:true});
        const detail = page.getByRole('button', {name:'查看观景点', exact:true});
        const graphic = page.locator('.viewpoint-graphic');
        // Both stations and the intervening peak reuse close-yala. Wait for
        // the station's own scenic frame after the same-document navigation.
        await page.waitForFunction(({id,name}) => {
          const scene = document.querySelector('#ha-scene');
          return location.hash === '#place=' + id && history.state?.atlas?.route === location.hash &&
            scene?.dataset.scenic === 'true' && scene.querySelector(':scope > canvas')?.dataset.imagery === 'close-yala' &&
            scene.querySelector('.viewpoint-graphic [data-kind="站位"] b')?.textContent.includes(name);
        }, {id,name}, {timeout});
        assert.equal(await together.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('#ha-scene').getAttribute('data-scenic'),'true');
        assert.ok(await page.evaluate(()=>history.state.atlas.camera.angle<=30),'The initial view should not look down from above');

        for (const [role, label] of [['站位', name], ['主峰', '雅拉雪山']]) {
          const marker = graphic.locator('[data-kind=' + role + ']');
          await marker.locator('b').waitFor({state:'visible', timeout});
          assert.match(await marker.textContent(), new RegExp(label));
          const outside = await marker.locator('b').evaluate(node=>{
            const rect=node.getBoundingClientRect(), map=node.closest('.scene').getBoundingClientRect();
            return rect.left < map.left || rect.top < map.top || rect.right > map.right || rect.bottom > map.bottom;
          });
          assert.equal(outside, false, 'Both endpoint labels must fit the viewport: '+id);
        }
        const overlap = await graphic.evaluate(node=>{
          const [a,b]=Array.from(node.querySelectorAll('b'),label=>label.getBoundingClientRect());
          return Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
        });
        assert.equal(overlap,false,'Labels should not overlap: '+id);
        await checkMapClick(detail, id + ' detail', async budget => {
          assert.equal(new URL(page.url()).hash, '#place=' + id + '&view=photo');
          await graphic.waitFor({state:'hidden', timeout:budget});
        }, timeout);
        assert.equal(await detail.getAttribute('aria-pressed'), 'true');
        await page.waitForFunction(id=>document.querySelector('#ha-scene > canvas').dataset.core==='core-'+id,id,{timeout});
        await checkMapClick(together, id + ' viewpoint', budget => graphic.waitFor({state:'visible', timeout:budget}), timeout);
        assert.equal(new URL(page.url()).hash, '#place=' + id);
        if (mobile) await checkReadingClick(page);
        const caption=page.locator('.viewpoint-reading .sight-distance-reading');
        await caption.waitFor({state:'visible',timeout});
        assert.equal(await caption.textContent(),await graphic.locator('.sight-distance').textContent()+' · 地形示意');
        await checkMapClick(page.getByRole('link', {name:'在地图上看雅拉雪山',exact:true}), id + ' to Yala', () => {
          assert.equal(new URL(page.url()).hash,'#place=yala');
        }, timeout);
      }
    } finally {
      await page.close();
    }
  }
  console.log('Verified Yala viewpoints and scene transitions on mobile and desktop.');
}

async function checkObservationCoverage(browser) {
  const source = require('node:fs').readFileSync(require.resolve('../content/viewpoint-relations.js'), 'utf8');
  const relations = JSON.parse(source.slice(source.indexOf('=') + 1).trim().replace(/;$/, ''));
  // Independent expected subjects, viewing angles and any required detail tiles.
  const places = {
    'yunrao-yala':['雅拉雪山',26],
    'balang-shengdu':['雅拉雪山',26],
    'yaha-pass':['贡嘎主峰',27],
    'zimei-pass':['贡嘎主峰',27],
    'feilai':['卡瓦格博',26],
    'maobiliang':['幺妹峰',26],
    'nuorilang-lookout':['诺日朗瀑布',40,'core-nuorilang'],
    'bing':['怒江第一湾',55,'core-bing'],
    'yangtze-first-bend':['长江第一湾',53],
    'jinsha-bend-view':['金沙江大湾',49,'core-jinsha-bend'],
    'suopo-view':['莫洛村',47,'core-moluo'],
    'zhonglu-view':['基卡依村',50,'core-jikayi'],
    'yuzixi':['雅拉雪山',26],
    'ge-di-la-mu':['雅拉雪山',26],
    'minor-rock':['贡嘎主峰',26],
    'zheduo-lookout':['西侧坡面',30],
    'lijiang-black-dragon':['玉龙雪山',26],
    'juli-platform':['贡嘎主峰',27],
    'lige-lookout':['里格半岛',53,'core-lige-peninsula'],
    'jianziwan-bends-view':['天路十八弯',54,'core-jianziwan-pass'],
    'luyuan':['格姆女神山',29],
    'lugu-south-view':['泸沽湖',29],
    'diexi-lookout':['叠溪小海子',47,'core-diexi'],
    'shouling':['炉霍县城',47,'core-luhuo'],
    'kasa-view':['卡萨湖',42,'core-kasa-lake'],
    'qingrao':['青绕神山一带的岩脊',29]
  };
  assert.deepEqual(Object.keys(places).sort(), Object.keys(relations).sort(), 'Missing or obsolete observation fixtures');
  for(const viewport of [{width:320,height:700},{width:1378,height:950}]){
    await checkViewport(browser, viewport.width, () => visit(viewport), Object.keys(places).length * timeout);
  }
  async function visit(viewport) {
    const mobile=viewport.width<760;
    // These are independent document loads, each with its own query. Keep
    // the same browser cache but don't navigate on a retiring WebGL surface.
    const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
    try{
      for(const [place,[subject,angle,core]] of Object.entries(places)){
        const {label:station,area,stationArea}=relations[place];
        const hash='#place='+place;
        const page=await context.newPage();
        console.log('Checking observation',viewport.width,place,subject);
        await page.goto(new URL('?scenic='+place+hash,base).href,{waitUntil:'commit',timeout});
        await page.waitForFunction(({hash,station,area,stationArea})=>{
          const scene=document.querySelector('#ha-scene');
          const view=scene?.querySelector(':scope > canvas')?.dataset;
          const snapshot=history.state?.atlas;
          return location.hash===hash && snapshot?.route===hash && scene?.dataset.scenic==='true' &&
            scene.querySelector('.viewpoint-marker[data-kind="站位"] b')?.textContent==='观景点 · '+station &&
            view?.imagery?.startsWith('close-') && view.imagery===area && view.terrain===area &&
            (!stationArea || view.stationImagery===stationArea) &&
            view.cameraPitch===snapshot.camera.angle.toFixed(3) && view.cameraZoom===snapshot.camera.zoom.toFixed(3);
        },{hash,station,area,stationArea},{timeout});
        await page.locator('.viewpoint-marker[data-kind="站位"] b').waitFor({state:'visible',timeout});
        const label=page.locator('.viewpoint-marker[data-kind="主峰"] b');
        await label.waitFor({state:'visible',timeout});
        assert.ok((await label.textContent()).includes(subject),place+' did not frame its subject');
        const pose=await page.evaluate(()=>history.state.atlas.camera);
        assert.equal(pose.angle,angle,place+' opened at the wrong viewing angle');
        if(core) await page.locator('#ha-scene > canvas[data-core="'+core+'"]').waitFor({state:'attached',timeout});
        await page.close();
      }
      console.log('Verified '+Object.keys(places).length+' observation subjects at '+viewport.width+' px.');
    }finally{await context.close();}
  }
}

async function checkSatelliteDirectoryShortcuts(browser) {
  const fixtures=[
    ['#place=gongga','lake'],['#place=yunrao-yala','peak'],['#group=gongga','site'],
    ['#group=gongga&member=zhongshan','viewpoint'],['#group=gongga&member=zhongshan&detail=1','pass']
  ];
  for(const viewport of [{width:320,height:700},{width:1378,height:950}]){
    const mobile=viewport.width<760;
    const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
    try{
      const openReading=async()=>{if(mobile) await checkReadingClick(page,timeout);};
      const explore=page.locator('#atlas-explore');
      const trigger=page.locator('.head [data-mode=places]');
      for(const [hash,category] of fixtures){
        await page.goto(new URL('?browse-tags='+category+hash,base).href,{waitUntil:'commit',timeout});
        await page.locator('#hengduan-atlas:not([data-atlas-loading])').waitFor({timeout});
        await openReading();
        if(hash==='#place=gongga')await page.locator('.continue-trip .trip-article').waitFor({timeout});
        await trigger.click({timeout});
        await explore.locator('[data-kind='+category+']').click({timeout});
        await explore.locator('[data-destination]').first().waitFor({timeout});
        assert.equal(new URL(page.url()).hash,hash);
        await page.goBack({waitUntil:'commit',timeout});
        await explore.waitFor({state:'hidden',timeout});
        await page.waitForURL('**'+hash,{timeout});
      }
      await page.goto(new URL('?browse-tags=clear#view=places&q='+encodeURIComponent('中山峰'),base).href,{waitUntil:'commit',timeout});
      await page.locator('[data-directory-member=zhongshan]').click({timeout});
      await openReading();
      const exits=page.locator('#ha-reading-panel .exploration-exit');
      await exits.getByRole('button',{name:/继续查找「中山峰」/}).click({timeout});
      assert.equal(await explore.locator('input').inputValue(),'中山峰');
      await explore.locator('[data-destination=zhongshan]').waitFor({timeout});
      await explore.locator('[data-dismiss]').click({timeout});
      await explore.waitFor({state:'hidden',timeout});
      await exits.locator('[data-explore-exit=fresh]').click({timeout});
      assert.equal(await explore.locator('input').inputValue(),'');
      await explore.locator('[data-kind=ice]').click({timeout});
      await explore.locator('[data-destination=hailuo]').click({timeout});
      await page.waitForURL('**#place=hailuo',{timeout});
      await page.goto(new URL('#story=overview',base).href,{waitUntil:'commit',timeout});
      if(mobile) await openReading();
      assert.equal(await page.locator('.satellite-directory').isVisible(),false,'No satellite shortcuts on the regional overview');
      console.log('Verified category shortcuts, back, search resume and fresh exploration at '+viewport.width+' px.');
    }finally{await page.close();}
  }
}

async function checkFullGeographyGuide(browser) {
  for(const viewport of [{width:320,height:700},{width:1378,height:950}]){
    const mobile=viewport.width<760;
    const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
    try{
      await page.goto(new URL('?overview-guide=full#story=overview',base).href,{waitUntil:'commit',timeout});
      await page.locator('#hengduan-atlas:not([data-atlas-loading])').waitFor({timeout});
      if(mobile) await checkReadingClick(page,timeout);
      const guide=page.locator('#ha-river-guide .geography-guide');
      await guide.waitFor({timeout});
      assert.equal(await page.locator('#ha-river-guide .geography-guide').count(),1);
      assert.equal(await guide.locator('.range-index-link:visible').count(),7);
      assert.equal(await guide.locator('.range-river-toggle:visible').count(),6);
      assert.equal(await page.locator('#ha-river-guide details').count(),0);
      assert.ok(await guide.evaluate(node=>node.scrollWidth<=node.clientWidth+1),'Full guide must fit the viewport');
      await guide.getByRole('button',{name:'怒江',exact:true}).click({timeout});
      await page.waitForFunction(()=>new URLSearchParams(location.hash.slice(1)).get('river')==='146',null,{timeout});
      if(mobile) await checkReadingClick(page,timeout);
      await guide.locator('.range-index-link').last().click({timeout});
      await page.waitForFunction(()=>new URLSearchParams(location.hash.slice(1)).get('range')==='gaoligong',null,{timeout});
      console.log('Verified all 7 ranges and 6 rivers directly visible and usable at '+viewport.width+' px.');
    }finally{await page.close();}
  }
}

async function smoke() {
  assert.ok(process.argv.length<=4,'Expected one web URL and one navigation suite');
  const suite=process.argv[3]??'all';
  assert.ok(['all','mobile','desktop','reference','reference-startup','reference-views','reference-directory'].includes(suite));
  const browser = await launchAtlasBrowser();
  try {
    for (const viewport of [{width: 390, height: 844}, {width: 1378, height: 950}]) {
      const mobile = viewport.width < 760;
      if(suite!=='all'&&suite!==(mobile?'mobile':'desktop'))continue;
      await checkViewport(browser,viewport.width,()=>checkNavigation(viewport,mobile));
    }
    async function checkNavigation(viewport,mobile){
      const page = await browser.newPage({viewport, hasTouch: mobile, reducedMotion: 'reduce'});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL('#story=overview', base).href, {waitUntil: 'commit', timeout});
      const canvas = page.locator('#ha-scene > canvas');
      await page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-scene > canvas[data-mode=webgl]').waitFor({state: 'visible', timeout});
      if (!mobile) {
        assert.ok(await page.locator('#ha-scene .camera-actions > .compass + .map-fullscreen').count());
        await checkDesktopGestures(page);
      }
      // One bounded deadline covers route dispatch, HTTP and the rendered
      // tile. Report each milestone, including the stage that timed out.
      const start=Date.now(), milestones={width:viewport.width};
      const remaining=()=>Math.max(1,40000-(Date.now()-start));
      try {
        await Promise.all([
          page.waitForResponse(response =>
            new URL(response.url()).pathname.includes('/tiles/close-yala-') && response.ok(),
            {timeout:remaining()}).then(()=>{milestones.responseMs=Date.now()-start;}),
          page.goto(new URL('#place=yala',base).href,{waitUntil:'commit',timeout:remaining()})
            .then(()=>{milestones.routeMs=Date.now()-start;})
        ]);
        await page.waitForFunction(() => {
          const map = document.querySelector('#ha-scene > canvas');
          return map.dataset.mode === 'webgl' && map.dataset.imagery === 'close-yala' && map.clientHeight > 180;
        }, {}, {polling:100,timeout:remaining()});
        milestones.visibleMs=Date.now()-start;
      }finally{console.log('Yala closeup',JSON.stringify(milestones));}
      if (mobile) {
        await checkReadingClick(page);
        await page.locator('#ha-reading-panel').waitFor({state: 'visible', timeout});
        await page.locator('[data-mobile-view=map]').click();
        await canvas.waitFor({state: 'visible', timeout});
      }
      if (mobile) {
        const fullscreen = page.locator('.map-fullscreen-toggle');
        const compassArrow = page.locator('.compass i');
        const heading = () => compassArrow.evaluate(node => node.style.transform);
        // Reduced motion disables orbit inertia. Wait for the frame queued by
        // the last input or fullscreen resize before sampling the compass.
        const renderedHeading = async () => {
          await page.waitForFunction(() => new Promise(resolve => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)));
          }), null, {timeout});
          return heading();
        };
        const previousHeading = await heading();
        const mapBox = await canvas.boundingBox();
        const x = mapBox.x + mapBox.width * .50, y = mapBox.y + mapBox.height * .45;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 36, y + 8, {steps: 4});
        await page.mouse.up();
        await page.waitForFunction(previous => document.querySelector('.compass i').style.transform !== previous, previousHeading);
        const rotatedHeading = await renderedHeading();
        assert.notEqual(rotatedHeading, previousHeading, 'Drag must leave a new bearing');
        await fullscreen.click();
        await page.waitForFunction(() => document.fullscreenElement?.id === 'hengduan-atlas');
        assert.equal(await renderedHeading(), rotatedHeading, 'Fullscreen must preserve the bearing');
        assert.equal(await canvas.getAttribute('data-imagery'), 'close-yala');
        await fullscreen.click();
        await page.waitForFunction(() => !document.fullscreenElement);
        assert.equal(await canvas.getAttribute('data-imagery'), 'close-yala');
        assert.equal(await page.evaluate(() => location.hash), '#place=yala');
        assert.equal(await renderedHeading(), rotatedHeading);
        await page.evaluate(() => Object.defineProperty(document, 'fullscreenEnabled', {configurable: true, value: false}));
        await fullscreen.click();
        await page.getByText('当前浏览器不支持网页全屏。').waitFor({state: 'visible', timeout});
        assert.equal(await page.evaluate(() => document.fullscreenElement), null);
      }
      await page.locator('.place-locator').click();
      await page.waitForFunction(() => {
        const scene = document.querySelector('#ha-scene');
        return scene.dataset.placeScope === 'region' && scene.dataset.model === 'true';
      }, {}, {polling:100,timeout});
      if (mobile) await page.evaluate(() => { delete document.fullscreenEnabled; });
      await checkMapClick(page.locator('.modes [data-mode=story]'), 'regional to guide',
        budget => page.waitForURL(url=>url.hash==='#story=overview', {waitUntil:'commit', timeout:budget}));
      await checkFullscreenNavigation(page, mobile);
      assert.deepEqual(errors, []);
      console.log(`Verified atlas navigation, fullscreen and satellite imagery at ${viewport.width} × ${viewport.height}.`);
      await page.close();
    }
    const reference = suite === 'all' || suite === 'reference';
    if (reference || suite === 'reference-startup') {
      await checkLargeMobileText(browser);
      await checkStartup(browser);
    }
    if (reference || suite === 'reference-views') {
      await checkViewpointScenes(browser);
      await checkObservationCoverage(browser);
    }
    if (reference || suite === 'reference-directory') {
      await checkSatelliteDirectoryShortcuts(browser);
      await checkFullGeographyGuide(browser);
    }
  } finally {
    await browser.close();
  }
}

smoke().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
