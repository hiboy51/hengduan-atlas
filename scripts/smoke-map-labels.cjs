// Continuous camera movement should not defer landmark visibility until the gesture ends.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/web/');

async function startAt(page, zoom) {
  const url = new URL(base);
  url.searchParams.set('label-test', String(zoom));
  url.hash = 'story=overview';
  const ready = page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-scene > canvas[data-mode="webgl"]');
  await page.goto(url.href);
  await ready.waitFor();
  await page.evaluate(zoom => {
    const saved = history.state.atlas;
    history.replaceState({atlas: {...saved, camera: {...saved.camera, zoom}}}, '', location.href);
  }, zoom);
  await page.reload();
  await ready.waitFor();
}

async function wheelSeries(page, deltas, stride = 60) {
  return page.evaluate(async ({deltas,stride}) => {
    const canvas = document.querySelector('#ha-scene > canvas');
    const bounds = canvas.getBoundingClientRect();
    const read = () => {
      const labels = Array.from(document.querySelectorAll('.pin[data-overview-tier="1"]:not([hidden]):not(.occluded)'));
      return labels.map(label => label.dataset.place).sort();
    };
    const observations = [read()];
    for (const deltaY of deltas) {
      canvas.dispatchEvent(new WheelEvent('wheel', {deltaY, bubbles: true, cancelable: true,
        clientX: Math.round(bounds.left + bounds.width / 2), clientY: Math.round(bounds.top + bounds.height / 2)}));
      await new Promise(resolve => setTimeout(resolve, stride));
      await new Promise(requestAnimationFrame);
      observations.push(read());
    }
    return observations;
  }, {deltas,stride});
}

async function checkPinch(browser) {
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try {
    await startAt(page, 1.58);
    const canvas = await page.locator('#ha-scene > canvas').boundingBox();
    const x = canvas.x + canvas.width/2, y = canvas.y + canvas.height/2;
    const session = await page.context().newCDPSession(page);
    const touch = (type,d) => session.send('Input.dispatchTouchEvent', {type,
      touchPoints:type==='touchEnd'?[]:[{x:x-d,y,id:1},{x:x+d,y,id:2}]});
    const labels = () => page.locator('.pin[data-overview-tier]:not([hidden]):not(.occluded)').count();
    assert.equal(await labels(),0);
    await touch('touchStart',32);
    let appeared=false,hidden=false;
    for(let d=36;d<=100;d+=4){await touch('touchMove',d);if(await labels()>0) appeared=true;}
    for(let d=95;d>=25;d-=5){await touch('touchMove',d);if(await labels()===0) hidden=true;}
    await touch('touchEnd',0);
    assert.ok(appeared&&hidden,'Pinch in and reverse must change visibility before touchend');
    console.log('Verified live simulated-map labels on a two-finger touch gesture');
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  try {
    {
      const page = await browser.newPage({viewport:{width:1250,height:900}, reducedMotion:'reduce'});
      const errors = [];
      page.on('pageerror',error=>errors.push(error.message));
      await startAt(page, 1.58);
      const closer = await wheelSeries(page, Array(18).fill(-45));
      assert.equal(closer[0].length, 0, 'Farther view starts without landmark labels');
      assert.ok(closer.slice(1,-3).some(labels=>labels.length>0), 'Landmarks must appear while wheel events are still continuing');
      await startAt(page, 1.735);
      const farther = await wheelSeries(page, Array(18).fill(45));
      assert.ok(farther[0].length>0, 'Closer view starts with landmarks');
      assert.ok(farther.slice(1,-3).some(labels=>!labels.length), 'Landmarks must hide before zoom-out finishes');
      await startAt(page, 1.665);
      const threshold = await wheelSeries(page, Array.from({length:16},(_,i)=>i%2?-40:40));
      assert.ok(threshold[0].length>0, 'Test starts on the visible side of the nominal threshold');
      for(const sample of threshold) assert.deepEqual(sample,threshold[0],'Small zoom reversals must not flicker');
      assert.deepEqual(errors,[]);
      await page.close();
      console.log('Verified live simulated-map labels and stable threshold with a desktop wheel');
    }
    await checkPinch(browser);
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
