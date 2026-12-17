// Camera and basemap regression against a local web build or a published URL.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/web/');
const timeout = 20000;

async function inspectFrames(page) {
  await page.evaluate(() => {
    window.mapTransitionTrace?.observer.disconnect();
    const scene = document.querySelector('#ha-scene');
    const canvas = scene.querySelector('canvas');
    const readout = scene.querySelector('#ha-reading');
    const compass = document.querySelector('.compass i');
    const frames = [];
    const sample = () => {
      const data = {
        blend: Number(canvas.dataset.modelBlend), model: scene.dataset.model === 'true',
        readout: readout.textContent,
        heading: compass.style.transform, zoom: canvas.dataset.cameraZoom,
        pitch: canvas.dataset.cameraPitch, url: location.hash,
      };
      const previous = frames.at(-1);
      if (!previous || Object.keys(data).some(key => previous[key] !== data[key])) frames.push({...data, at: performance.now()});
    };
    sample();
    const observer = new MutationObserver(sample);
    observer.observe(scene, {attributes: true, attributeFilter: ['data-model']});
    observer.observe(canvas, {attributes: true, attributeFilter: ['data-model-blend', 'data-camera-zoom', 'data-camera-pitch']});
    observer.observe(readout, {childList: true});
    observer.observe(compass, {attributes: true, attributeFilter: ['style']});
    window.mapTransitionTrace = {observer, frames};
  });
}

const getFrames = page => page.evaluate(() => window.mapTransitionTrace.frames);
const pose = page => page.evaluate(() => [
  document.querySelector('#ha-reading').textContent,
  document.querySelector('.compass i').style.transform,
  document.querySelector('#ha-scene > canvas').dataset.cameraZoom,
  document.querySelector('#ha-scene > canvas').dataset.cameraPitch,
]);

async function waitPose(page, expected) {
  await page.waitForFunction(([readout, heading, zoom, pitch]) =>
    document.querySelector('#ha-reading').textContent === readout &&
    document.querySelector('.compass i').style.transform === heading &&
    document.querySelector('#ha-scene > canvas').dataset.cameraZoom === zoom &&
    document.querySelector('#ha-scene > canvas').dataset.cameraPitch === pitch,
  expected, {timeout, polling: 100});
}

async function waitBasemap(page, model) {
  await page.waitForFunction(model => {
    const scene = document.querySelector('#ha-scene');
    const canvas = scene.querySelector('canvas');
    const boundaries = Number(canvas.dataset.provinceLines);
    return scene.dataset.model === String(model) && canvas.dataset.modelBlend === (model ? '1.000' : '0.000') &&
      (model ? boundaries > 0 : boundaries === 0);
  }, model, {timeout, polling: 100}).catch(async error => {
    const rendered = await page.evaluate(() => {
      const scene = document.querySelector('#ha-scene');
      const canvas = scene?.querySelector('canvas');
      return {route: location.hash, model: scene?.dataset.model, blend: canvas?.dataset.modelBlend,
        boundaries: canvas?.dataset.provinceLines, core: canvas?.dataset.core,
        frames: window.mapTransitionTrace?.frames.slice(-6)};
    }).catch(() => null);
    console.error('Basemap did not settle', JSON.stringify({expectedModel: model, rendered}));
    throw error;
  });
  const pixels=await page.locator('#ha-scene > canvas').evaluate(canvas=>{
    const probe=document.createElement('canvas');
    probe.width=probe.height=8;
    const ctx=probe.getContext('2d');
    ctx.drawImage(canvas,0,0,8,8);
    return ctx.getImageData(0,0,8,8).data.filter((value,index)=>index%4===3&&value>=250).length;
  });
  assert.ok(pixels>=48,'The terrain must actually render, not just report its loaded layer.');
}

async function waitSettled(page, route){
  await page.waitForFunction(route => {
    const latest=window.mapTransitionTrace.frames.at(-1);
    const target=history.state?.atlas;
    // A single software-rendered frame can itself take longer than the quiet
    // interval. Only start counting quiet time on the rendered destination.
    return latest?.url===route&&target?.route===route&&
      latest.zoom===target.camera.zoom.toFixed(3)&&latest.pitch===target.camera.angle.toFixed(3)&&
      performance.now()-latest.at>=240;
  }, route, {timeout, polling: 100});
}

