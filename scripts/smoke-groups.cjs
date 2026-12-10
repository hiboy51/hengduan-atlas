// Terrain-group regression against a local streaming build or a public URL.
// node scripts/smoke-groups.cjs http://127.0.0.1:8765/web/
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/web/');
const timeout = 20000;
const linkedMembers = {
  gongga: ['yaha', 'yaha-pass'], yala: ['yala', 'yala'],
  siguniang: ['siguniang-yaomei', 'siguniang'], yading: ['yading-xian', 'xian'],
};

async function expectRoute(page, group, member = null) {
  await page.waitForFunction(({group, member}) => {
    const route = new URLSearchParams(location.hash.slice(1));
    const scene = document.querySelector('#ha-scene');
    return route.get('group') === group && route.get('member') === member &&
      scene?.dataset.group === group && (scene.dataset.groupMember || null) === member;
  }, {group, member}, {timeout});
}

function memberControl(page, id) {
  return page.locator('.group-controls button[data-group-member=' + JSON.stringify(id) + ']').filter({visible: true});
}

async function ensureReady(page) {
  await page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-scene > canvas').waitFor({timeout});
}

async function expectSelected(page, member) {
  await page.waitForFunction(id =>
    [...document.querySelectorAll('button[data-group-member]')].some(button =>
      button.dataset.groupMember === id && button.getAttribute('aria-pressed') === 'true' && button.getClientRects().length),
  member, {timeout});
}

async function tapReadingIfNeeded(page, target) {
  if (!(await target.isVisible())) {
    const reading = page.locator('[data-mobile-view=reading]');
    if (await reading.isVisible()) await reading.click({timeout});
  }
  await target.waitFor({state: 'visible', timeout});
}

async function checkGroup(page, group, member, place, full = false) {
  await page.goto(new URL('#group=' + group, base).href, {waitUntil: 'commit', timeout});
  await ensureReady(page);
  await expectRoute(page, group);
  const terrain = group === 'gongga' ? 'close-gongga-group' : 'close-' + group;
  await page.waitForFunction(id => document.querySelector('#ha-scene > canvas').dataset.imagery === id, terrain, {timeout});
  const whole = page.locator('.group-controls').getByRole('button', {name: '看整组', exact: true});
  await whole.waitFor({timeout});
  const buttons = page.locator('.group-controls button[data-group-member]:not([data-group-member=""])').filter({visible: true});
  const members = await buttons.evaluateAll(elements => [...new Set(elements.map(button => button.dataset.groupMember).filter(Boolean))]);
  assert.ok(members.length >= 2, group + ' should offer at least two members');
  assert.ok(members.includes(member), group + ' lacks the linked member under test');
  const first = members.find(id => id !== member);

  // Switching members changes same-document history without replacing the map canvas.
  const canvas = await page.locator('#ha-scene > canvas').elementHandle();
  if (full) {
    await page.getByRole('button', {name: '全屏地图', exact: true}).click({timeout});
    await page.waitForFunction(() => document.fullscreenElement?.id === 'hengduan-atlas', null, {timeout});
  }
  await memberControl(page, first).click({timeout});
  await expectRoute(page, group, first);
  await expectSelected(page, first);
  assert.ok(await canvas.evaluate(node => document.querySelector('#ha-scene > canvas') === node), 'Member switch did not retain the same canvas');
  assert.equal(await canvas.getAttribute('data-terrain'), terrain, 'Member switch changed the shared terrain');

  await whole.click({timeout});
  await expectRoute(page, group);
  assert.equal(await whole.getAttribute('aria-pressed'), 'true', group + ' overview is not selected');
  assert.equal(await buttons.and(page.locator('[aria-pressed=true]')).count(), 0, group + ' retained a selected member');

  // Test browser history, not only the in-app back shortcut.
  await page.goBack({waitUntil: 'commit', timeout});
  await expectRoute(page, group, first);
  await expectSelected(page, first);
  await page.goForward({waitUntil: 'commit', timeout});
  await expectRoute(page, group);
  assert.equal(await whole.getAttribute('aria-pressed'), 'true');
  if (full) assert.equal(await page.evaluate(() => document.fullscreenElement?.id), 'hengduan-atlas');

  // A linked member has its own standalone landmark and a route back.
  await memberControl(page, member).click({timeout});
  await expectRoute(page, group, member);
  const detail = page.locator('.group-controls [data-group-detail]');
  await tapReadingIfNeeded(page, detail);
  await detail.click({timeout});
  await page.waitForFunction(id => new URLSearchParams(location.hash.slice(1)).get('place') === id, place, {timeout});
  if (place === 'yaha-pass') {
    await page.waitForFunction(() => document.querySelector('#ha-scene > canvas').dataset.core === 'core-yaha-pass', null, {timeout});
  }
  const back = page.locator('[data-place-group]').filter({visible: true}).first();
  await tapReadingIfNeeded(page, back);
  await back.click({timeout});
  await expectRoute(page, group, member);
  await expectSelected(page, member);
  if (full) {
    assert.equal(await page.evaluate(() => document.fullscreenElement?.id), 'hengduan-atlas');
    await page.getByRole('button', {name: '退出全屏', exact: true}).click({timeout});
    await page.waitForFunction(() => !document.fullscreenElement, null, {timeout});
  }
  if (group === 'gongga') {
    // A group-only peak gets an in-scene zoom instead of a broken standalone link.
    await memberControl(page, 'xiaogongga').click({timeout});
    await detail.click({timeout});
    await expectRoute(page, group, 'xiaogongga');
    assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('detail'), '1');
    assert.ok(await canvas.evaluate(node => document.querySelector('#ha-scene > canvas') === node));
    for (const viewpoint of ['yaha', 'zimei']) {
      await memberControl(page, viewpoint).click({timeout});
      await expectRoute(page, group, viewpoint);
      const direction = page.locator('.group-controls [data-group-direction]');
      assert.equal(await direction.textContent(), '沿观景方向');
      await direction.click({timeout});
      await page.waitForFunction(() => new URLSearchParams(location.hash.slice(1)).get('view') === 'direction', null, {timeout});
      await expectRoute(page, group, viewpoint);
      assert.equal(await direction.textContent(), '回到同框');
      assert.equal(await direction.getAttribute('aria-pressed'), 'true');
      await direction.click({timeout});
      await page.waitForFunction(() => !new URLSearchParams(location.hash.slice(1)).has('view'), null, {timeout});
      assert.equal(await direction.getAttribute('aria-pressed'), 'false');
    }
  }
}

