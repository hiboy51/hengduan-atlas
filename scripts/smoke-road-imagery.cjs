// node scripts/smoke-road-imagery.cjs [web URL] [--road=road-s434] [--member=qingrao]
//   [--entry=overview|member|detail|place] [--device=desktop|mobile] [--shots]
const assert = require('node:assert/strict');
const {mkdirSync, readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {launchAtlasBrowser} = require('./atlas-browser.cjs');
const {checkViewport} = require('./check-interaction.cjs');
const {webURL, documentHash} = require('./atlas-web.cjs');

function literal(file) {
  const source = readFileSync(resolve(__dirname, '..', file), 'utf8');
  return JSON.parse(source.slice(source.indexOf('=') + 1).trim().replace(/;$/, ''));
}
const groups = literal('content/travel-groups.js');
const places = literal('content/extra-landmarks.js');
const views = literal('content/viewpoint-relations.js');
const saddles = literal('content/saddle-data.js');
const areas = literal('data/terrain/closeup-index.js');
const roadIds = ['road-s434', 'road-g317', 'road-g350', 'road-g318', 'road-g248', 'road-g214', 'road-g219', 'lixiao'];
const routes = require('../docs/audit-west/routes.json').filter(r => r.categories.includes('scenic-roads'));
assert.deepEqual(routes.map(r => r.id.slice(6)), roadIds);
const stopsByRoad = new Map(routes.map(({id, members}) => [id.slice(6), members ||
  'erdaoqiao sinanda bipeng-gate zhuangfang liangtaigou leishenwang lixiao-east lixiao-west daerpu xianghua jiesi daba chenmazi'.split(' ')]));
for (const [id, stops] of stopsByRoad) {
  assert.equal(new Set(stops).size, stops.length, id + ' duplicate stops');
  assert.deepEqual(groups[id].members.map(m => m.place), stops, id + ' independent route inventory');
}
// Both short roads fit in the S434 sheet. These three distant viewpoints
// have 10 m station-to-subject sheets instead of a crop around the station.
const roadArea = id => id === 'road-g248' ? 'close-road-s434' : 'close-' + id;
const sightlineAreas = {
  qingrao: 'close-view-qingrao', maobiliang: 'close-view-maobiliang', feilai: 'close-view-feilai'
};
const timeout = 20000;
const coreOf = id => 'core-' + (places[id]?.sharedCore || id);
const coreBounds = new Map();
for (const file of ['detail-elevation', 'settlements', 'banda', 'scenic-road-sites', 'valleys', 'western-sichuan']) {
  const terrain = literal('data/terrain/' + file + '.js');
  for (const [id, tile] of Object.entries(terrain)) {
    if (id.startsWith('core-')) coreBounds.set(id, tile.bounds);
  }
}
const originals = {bing: [98.63212, 28.00184], yulongcuo: [99.11385, 31.84806]};
const coords = id => places[id]?.point || originals[id];
function checkCorePin(core, hash, scenic, feather) {
  assert.ok(feather > 0 && feather <= 2.55, hash + ' core fade');
  const params = new URLSearchParams(hash.slice(1));
  const place = params.get('place') || params.get('member');
  const points = [coords(place)];
  if (scenic) points.push(views[place].point || coords(views[place].target));
  const [w, s, e, n] = coreBounds.get(core);
  for (const [lon, lat] of points) {
    const x = Math.min(lon - w, e - lon) * Math.cos(29.1 * Math.PI / 180);
    const margin = Math.min(x, lat - s, n - lat) * 111.32;
    assert.ok(margin >= 1.38 * feather, hash + ' blends into its parent at the pin');
  }
}

function observeTiles(page, base) {
  const seen = new Set();
  const root = new URL('tiles/', base).href;
  page.on('response', response => {
    if (!response.ok() || !response.url().startsWith(root)) return;
    const match = /^((?:close|core)-[\w-]+)-[a-f0-9]{12}\.json$/.exec(response.url().slice(root.length));
    if (match) seen.add(match[1]);
  });
  return seen;
}

// Read the drawn terrain, decoded optical layer, camera, credit and resolution
// from the live page. A prefetch alone cannot satisfy the rendered assertions.
async function layers(page, seen, hash, area, core = '', station = '', scenic = false) {
  const tenMetres = Boolean(core) || Object.values(sightlineAreas).includes(area);
  const expected = {hash, area, core, station, scenic, tenMetres};
  try {
    await page.waitForFunction(({hash, area, core, station, scenic, tenMetres}) => {
      const atlas = history.state?.atlas;
      const scene = document.querySelector('#ha-scene');
      const view = scene?.querySelector(':scope > canvas')?.dataset;
      const grid = document.querySelector('#ha-image-scale')?.textContent;
      const tileCredit = document.querySelector('#ha-core-sentinel-link')?.dataset.tile;
      return location.hash === hash && atlas?.route === hash && atlas.map.area === area &&
        !document.querySelector('#hengduan-atlas[data-atlas-loading]') &&
        view?.mode === 'webgl' && view.modelBlend === '0.000' && view.terrain === area &&
        view.imagery === area && view.core === core && view.stationImagery === station &&
        tileCredit === (core || area) && scene.dataset.scenic === String(scenic) &&
        (!area.startsWith('close-road-') || view.regionalImagery === 'true') &&
        (!area.startsWith('close-view-') || view.rimImagery === station) &&
        (!core || +view.cameraZoom >= 144 && view.coreWeight === '1.000') && (!tenMetres || /影像约 10 米$/.test(grid));
    }, expected, {polling: 100, timeout});
    if (core) {
      const feather = await page.locator('#ha-scene > canvas').getAttribute('data-core-feather');
      checkCorePin(core, hash, scenic, +feather);
    }
    for (const tile of [area, core, station].filter(Boolean)) {
      assert.ok(seen.has(tile), hash + ' did not load ' + tile + ' from the streaming site');
    }
  } catch (error) {
    const actual = await page.evaluate(() => ({
      route: history.state?.atlas?.route,
      area: history.state?.atlas?.map?.area,
      canvas: {...document.querySelector('#ha-scene > canvas')?.dataset},
      scale: document.querySelector('#ha-image-scale')?.textContent
    }));
    console.error('Expected', expected, 'rendered', actual);
    throw error;
  }
}

async function roadLayers(page, seen, id, hash = '#group=' + id) {
  const area = roadArea(id);
  await layers(page, seen, hash, area);
  assert.equal(groups[id].area, area, id + ' overview in the catalogue');
  const scale = await page.locator('#ha-image-scale').textContent();
  const metres = /影像约 ([\d.]+) 米$/.exec(scale)?.[1];
  assert.ok(+metres > 0 && +metres <= 75, id + ' overview must use a satellite sheet at 75 m or finer: ' + scale);
}

async function placeLayers(page, seen, id, hash, capture) {
  const view = views[id];
  if (view) {
    if (sightlineAreas[id]) {
      await layers(page, seen, hash, sightlineAreas[id], '', view.surroundArea, true);
    } else {
      await layers(page, seen, hash, view.area, view.core, view.stationArea, true);
    }
    if (capture) await capture('view');
    const button = saddles[id] ? page.locator('[data-pass-view=photo]') :
      page.locator('.viewpoint-controls').getByRole('button', {name: '查看观景点', exact: true});
    if (page.viewportSize().width <= 760) await button.tap();
    else await button.click();
    hash = '#place=' + id + '&view=photo';
  }
  assert.ok(areas[id]?.startsWith('close-'), id + ' needs a station close-up');
  await layers(page, seen, hash, areas[id], coreOf(id));
  if (capture) await capture('station');
}

function option(args, key, choices) {
  const values = args.filter(arg => arg.startsWith('--' + key + '='));
  assert.ok(values.length <= 1, 'Duplicate --' + key);
  if (!values.length) return null;
  const value = values[0].slice(('--' + key + '=').length);
  assert.ok(choices.includes(value), 'Unknown --' + key + '=' + value);
  return value;
}

async function main() {
  const args = process.argv.slice(2);
  const urls = args.filter(arg => !arg.startsWith('--'));
  assert.ok(urls.length <= 1 && args.filter(arg => arg === '--shots').length <= 1, 'Duplicate argument');
  for (const arg of args) {
    if (arg.startsWith('--')) assert.match(arg, /^--(shots$|(road|member|entry|device)=)/, 'Unknown option');
  }
  const base = webURL(urls[0]);
  const road = option(args, 'road', roadIds);
  const ids = road ? [road] : roadIds;
  const allMembers = ids.flatMap(id => groups[id].members.map(m => m.id || m.place));
  const member = option(args, 'member', allMembers);
  const entry = option(args, 'entry', ['overview', 'member', 'detail', 'place']);
  const device = option(args, 'device', ['desktop', 'mobile']);
  assert.ok(!member || entry !== 'overview', 'An overview cannot select a member');
  const out = resolve('dist/road-test');
  mkdirSync(out, {recursive: true});
  const browser = await launchAtlasBrowser();
  const failures = [];
  try {
    for (const width of [1378, 390]) {
      const mobile = width === 390;
      if (device && device !== (mobile ? 'mobile' : 'desktop')) continue;
      const page = await browser.newPage({
        viewport: {width, height: mobile ? 844 : 900}, isMobile: mobile, hasTouch: mobile,
        colorScheme: mobile ? 'dark' : 'light', reducedMotion: 'reduce'
      });
      page.setDefaultTimeout(timeout);
      const press = locator => mobile ? locator.tap() : locator.click();
      const seen = observeTiles(page, base);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const checkEntry = kind => !entry || entry === kind;
      const visitedPlaces = new Set(), opened = new Set();
      let homeHash;
      async function open(hash) {
        assert.ok(!opened.has(hash), 'Duplicate cold entry ' + hash);
        opened.add(hash);
        // A copied link must boot on its own. A hash-only goto in the old
        // document could reuse its camera, imagery cache and startup state.
        if (homeHash) await page.goto('about:blank', {waitUntil: 'commit'});
        seen.clear();
        const response = await page.goto(new URL(hash, base).href, {waitUntil: 'domcontentloaded'});
        if (!homeHash) {
          homeHash = await documentHash(response);
          console.log(width, homeHash);
        }
        await page.waitForFunction(hash => location.hash === hash && history.state?.atlas?.route === hash,
          hash, {timeout});
      }
      await checkViewport(browser, width, async () => {
        try {
          for (const id of ids) {
            const stops = groups[id].members.filter(m => !member || member === (m.id || m.place));
            if (!stops.length) continue;
            const overview = '#group=' + id;
            if (checkEntry('overview') && !member) {
              await open(overview);
              await roadLayers(page, seen, id);
              if (args.includes('--shots')) await page.screenshot({path: resolve(out, width + '-' + id + '.jpg')});
              console.log(width, id, 'overview', roadArea(id));
              if (entry === 'overview') continue;
            }
            const previousCount = visitedPlaces.size;
            for (const stop of stops) {
              const place = stop.place, key = stop.id || place;
              const focused = overview + '&member=' + key;
              if (checkEntry('member')) {
                await open(focused);
                await roadLayers(page, seen, id, focused);
                if (mobile) await press(page.locator('button[data-mobile-view=reading]'));
                await press(page.locator('#ha-action'));
                const target = '#place=' + place + (saddles[place] ? '&view=photo' : '');
                await placeLayers(page, seen, place, target);
                assert.equal(await page.evaluate(() => history.state.atlas.map.groupReturn.member), key);
              }
              if (checkEntry('detail')) {
                const hash = focused + '&detail=1';
                await open(hash);
                await layers(page, seen, hash, areas[place], coreOf(place));
              }
              if (checkEntry('place') && !visitedPlaces.has(place)) {
                visitedPlaces.add(place);
                const standalone = '#place=' + place;
                await open(standalone);
                assert.equal(await page.evaluate(() => history.state.atlas.map.groupReturn), null);
                const capture = member && (async kind => {
                  const state = await page.locator('#ha-scene > canvas').evaluate(canvas => ({
                    area: canvas.dataset.imagery, core: canvas.dataset.core,
                    scale: document.querySelector('#ha-image-scale').textContent
                  }));
                  console.log(width, place, kind, state);
                  if (args.includes('--shots')) await page.screenshot({
                    path: resolve(out, [width, id, place, kind].join('-') + '.jpg')
                  });
                });
                await placeLayers(page, seen, place, standalone, capture);
              }
            }
            if (checkEntry('member') || checkEntry('detail')) {
              console.log(width, id, entry || 'member and detail', stops.length, 'group members checked');
            }
            if (checkEntry('place')) console.log(width, id, visitedPlaces.size - previousCount, 'independent places checked');
          }
          const required = new Set();
          for (const id of ids) {
            const prefix = '#group=' + id;
            if (checkEntry('overview') && !member) required.add(prefix);
            for (const place of stopsByRoad.get(id)) {
              if (member && member !== place) continue;
              if (checkEntry('member')) required.add(prefix + '&member=' + place);
              if (checkEntry('detail')) required.add(prefix + '&member=' + place + '&detail=1');
              if (checkEntry('place')) required.add('#place=' + place);
            }
          }
          assert.ok(required.size, 'Empty route selection');
          assert.deepEqual(opened, required);
          assert.deepEqual(errors, []);
          console.log(width, opened.size, 'distinct cold entries verified');
        } catch (error) {
          const label = [width, road || 'all', member, entry || 'all'].filter(Boolean).join('-');
          await page.screenshot({path: resolve(out, label + '-failure.jpg')});
          console.error(label, page.url(), errors, error.message);
          failures.push(label);
        } finally {
          await page.close();
        }
      }, 600000);
    }
  } finally {
    await browser.close();
  }
  assert.deepEqual(failures, [], 'Road imagery checks failed');
}
module.exports = {observeTiles, roadLayers, placeLayers, stopsByRoad};
if (require.main === module) main().catch(error => {console.error(error); process.exitCode = 1;});