async function assertMovement(page, {blend, reduced = false, route}) {
  const frames = (await getFrames(page)).filter(frame => !route || frame.url === route);
  const intermediate = frames.some(frame => frame.blend > .02 && frame.blend < .98);
  assert.equal(intermediate, blend && !reduced, 'Unexpected simulated/satellite color interpolation: ' + frames.map(frame => frame.blend).join(','));
  const cameraPoses = new Set(frames.map(({readout, heading}) => readout + heading));
  assert.ok(reduced ? cameraPoses.size <= 2 : cameraPoses.size >= 3,
    'Unexpected number of camera poses: ' + cameraPoses.size);
}

async function check(browser, viewport, reduced = false) {
  const mobile = viewport.width < 760;
  const page = await browser.newPage({viewport, hasTouch: mobile, isMobile: mobile,
    reducedMotion: reduced ? 'reduce' : 'no-preference'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /WebGL|shader/i.test(message.text())) errors.push(message.text());
  });
  try {
    await page.goto(new URL('#place=yala', base).href, {waitUntil: 'commit', timeout});
    await page.waitForFunction(() => document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene > canvas')?.dataset.core === 'core-yala',
      null, {timeout, polling: 100});
    await waitBasemap(page, false);
    if (mobile && !reduced) {
      await page.getByRole('button', {name: '全屏地图', exact: true}).tap({timeout});
      await page.waitForFunction(() => document.fullscreenElement?.id === 'hengduan-atlas');
    }
    const mapHeading = page.locator('.modes [data-mode=story]').filter({visible: true});
    const locator = page.locator('.place-locator');
    const activate = element => mobile ? element.tap({timeout}) : element.click({timeout});
    const satellite = await pose(page);

    // Same place, another map scale and style: the locator is a direct transition, no history navigation.
    await inspectFrames(page);
    await activate(locator);
    await waitBasemap(page, true);
    await waitSettled(page, '#place=yala');
    await assertMovement(page, {blend: true, reduced});
    assert.equal(new URL(page.url()).hash, '#place=yala');
    await inspectFrames(page);
    await activate(locator);
    await waitBasemap(page, false);
    await waitPose(page, satellite);
    await assertMovement(page, {blend: true, reduced});

    // Real route switches must animate in either direction, and restore their exact pose.
    await inspectFrames(page);
    await activate(mapHeading);
    await waitBasemap(page, true);
    await waitSettled(page, '#story=overview');
    const overview = await pose(page);
    await assertMovement(page, {blend: true, reduced});
    await inspectFrames(page);
    await page.goBack({waitUntil: 'commit', timeout});
    await waitBasemap(page, false);
    await waitPose(page, satellite);
    await assertMovement(page, {blend: true, reduced, route: '#place=yala'});
    await inspectFrames(page);
    await page.goForward({waitUntil: 'commit', timeout});
    await waitBasemap(page, true);
    await waitPose(page, overview);
    await assertMovement(page, {blend: true, reduced, route: '#story=overview'});

    // A simulated-to-simulated navigation changes camera, not style.
    await inspectFrames(page);
    await activate(page.locator('[data-story=relief]'));
    await waitSettled(page, '#story=relief');
    await assertMovement(page, {blend: false, reduced});
    await inspectFrames(page);
    await page.goBack({waitUntil: 'commit', timeout});
    await waitPose(page, overview);
    await assertMovement(page, {blend: false, reduced});

    if (mobile) {
      await inspectFrames(page);
      const reading = page.locator('[data-mobile-view=reading]');
      await activate(reading);
      await page.waitForFunction(() => document.querySelector('#ha-scene').inert, null, {timeout});
      await activate(page.locator('[data-mobile-view=map]'));
      await waitPose(page, overview);
      const frames = await getFrames(page);
      assert.equal(new Set(frames.map(frame => JSON.stringify([frame.readout, frame.heading, frame.zoom, frame.pitch]))).size, 1,
        'A reading pane toggle must not change the camera');
      assert.ok(frames.every(frame => frame.blend === 1), 'A reading pane toggle must not blend basemaps');
    }
    if (mobile && !reduced) {
      assert.equal(await page.evaluate(() => document.fullscreenElement?.id), 'hengduan-atlas');
      await page.getByRole('button', {name: '退出全屏', exact: true}).tap({timeout});
      await page.waitForFunction(() => !document.fullscreenElement);
    }
    assert.deepEqual(errors, [], 'Unexpected app errors');
    console.log('Verified model/satellite, simulated history and ' + (reduced ? 'reduced-motion' : 'animated') + ' camera at ' + viewport.width + ' px');
  } finally {
    await page.close();
  }
}