async function checkGroupSearch(page) {
  await page.goto(new URL('#view=places', base).href, {waitUntil: 'commit', timeout});
  const search = page.locator('#ha-place-query');
  await search.fill('雅哈', {timeout});
  const groupHit = page.locator('.group-directory a[href="#group=gongga"]');
  await groupHit.click({timeout});
  await expectRoute(page, 'gongga');
}

async function checkSaddle(page) {
  await page.goto(new URL('#place=zheduo-pass', base).href, {waitUntil: 'commit', timeout});
  await ensureReady(page);
  const controls = page.getByRole('group', {name: '折多山鞍部读图'});
  const annotate = controls.getByRole('button', {name: '鞍部读图', exact: true});
  const satellite = controls.getByRole('button', {name: '仅看卫星', exact: true});
  const graphic = page.locator('.saddle-graphic');
  await annotate.waitFor({timeout});
  await graphic.waitFor({timeout});
  assert.equal(await annotate.getAttribute('aria-pressed'), 'true');
  for (const kind of ['north', 'pass', 'south', 'road']) {
    assert.equal(await graphic.locator('.saddle-marker[data-kind=' + kind + ']').count(), 1);
  }
  await graphic.locator('.saddle-marker[data-kind=pass] b').waitFor({timeout});
  for (const feature of ['.saddle-road', '.saddle-ridge']) {
    assert.match(await graphic.locator(feature).getAttribute('d'), /^M.+L/, feature + ' was not drawn');
  }
  await satellite.click({timeout});
  await graphic.waitFor({state: 'hidden', timeout});
  assert.equal(await satellite.getAttribute('aria-pressed'), 'true');
  await annotate.click({timeout});
  await graphic.waitFor({timeout});
  assert.equal(await annotate.getAttribute('aria-pressed'), 'true');
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('place'), 'zheduo-pass');

}

async function main() {
  const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  try {
    for (const viewport of [{width: 320, height: 700}, {width: 1378, height: 950}]) {
      const mobile = viewport.width < 760;
      const page = await browser.newPage({viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce'});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      try {
        for (const [id, [member, place]] of Object.entries(linkedMembers)) {
          await checkGroup(page, id, member, place, mobile && id === 'yala');
          console.log('Verified group ' + id + ' at ' + viewport.width + ' px');
        }
        await checkGroupSearch(page);
        await checkSaddle(page);
        console.log('Verified group search and saddle annotation at ' + viewport.width + ' px');
        assert.deepEqual(errors, [], 'Unexpected application errors');
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
