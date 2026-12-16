// Exercise existing controls and record even very short WAAPI effects between Playwright calls.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.argv[2];
if (!base) throw new Error('Usage: node scripts/smoke-ui-motion.cjs <atlas URL>');

async function check(browser, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? {width:390, height:844} : {width:1378, height:900},
    isMobile:mobile, hasTouch:mobile, reducedMotion:'no-preference',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const original = Element.prototype.animate;
    const effects = window.motionProbe = [];
    Element.prototype.animate = function (...args) {
      const animation = original.apply(this, args);
      effects.push({target:this, animation});
      return animation;
    };
  });

  const act = async selector => {
    const el = page.locator(selector).first();
    if (mobile) await el.tap();
    else await el.click();
  };
  const mark = () => page.evaluate(() => motionProbe.length);
  // Two paints include animations scheduled on the next frame by the UI.
  const paints = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  async function inspect(start, scope, label, expected = true) {
    await paints();
    const entries = await page.evaluate(({start, scope}) => motionProbe.slice(start)
      .filter(({animation}) => animation.id.startsWith('atlas-ui-'))
      .map(({animation, target}) => ({
        id:animation.id, scoped:!!target.closest(scope),
        movesMap:target.contains(document.querySelector('#ha-scene>canvas')),
        duration:animation.effect.getComputedTiming().endTime,
      })), {start, scope});
    assert.ok(entries.every(e => !e.movesMap && e.duration > 0 && e.duration <= 230),
      label + ': map or duration ' + JSON.stringify(entries));
    if (expected) assert.ok(entries.some(e => e.scoped),
      label + ': missing motion in ' + scope + ' at ' + new URL(page.url()).hash + ' ' + JSON.stringify({entries, errors}));
    else assert.equal(entries.length, 0, label);
  }
  async function step(selector, scope, label, expected = true) {
    const start = await mark();
    await act(selector);
    await inspect(start, scope, label, expected);
  }
  try {
    await page.goto(base, {waitUntil:'domcontentloaded'});
    const canvas = await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas');
    await page.waitForSelector('#ha-scene[data-scale-view=regional]');
    const frame = await canvas.boundingBox();
    await step('[data-story=relief]', '#ha-map-view', 'chapter');
    assert.equal(await page.locator('[data-story=relief]').getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await canvas.boundingBox(), frame, 'chapter moves or resizes map');
    if (mobile) {
      await step('button[data-mobile-view=reading]', '#ha-map-view', 'mobile reading');
      assert.equal(await page.locator('#ha-map-view').getAttribute('data-mobile-view'), 'reading');
      await act('button[data-mobile-view=map]');
    }

    await act('.head [data-mode=columns]');
    const directory = '#ha-column-view';
    const topic = await page.evaluate(() => location.hash);
    const article = '#ha-column-articles a';
    await page.locator(article).first().scrollIntoViewIfNeeded();
    // A touch tap can scroll the link fully into the split reader before activating it.
    await page.locator(article).first().evaluate(el => el.addEventListener('click', () => {
      window.motionDeparture = document.querySelector('#ha-column-view').scrollTop;
    }, {once:true, capture:true}));
    await step(article, directory, 'directory to article');
    assert.match(await page.evaluate(() => location.hash), /article=/);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'ha-column-title');
    await step('.journal-tools button:first-child', directory, 'article back to directory');
    await page.waitForFunction(hash => location.hash === hash, topic);
    await paints();
    const positions = await page.evaluate(() => [window.motionDeparture, document.querySelector('#ha-column-view').scrollTop]);
    assert.ok(Math.abs(positions[0] - positions[1]) < 2, 'directory scroll before/after ' + positions.join('/'));

    await act('.head [data-mode=places]');
    const dialog = '#atlas-explore';
    const lake = dialog + ' [data-kind=lake]';
    const reset = dialog + ' [data-reset]';
    await step(lake, dialog, 'explore category');
    const input = page.locator(dialog + ' input');
    const typing = await mark();
    await input.fill('wuhua');
    await page.locator(dialog + ' [data-destination=five-flower-lake]').waitFor();
    await inspect(typing, dialog, 'typing must not replay the category animation', false);
    assert.ok(await input.evaluate(el => el === document.activeElement));
    await step(reset, dialog, 'return to categories');
    // Dispatch both activations in one task to guarantee the second arrives during the first.
    const immediate = await page.evaluate(({lake, reset}) => {
      document.querySelector(lake).click();
      const browsing = document.querySelector('#atlas-explore').classList.contains('explore-browsing');
      document.querySelector(reset).click();
      return [browsing, document.querySelector('#atlas-explore').classList.contains('explore-browsing')];
    }, {lake, reset});
    assert.deepEqual(immediate, [true, false], 'rapid category return');
    await paints();
    // Pause a real incoming animation at creation so slow CI can also test the live media change.
    await page.evaluate(() => {
      const record = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        const animation = record.apply(this, args);
        queueMicrotask(() => {
          if (animation.id.startsWith('atlas-ui-')) animation.pause();
        });
        return animation;
      };
    });
    const live = await mark();
    await step(lake, dialog, 'motion before preference change');
    const active = page => page.evaluate(start => motionProbe.slice(start).filter(({animation}) =>
      animation.id.startsWith('atlas-ui-') && ['paused','running'].includes(animation.playState)).length, live);
    assert.ok(await active(page), 'expected a live animation before preference change');
    await page.emulateMedia({reducedMotion:'reduce'});
    await paints();
    assert.equal(await active(page), 0, 'changing preference must settle existing animations');
    await step(reset, dialog, 'reduced exploration', false);
    await act(dialog + ' [data-dismiss]');
    await page.locator(dialog).waitFor({state:'hidden'});
    await act('.journal-tools button:first-child');
    await step('[data-story=rivers]', '#ha-map-view', 'reduced chapter', false);
    assert.equal(await page.locator('[data-story=rivers]').getAttribute('aria-pressed'), 'true');
    // The selection line is CSS-driven. Cancelling WAAPI alone can leave it
    // half drawn when the system preference changes in the middle of a tap.
    await page.emulateMedia({reducedMotion:'no-preference'});
    await paints();
    const lines = await page.evaluate(() => {
      document.querySelector('[data-story=relief]').click();
      const tabs = document.getAnimations().filter(a => a.effect.target.matches('[data-story]') && a.transitionProperty);
      for (const a of tabs) { a.pause(); a.currentTime = 30; }
      return tabs.some(a => a.effect.pseudoElement === '::after');
    });
    assert.ok(lines, 'selection line should transition on a chapter switch');
    await page.emulateMedia({reducedMotion:'reduce'});
    await paints();
    assert.equal(await page.evaluate(() => document.getAnimations().some(a =>
      a.effect.target.matches('[data-story]') && a.transitionProperty)), false, 'selection must settle immediately');
    assert.ok(await canvas.evaluate(el => el === document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(errors, []);
    console.log((mobile ? '390px touch' : '1378px desktop') + ' UI motion, navigation and live reduced motion passed');
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    for (const mobile of [false, true]) await check(browser, mobile);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