async function checkFarHistory(browser) {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, isMobile: true,
    hasTouch: true, reducedMotion: 'no-preference'});
  try {
    const jumpTo = async id => {
      await page.goto(new URL('#place=' + id, base).href, {waitUntil: 'commit', timeout});
      await waitCore(id);
    };
    const waitCore = id => page.waitForFunction(id => location.hash === '#place=' + id &&
      document.querySelector('#ha-scene > canvas')?.dataset.core === 'core-' + id, id, {timeout, polling: 100});
    await jumpTo('yala');
    const yala = await pose(page);
    await jumpTo('kawagebo');
    await inspectFrames(page);
    await page.goBack({waitUntil: 'commit', timeout});
    await waitCore('yala');
    await waitPose(page, yala);
    assert.ok((await getFrames(page)).some(frame => frame.model),
      'A long HD-to-HD history navigation must pull back to an overview');
    console.log('Verified wide establishing phase between far-away HD landmarks');
  } finally {
    await page.close();
  }
}

async function checkDirectLandmarkFlight(browser){
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const angle=text=>Number(text.match(/rotate\((-?[\d.]+)deg\)/)?.[1]);
  try{
    await page.goto(new URL('#place=yala',base).href,{waitUntil:'commit',timeout});
    await page.waitForFunction(()=>document.querySelector('#ha-scene > canvas')?.dataset.core==='core-yala',null,{timeout,polling:100});
    const start=angle((await pose(page))[1]);
    await inspectFrames(page);
    // Same-document point-to-point navigation (not a page refresh or a jump to north).
    await page.evaluate(()=>location.hash='#place=kawagebo');
    await page.waitForFunction(()=>document.querySelector('#ha-scene > canvas').dataset.core==='core-kawagebo'&&
      document.querySelector('.compass i').style.transform==='rotate(61.879deg)',null,{timeout,polling:100});
    await waitSettled(page,'#place=kawagebo');
    const end=angle((await pose(page))[1]);
    const frames=await getFrames(page);
    const angles=frames.map(f=>angle(f.heading)).filter(Number.isFinite);
    assert.ok(new Set(angles).size>=5,'Expected several rendered headings during the flight: '+angles);
    assert.ok(angles.every(a=>a>=Math.min(start,end)-.15&&a<=Math.max(start,end)+.15),
      'A direct flight should not swing past the destination heading or briefly turn north');
    assert.ok(frames.some(f=>f.model),'A far HD-to-HD flight should include a wide view: '+JSON.stringify(frames.slice(-12)));
    console.log('Verified direct landmark flight without a heading reversal');
  }finally{await page.close();}
}

(async () => {
  const suite = process.argv[3] || 'all';
  assert.ok(['all', 'mobile', 'desktop', 'history'].includes(suite), 'Unknown map transition suite: ' + suite);
  const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  try {
    if (suite === 'all' || suite === 'mobile') {
      await check(browser, {width: 390, height: 844});
      await check(browser, {width: 390, height: 844}, true);
    }
    if (suite === 'all' || suite === 'desktop') await check(browser, {width: 1378, height: 950});
    if (suite === 'all' || suite === 'history') {
      await checkFarHistory(browser);
      await checkDirectLandmarkFlight(browser);
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
