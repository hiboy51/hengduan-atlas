// Terrain-group regression against a local streaming build or a public URL.
// node scripts/smoke-groups.cjs http://127.0.0.1:8765/web/
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkReadingClick}=require('./check-interaction.cjs');

const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/web/');
const timeout = 20000;
const coldNavigationTimeout = 60000;
const device = process.argv[3] || 'all';
const section = process.argv[4] || 'all';
assert.ok(['all', 'links', 'details', 'controls', 'marker', 'marker-normal'].includes(section), 'Unknown group test section');
assert.ok(['all', 'mobile', 'desktop'].includes(device), 'Expected all, mobile or desktop');
const linkedMembers = {
  gongga: ['yaha', 'yaha-pass'], yala: ['yala', 'yala'],
  siguniang: ['siguniang-yaomei', 'siguniang'], yading: ['yading-xian', 'xian'],
  meili: ['feilai', 'feilai'], yulong: ['tiger', 'tiger'], jiuzhai: ['five-flower', 'five-flower-lake'],
  'genie-south': ['genie', 'genie'], xindu: ['xinduqiao','xinduqiao'],
};
const groupNames = {
  gongga:'贡嘎', yala:'雅拉', siguniang:'四姑娘山', yading:'亚丁', meili:'梅里',
  yulong:'玉龙', jiuzhai:'九寨沟', 'genie-south':'格聂', xindu:'新都桥'
};
const travelSource=fs.readFileSync(path.join(__dirname,'../content/travel-groups.js'),'utf8');
const travelGroups=JSON.parse(travelSource.slice(travelSource.indexOf('=')+1).trim().replace(/;$/, ''));

async function openRoute(page, hash) {
  const target = new URL(hash, base);
  if (page.url() === 'about:blank') {
    await page.goto(target.href, {waitUntil: 'commit', timeout: coldNavigationTimeout});
    return;
  }
  if (new URL(page.url()).hash === target.hash) return;
  // Only genuine cold starts need a new document.
  await page.evaluate(hash => { location.hash = hash; }, target.hash);
  await page.waitForFunction(hash => location.hash === hash && history.state?.atlas?.route === hash, target.hash, {timeout, polling: 120});
}

async function expectRoute(page, group, member = null) {
  await page.waitForFunction(({group, member}) => {
    const route = new URLSearchParams(location.hash.slice(1));
    const scene = document.querySelector('#ha-scene');
    return route.get('group') === group && route.get('member') === member &&
      scene?.dataset.group === group && (scene.dataset.groupMember || null) === member;
  }, {group, member}, {timeout, polling: 120});
}

function memberControl(page, id) {
  return page.locator('.group-overlay button[data-group-marker=' + JSON.stringify(id) + ']').filter({visible: true});
}

async function returnToGroup(page, group, {memberName, touch=false}={}) {
  const label='回'+(memberName||groupNames[group]+'群景');
  const back=page.locator('button[data-primary-back]:visible');
  assert.equal(await back.count(),1,'Only one back action should be visible');
  const whole=page.locator('[data-place-group]:visible');
  if(memberName){
    assert.equal(await whole.count(),1,'A focused member and the whole group are separate destinations');
    assert.equal(await whole.getAttribute('data-place-group'),group);
    assert.equal(await whole.textContent(),'欣赏'+groupNames[group]+'群景');
  }else{
    assert.equal(await whole.count(),0,'Do not repeat the primary return');
  }
  assert.equal(await back.getAttribute('aria-label'),label);
  assert.equal(await back.innerText(),page.viewportSize().width<=365&&label.length>4?label.slice(1):label);
  await back[touch?'tap':'click']({timeout});
}

async function ensureReady(page) {
  await page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-scene > canvas').waitFor({timeout});
}

async function expectSelected(page, member) {
  await page.waitForFunction(id =>
    [...document.querySelectorAll('button[data-group-marker]')].some(button =>
      button.dataset.groupMarker === id && button.getAttribute('aria-pressed') === 'true' && button.getClientRects().length),
  member, {timeout, polling: 120});
}

async function tapReadingIfNeeded(page, target) {
  if (!(await target.isVisible())) {
    const reading = page.locator('button[data-mobile-view=reading]');
    if (await reading.isVisible()) await checkReadingClick(page,timeout);
  }
  await target.waitFor({state: 'visible', timeout});
}

async function showMap(page){
  const map=page.locator('button[data-mobile-view=map]');
  if(await map.isVisible()&&await map.getAttribute('aria-pressed')!=='true') await map.click({timeout});
}

// A same-document browser traversal can commit the URL before popstate
// restores the atlas and before the subsequent WebGL draw updates #ha-scene.
async function traverseGroup(page,method,group,member=null){
  await page.evaluate(()=>{
    window.atlasTraversal=null;
    addEventListener('popstate',event=>{
      const atlas=event.state?.atlas;
      window.atlasTraversal={
        trusted:event.isTrusted,route:atlas?.route,group:atlas?.map.group,
        member:atlas?.map.groupMember||null,resetHidden:document.querySelector('[data-group-reset]').hidden
      };
    },{once:true});
  });
  await page[method]({waitUntil:'commit',timeout});
  const actual=await page.waitForFunction(()=>window.atlasTraversal,null,{timeout,polling:100});
  const restored=await actual.jsonValue();
  await actual.dispose();
  assert.deepEqual(restored,{trusted:true,route:new URL(page.url()).hash,group,member,resetHidden:!member},
    method+' to '+group+'/'+member+' restored the wrong history entry');
  await expectRoute(page,group,member);
}

async function checkGroup(page, group, member, place, full = false) {
  await openRoute(page, '#group=' + group);
  await ensureReady(page);
  await expectRoute(page, group);
  const terrain = 'close-' + group + (['gongga','yulong','xindu'].includes(group) ? '-group' : '');
  await page.waitForFunction(id => document.querySelector('#ha-scene > canvas').dataset.imagery === id, terrain, {timeout, polling: 120});
  assert.equal(await page.locator('.group-controls,.group-strip').count(), 0, 'Duplicate toolbar should be removed');
  const overviewPose = await page.evaluate(() => history.state.atlas.camera);
  const expectedSides = {gongga:275, yala:253, siguniang:162, yading:19, meili:75, yulong:245, jiuzhai:180, 'genie-south':128,xindu:155};
  assert.ok(overviewPose.angle >= 35 && overviewPose.angle <= 50, group + ' should open in oblique view');
  const yawDistance = (a,b) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
  assert.ok(yawDistance(overviewPose.yaw, (180-expectedSides[group])*Math.PI/180)<.001, group+' has the wrong establishing side');

  const whole = page.locator('[data-group-reset]');
  const buttons = page.locator('.group-overlay button[data-group-marker]').filter({visible: true});
  const members = await buttons.evaluateAll(elements => [...new Set(elements.map(button => button.dataset.groupMarker).filter(Boolean))]);
  assert.ok(members.length >= 2, group + ' should offer at least two members');
  assert.ok(members.includes(member), group + ' lacks the linked member under test');
  const first = members.find(id => id !== member);

  // Switching members changes same-document history without replacing the map canvas.
  const canvas = await page.locator('#ha-scene > canvas').elementHandle();
  if (full) {
    await page.getByRole('button', {name: '全屏地图', exact: true}).click({timeout});
    await page.waitForFunction(() => document.fullscreenElement?.id === 'hengduan-atlas', null, {timeout});
  }
  // Previously shared focused links remain valid and retain their controls.
  await openRoute(page,'#group='+group+'&member='+first);
  await expectRoute(page, group, first);
  await expectSelected(page, first);
  const focusPose = await page.evaluate(() => history.state.atlas.camera);
  const scenic=await page.locator('#ha-scene').getAttribute('data-scenic')==='true';
  if(!scenic) assert.ok(yawDistance(focusPose.yaw, overviewPose.yaw)<.001, group+' spun while focusing');
  assert.ok(focusPose.zoom>overviewPose.zoom, group+' did not move closer');
  assert.ok(focusPose.angle<=50, group+' focus should remain oblique');
  assert.ok(await canvas.evaluate(node => document.querySelector('#ha-scene > canvas') === node), 'Member switch did not retain the same canvas');
  assert.equal(await canvas.getAttribute('data-terrain'), terrain, 'Member switch changed the shared terrain');

  await tapReadingIfNeeded(page, whole);
  await whole.click({timeout});
  await expectRoute(page, group);
  assert.equal(await whole.getAttribute('hidden') !== null, true, group + ' overview should not show its reset');
  assert.equal(await buttons.and(page.locator('[aria-pressed=true]')).count(), 0, group + ' retained a selected member');

  // Test browser history, not only the in-app back shortcut.
  await page.waitForFunction(({canvas,terrain})=>{
    const snapshot=history.state?.atlas, frame=canvas.dataset;
    return snapshot?.route===location.hash&&canvas===document.querySelector('#ha-scene > canvas')&&
      frame.terrain===terrain&&frame.imagery===terrain&&frame.modelBlend==='0.000'&&
      frame.cameraZoom===snapshot.camera.zoom.toFixed(3)&&frame.cameraPitch===snapshot.camera.angle.toFixed(3);
  },{canvas,terrain},{timeout,polling:100});
  await traverseGroup(page,'goBack',group,first);
  await expectSelected(page, first);
  await traverseGroup(page,'goForward',group);
  assert.equal(await whole.getAttribute('hidden') !== null, true);
  if (full) assert.equal(await page.evaluate(() => document.fullscreenElement?.id), 'hengduan-atlas');

  // A linked member has its own standalone landmark and a route back.
  const {depth,camera:origin}=await page.evaluate(()=>history.state.atlas);
  await memberControl(page, member).click({timeout});
  await page.waitForFunction(id => new URLSearchParams(location.hash.slice(1)).get('place') === id, place, {timeout});
  assert.equal(await page.evaluate(()=>history.state.atlas.depth),depth+1,'An overview to landmark transition should be one step');
  if (place === 'yaha-pass'||place==='feilai') {
    await page.waitForFunction(()=>document.querySelector('#ha-scene').dataset.scenic==='true',null,{timeout});
    assert.ok((await page.evaluate(()=>history.state.atlas.camera.angle))<=32,'A viewpoint should open facing the mountain');
  }else if(place==='five-flower-lake'){
    const pose=await page.evaluate(()=>history.state.atlas.camera);
    assert.ok(pose.angle===50&&pose.zoom===520&&yawDistance(pose.yaw,0)<.001,'Five Flower Lake should open along the valley');
  }else{
    assert.ok(yawDistance((await page.evaluate(()=>history.state.atlas.camera)).yaw,origin.yaw)<.001,group+' spun on entry');
  }
  await returnToGroup(page, group);
  await expectRoute(page, group);
  assert.equal(await page.evaluate(()=>history.state.atlas.depth),depth);
  assert.deepEqual(await page.evaluate(()=>history.state.atlas.camera),origin);
  if (full) {
    assert.equal(await page.evaluate(() => document.fullscreenElement?.id), 'hengduan-atlas');
    await page.getByRole('button', {name: '退出全屏', exact: true}).click({timeout});
    await page.waitForFunction(() => !document.fullscreenElement, null, {timeout});
  }
  if (group === 'gongga') {
    await openRoute(page, '#group=gongga');
    await memberControl(page, 'lengga').click({timeout});
    await expectRoute(page, group, 'lengga');
    // A group-only peak gets an in-scene zoom instead of a broken standalone link.
    await openRoute(page, '#group=gongga');
    await memberControl(page, 'xiaogongga').click({timeout});
    await expectRoute(page, group, 'xiaogongga');
    assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('detail'), '1');
    assert.ok(await canvas.evaluate(node => document.querySelector('#ha-scene > canvas') === node));
    await returnToGroup(page, group);
    await expectRoute(page, group);
    assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('detail'), null);
    for (const viewpoint of ['yaha', 'zimei']) {
      await openRoute(page, '#group=gongga');
      await openRoute(page,'#group=gongga&member='+viewpoint);
      await expectRoute(page, group, viewpoint);
      const direction = page.locator('[data-group-direction]');
      assert.equal(await direction.textContent(), '看周边地形');
      assert.equal(await direction.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#ha-scene').getAttribute('data-scenic'),'true');
      await tapReadingIfNeeded(page, direction);
      await direction.click({timeout});
      await page.waitForFunction(() => new URLSearchParams(location.hash.slice(1)).get('view') === 'terrain', null, {timeout});
      await expectRoute(page, group, viewpoint);
      assert.equal(await direction.textContent(), '观景视角');
      assert.equal(await direction.getAttribute('aria-pressed'), 'false');
      await tapReadingIfNeeded(page, direction);
      await direction.click({timeout});
      await page.waitForFunction(() => !new URLSearchParams(location.hash.slice(1)).has('view'), null, {timeout});
      assert.equal(await direction.getAttribute('aria-pressed'), 'true');
    }
  }
}

async function checkGroupSearch(page) {
  await openRoute(page, '#view=places');
  const search = page.locator('#ha-place-query');
  await search.waitFor({timeout});
  assert.equal(await page.locator('.group-directory').count(), 0, 'Separate group directory should be removed');
  const expectedGroups=['yala','gongga','siguniang','yading',...Object.keys(travelGroups)];
  const listedGroups=await page.locator('.stop-list a[data-directory-group]').evaluateAll(
    links=>links.map(link=>link.dataset.directoryGroup));
  assert.deepEqual(listedGroups.sort(),expectedGroups.sort(),'Every published group should appear once');
  assert.equal(await page.locator('.stop-list button[data-place="yaha-pass"]').count(), 0, 'Do not duplicate a group member while browsing');
  await search.fill('雅哈', {timeout});
  assert.equal(await page.locator('.stop-list button[data-place="yaha-pass"]').count(), 1, 'Direct search still finds the actual landmark');
  const groupHit = page.locator('.stop-list a[data-directory-group="gongga"]');
  await groupHit.click({timeout});
  await expectRoute(page, 'gongga');
}

async function checkSingleDirectorySearch(page) {
  await openRoute(page, '#view=places');
  const layout=page.locator('#hengduan-atlas:not([data-atlas-loading]) .place-directory');
  await layout.waitFor({timeout});
  const search=layout.locator('#ha-place-query');
  assert.equal(await layout.getByRole('searchbox').count(),1);
  assert.equal(await layout.getByText('按地名查找地图对象',{exact:true}).count(),0);
  await search.fill('孙中山峰');
  const result=layout.locator('[data-directory-member=zhongshan]');
  await result.waitFor({timeout});
  const clear=layout.getByRole('button',{name:'清除',exact:true});
  assert.equal(await clear.evaluate(node=>getComputedStyle(node).whiteSpace),'nowrap');
  const bounds=await layout.evaluate(node=>{
    const form=node.querySelector('.atlas-search').getBoundingClientRect();
    const list=node.querySelector('.stop-list').getBoundingClientRect();
    return {topGap:list.top-form.bottom,bottomGap:node.getBoundingClientRect().bottom-list.bottom,
      overflow:node.scrollWidth>node.clientWidth+1};
  });
  assert.ok(bounds.topGap>=0&&bounds.topGap<=65&&bounds.bottomGap<=12&&!bounds.overflow,
    'The one-result layout should stay compact, without a leftover card or overflow.');
  await search.fill('不存在的测试地名');
  await layout.locator('.atlas-empty').waitFor({timeout});
  assert.equal(await layout.locator('.stop-list').isVisible(),false);
  await layout.getByRole('button',{name:'清除',exact:true}).click({timeout});
  assert.equal(await search.inputValue(),'');
  assert.ok(await layout.locator('.stop-list :is(a,button)').count()>1);
  await search.fill('孙中山峰');
  await result.click({timeout});
  await expectRoute(page,'gongga','zhongshan');
  await page.goBack({waitUntil:'commit',timeout});
  await result.waitFor({timeout});
  assert.equal(await search.inputValue(),'孙中山峰');

  // This previously shareable reference does not reintroduce a search panel.
  await openRoute(page, '#preview=preview-extent-%E5%8C%97%E7%BC%98');
  await ensureReady(page);
  const directory=page.getByRole('button',{name:'打开地标目录',exact:true});
  await tapReadingIfNeeded(page,directory);
  assert.equal(await page.locator('#ha-title').textContent(),'若尔盖');
  await directory.click({timeout});
  await layout.waitFor({timeout});
}

async function checkDirectoryRowLayout(page) {
  await openRoute(page, '#view=places&category=peak');
  await page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-place-query').waitFor({timeout});
  const rows=page.locator('.stop-list');
  for(const zoom of ['100%','150%']){
    const textSize=await page.addStyleTag({content:'html { font-size: '+zoom+' !important; }'});
    const layout=await rows.evaluate(list=>{
      const member=list.querySelector('a[data-directory-member=zhongshan]');
      const other=list.querySelector('button[data-place=gongga]');
      const stats=node=>{
        const css=getComputedStyle(node), box=node.getBoundingClientRect();
        const name=node.firstElementChild.getBoundingClientRect(),type=node.lastElementChild.getBoundingClientRect();
        return {display:css.display,font:css.fontSize,color:css.color,decoration:css.textDecorationLine,
          height:box.height,width:box.width, gap:type.left-name.right, overflowing:node.scrollWidth>node.clientWidth+1};
      };
      return [stats(member),stats(other)];
    });
    const [member,other]=layout;
    for(const row of layout){
      assert.equal(row.display,'flex');
      assert.equal(row.decoration,'none');
      assert.ok(row.height>=46 && row.gap>=8 && !row.overflowing,'Rows, label and category must fit at '+zoom);
    }
    assert.equal(member.width,other.width);
    assert.equal(member.color,other.color);
    assert.equal(member.font,other.font);
    await textSize.evaluate(node=>node.remove());
  }
  await rows.locator('a[data-directory-member=zhongshan]').click({timeout});
  await expectRoute(page,'gongga','zhongshan');
}

async function checkExpandedGongga(page) {
  const authored={
    zhongshan:['中山峰','6886 米'], edgar:['爱德嘉峰','6618 米'], riwuqie:['日乌且峰','6376 米'],
    reddomain:['勒多曼因','6112 米'], daddomain:['达多曼因','6380 米']
  };
  await openRoute(page, '#group=gongga');
  await ensureReady(page);
  const elevationList=page.locator('.group-elevations');
  await tapReadingIfNeeded(page,elevationList);
  assert.equal(await elevationList.locator('dt').count(),13);
  for(const [name,height] of Object.values(authored)){
    const row=elevationList.locator('div',{has:page.getByRole('link',{name,exact:true})});
    assert.equal(await row.locator('dd').textContent(),height);
  }
  await elevationList.getByRole('link',{name:'中山峰',exact:true}).click({timeout});
  await expectRoute(page,'gongga','zhongshan');
  await page.locator('.closeup-anchor').waitFor({state:'visible',timeout});
  await tapReadingIfNeeded(page,page.locator('.summit-elevation'));
  assert.equal(await page.locator('#ha-title').textContent(),'中山峰');
  assert.equal(await page.locator('.summit-elevation strong').textContent(),'6886 米');
  assert.equal(await page.locator('.summit-elevation a').getAttribute('href'),'https://www.zsbtv.com.cn/a/e/xw_content_232151.shtml');
  assert.equal(await page.locator('#ha-action').isVisible(),false);
  await showMap(page);
  await page.waitForFunction(()=>new URLSearchParams(location.hash.slice(1)).get('detail')==='1',null,{timeout});
  await returnToGroup(page, 'gongga');
  await expectRoute(page,'gongga');
  await page.waitForFunction(()=>!new URLSearchParams(location.hash.slice(1)).has('detail'),null,{timeout});

  // The existing directory finds a group-only peak by alias, without adding it to the default list.
  await openRoute(page, '#view=places');
  const search=page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-place-query');
  await search.waitFor({timeout});
  assert.equal(await page.locator('[data-directory-member=zhongshan]').count(),0);
  await search.fill('孙中山峰');
  const result=page.locator('[data-directory-member=zhongshan]');
  await result.click({timeout});
  await expectRoute(page,'gongga','zhongshan');
  await expectSelected(page,'zhongshan');

  // A direct peak link has no incoming bearing. Show the western face and
  // retain the finest tile, even with the wider frame around the summit.
  await openRoute(page,'#place=gongga');
  await page.waitForSelector('#ha-scene > canvas[data-core=core-gongga]',{timeout});
  const peak=await page.evaluate(()=>history.state.atlas.camera);
  assert.ok(Math.abs(Math.sin(peak.yaw)+1)<.000001);
  assert.equal(peak.zoom,144);
  assert.equal(peak.angle,31);
}

async function checkExpandedYading(page) {
  const extras=['牛奶海','五色海','珍珠海','洛绒牛场','冲古草甸','冲古寺'];
  await openRoute(page, '#group=yading');
  await ensureReady(page);
  const list=page.locator('.group-elevations');
  await tapReadingIfNeeded(page,list);
  assert.equal(await list.locator('dt').count(),9);
  for(const name of extras){
    const row=list.locator('div',{has:page.getByRole('link',{name,exact:true})});
    assert.match(await row.locator('dd').textContent(),/米$/);
  }
  await list.getByRole('link',{name:'牛奶海',exact:true}).click({timeout});
  await page.waitForFunction(()=>location.hash==='#place=milk'&&document.querySelector('#ha-scene > canvas').dataset.core==='core-milk',null,{timeout});
  await returnToGroup(page, 'yading');
  await expectRoute(page,'yading');
  // The altitude list remains a direct path to labels that overlap on narrow screens.
  await tapReadingIfNeeded(page,list);
  await list.getByRole('link',{name:'五色海',exact:true}).click({timeout});
  await page.waitForURL('**#place=yading-five-color',{timeout});
  const fifthLakeElevation=page.locator('.summit-elevation');
  await tapReadingIfNeeded(page,fifthLakeElevation);
  assert.match(await fifthLakeElevation.locator('strong').textContent(),/约 4530 米/);

  // The monastery does not require a new map mode or a duplicate catalogue entry.
  await openRoute(page, '#view=places');
  const query=page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-place-query');
  await query.fill('冲古寺',{timeout});
  await page.locator('[data-directory-member=chonggu-temple]').click({timeout});
  await expectRoute(page,'yading','chonggu-temple');
  await expectSelected(page,'chonggu-temple');
  const detail=page.locator('#ha-action');
  await tapReadingIfNeeded(page,detail);
  assert.equal(await page.locator('#ha-title').textContent(),'冲古寺');
  assert.equal(await detail.textContent(),'进入高清近景');
  const memberPose=await page.evaluate(()=>history.state.atlas.camera);
  await detail.click({timeout});
  await page.waitForFunction(()=>new URLSearchParams(location.hash.slice(1)).get('detail')==='1',null,{timeout});
  await page.waitForSelector('#ha-scene > canvas[data-core=core-chonggu-temple]',{timeout});
  const closeup=await page.evaluate(()=>history.state.atlas.camera);
  await page.locator('[data-place-group=yading]:visible').click({timeout});
  await expectRoute(page,'yading');
  await page.goBack({waitUntil:'commit',timeout});
  await expectRoute(page,'yading','chonggu-temple');
  await page.waitForSelector('#ha-scene > canvas[data-core=core-chonggu-temple]',{timeout});
  assert.deepEqual(await page.evaluate(()=>history.state.atlas.camera),closeup);
  await returnToGroup(page, 'yading', {memberName:'冲古寺'});
  await expectRoute(page,'yading','chonggu-temple');
  await page.waitForFunction(()=>!new URLSearchParams(location.hash.slice(1)).has('detail'),null,{timeout});
  assert.deepEqual(await page.evaluate(()=>history.state.atlas.camera),memberPose);
}

async function checkZesangla(page) {
  await openRoute(page, '#view=places&category=viewpoint');
  const result=page.locator('#hengduan-atlas:not([data-atlas-loading]) [data-directory-member=zesangla]');
  await result.waitFor({timeout});
  assert.match(await result.textContent(),/泽桑拉空中花园.*观景台/);
  await result.click({timeout});
  await expectRoute(page,'gongga','zesangla');
  await page.waitForFunction(()=>document.querySelector('#ha-scene').dataset.scenic==='true',null,{timeout});
  // The named site is a representative location; the target is still the real summit.
  await memberControl(page,'gongga').waitFor({timeout});
  const elevation=page.locator('.summit-elevation');
  await tapReadingIfNeeded(page,elevation);
  assert.equal(await page.locator('#ha-title').textContent(),'泽桑拉空中花园');
  assert.match(await elevation.locator('span').textContent(),/观景区参考点海拔/);
  assert.match(await elevation.locator('strong').textContent(),/约 4190 米/);
  const sources=page.locator('.group-references');
  await sources.locator('summary').click({timeout});
  assert.match(await sources.getByRole('link',{name:'观景区参考点',exact:true}).getAttribute('href'),/earth-search\.aws\.element84\.com/);
  await page.goBack({waitUntil:'commit',timeout});
  await page.waitForURL('**#view=places&category=viewpoint',{timeout});
  await result.waitFor({timeout});
}

async function checkSiguniangValleys(page){
  await openRoute(page, '#group=siguniang');
  await ensureReady(page);
  await expectRoute(page,'siguniang');
  const all=page.locator('.group-elevation-section h2');
  await tapReadingIfNeeded(page,all.first());
  assert.deepEqual(await all.allTextContents(),['四座山峰','三条沟谷']);
  const valleys=page.locator('.group-elevations[aria-label="三条沟谷地标与海拔"] dt a');
  assert.deepEqual(await valleys.allTextContents(),['双桥沟','长坪沟','海子沟']);
  await valleys.filter({hasText:'海子沟'}).click({timeout});
  await expectRoute(page,'siguniang','siguniang-haizi');
  const elevation=page.locator('.summit-elevation');
  await tapReadingIfNeeded(page,elevation);
  assert.match(await elevation.textContent(),/花海子湿地海拔/);
  await showMap(page);
  await page.waitForURL('**#group=siguniang&member=siguniang-haizi&detail=1',{timeout});
  await page.waitForFunction(()=>{
    const view=document.querySelector('#ha-scene canvas').dataset;
    return document.querySelector('#ha-map-kind').textContent==='高清卫星近景'&&
      view.imagery==='close-siguniang'&&view.core==='core-siguniang-haizi';
  },null,{timeout});
  await returnToGroup(page, 'siguniang');
  await expectRoute(page,'siguniang');
}

async function checkJiuzhai(page){
  await openRoute(page, '#view=places&category=site&q='+encodeURIComponent('九寨沟'));
  const directory=page.locator('.stop-list');
  const group=directory.locator('[data-directory-group=jiuzhai]');
  await group.waitFor({timeout});
  assert.equal(await directory.locator('button[data-place=jiuzhai]').count(),0,'Do not duplicate the park and its entrance');
  await group.click({timeout});
  await expectRoute(page,'jiuzhai');
  const reading=page.locator('.group-elevation-section').first();
  await tapReadingIfNeeded(page,reading);
  assert.deepEqual(await page.locator('.group-elevation-section h2').allTextContents(),['树正沟','诺日朗交汇处','日则沟','则查洼沟']);
  const labels=page.locator('.group-elevation-section dt a');
  assert.deepEqual(await labels.allTextContents(),travelGroups.jiuzhai.members.map(member=>member.label));
  await labels.filter({hasText:'五彩池'}).click({timeout});
  await expectRoute(page,'jiuzhai','jiuzhai-five-color');
  const elevation=page.locator('.summit-elevation');
  await tapReadingIfNeeded(page,elevation);
  assert.match(await elevation.textContent(),/湖泊图钉处海拔约 3020 米/);
  await showMap(page);
  await page.waitForURL('**#group=jiuzhai&member=jiuzhai-five-color&detail=1',{timeout});
  await page.waitForFunction(()=>document.querySelector('#ha-scene > canvas').dataset.core==='core-jiuzhai-five-color',null,{timeout});
  await returnToGroup(page, 'jiuzhai');
  await page.waitForURL('**#group=jiuzhai',{timeout});
  await tapReadingIfNeeded(page,reading);
  await labels.filter({hasText:'五花海'}).click({timeout});
  await page.waitForURL('**#place=five-flower-lake',{timeout});
  await page.goBack({waitUntil:'commit',timeout});
  await page.waitForURL('**#group=jiuzhai',{timeout});
  await reading.waitFor({timeout});
}

async function checkSaddle(page) {
  await openRoute(page, '#place=zheduo-pass');
  await ensureReady(page);
  const controls = page.getByRole('group', {name: '垭口地图视图'});
  const annotate = controls.getByRole('button', {name: '鞍部读图', exact: true});
  const satellite = controls.getByRole('button', {name: '仅看卫星', exact: true});
  const graphic = page.locator('.saddle-graphic');
  await annotate.waitFor({timeout});
  await graphic.waitFor({timeout});
  assert.equal(await annotate.getAttribute('aria-pressed'), 'true');
  for (const kind of ['a', 'pass', 'b']) {
    assert.equal(await graphic.locator('.saddle-marker[data-kind=' + kind + ']').count(), 1);
  }
  await graphic.locator('.saddle-marker[data-kind=pass] b').waitFor({timeout});
  for (const feature of ['.saddle-cross', '.saddle-ridge']) {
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

async function checkCompass(browser, viewport) {
  const bearing = page => page.locator('.compass i').evaluate(element=>parseFloat(element.style.transform.slice(7)));
  const horizontalBearing=page=>page.evaluate(()=>{
    const yaw=history.state.atlas.camera.yaw;
    return Math.atan2(Math.sin(yaw),Math.cos(yaw))*180/Math.PI;
  });
  const turnDistance=(a,b)=>Math.abs(Math.atan2(Math.sin((a-b)*Math.PI/180),Math.cos((a-b)*Math.PI/180))*180/Math.PI);
  for(const [hash,side] of [['#group=gongga&member=yaha',-1],['#group=siguniang',1],['#place=kawagebo',1]]){
    await withPage(browser, viewport, 'compass '+hash, async page => {
      await openRoute(page, hash);
      await ensureReady(page);
      const prior=await bearing(page);
      assert.equal(Math.sign(prior),side,hash+' placed north on the wrong side');
      assert.ok(turnDistance(prior,await horizontalBearing(page))<.02,hash+' north arrow disagrees with the horizontal meridian');
      const position=await page.evaluate(()=>history.state.atlas.camera);
      await page.getByRole('button',{name:'恢复正北',exact:true}).click({timeout});
      await page.waitForFunction(()=>document.querySelector('.compass i').style.transform==='rotate(0deg)',null,{timeout});
      await page.waitForFunction(()=>Math.abs(Math.sin(history.state.atlas.camera.yaw))<1e-6,null,{timeout});
      const reset=await page.evaluate(()=>history.state.atlas.camera);
      assert.ok(Math.cos(reset.yaw)>.99999,'Reset should look north, not south');
      for(const key of ['u','v','zoom']) assert.ok(Math.abs(position[key]-reset[key])<1e-5,'Reset changed '+key);
    });
  }
  if(viewport.width>=760) await withPage(browser, viewport, 'compass drag', async page => {
    await openRoute(page, '#group=siguniang');
    await ensureReady(page);
    const rect=await page.locator('#ha-scene > canvas').boundingBox();
    const x=rect.x+rect.width*.49,y=rect.y+rect.height*.37;
    const drag=async(dx,dy)=>{
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx,y+dy,{steps:6});
      await page.mouse.up();
    };
    const before=await bearing(page);
    const beforeTilt=await page.evaluate(()=>history.state.atlas.camera.angle);
    await drag(0,45);
    await page.waitForFunction(start=>Math.abs(history.state.atlas.camera.angle-start)>2,beforeTilt,{timeout});
    assert.ok(turnDistance(await bearing(page),before)<.02,'A vertical drag must not rotate the compass');
    await drag(65,0);
    const turned=await bearing(page);
    assert.ok(turned<before-4,'Dragging the terrain right should turn north counterclockwise');
    await drag(-65,0);
    assert.ok(turnDistance(await bearing(page),before)<.05,'Undoing the drag should restore the original bearing');
  });
}

async function checkFlatCompass(browser) {
  const page=await browser.newPage({viewport:{width:800,height:720},reducedMotion:'reduce'});
  try{
    await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:get.call(this,type,...args);
      };
    });
    await openRoute(page, '#group=gongga');
    await ensureReady(page);
    assert.equal(await page.locator('#ha-scene > canvas').getAttribute('data-mode'),'relief');
    assert.equal(await page.locator('.compass i').evaluate(element=>element.style.transform),'rotate(0deg)');
  }finally{await page.close();}
}

async function checkPeakReading(page) {
  await openRoute(page, '#group=siguniang&member=siguniang-san');
  await ensureReady(page);
  await expectRoute(page,'siguniang','siguniang-san');
  for (const id of ['siguniang-er','siguniang-san','siguniang-yaomei']) {
    await memberControl(page,id).waitFor({timeout});
  }
  const elevation=page.locator('#ha-place-facts .summit-elevation');
  await tapReadingIfNeeded(page,elevation);
  assert.equal(await page.locator('#ha-title').textContent(),'三峰');
  assert.equal(await elevation.locator('strong').textContent(),'5355 米');
  assert.match(await elevation.locator('a').getAttribute('href'),/sgnsgeopark/);
  const description=page.locator('#ha-description');
  assert.match(await description.textContent(),/三峰和北面的幺妹峰.*鞍部.*峰顶直线相距约\s*2\.9\s*公里/);
  assert.ok(await elevation.evaluate(node=>Boolean(node.compareDocumentPosition(document.querySelector('#ha-description'))&Node.DOCUMENT_POSITION_FOLLOWING)),
    'A landmark’s elevation must come before the explanation');
  assert.doesNotMatch(await page.locator('#ha-reading-panel').innerText(),/暂不在地图|未核对|本站不提供/);

  const sources=page.locator('#ha-knowledge .group-references');
  assert.equal(await sources.count(),1,'Consolidate group and member sources');
  assert.equal(await sources.locator('a').first().isVisible(),false,'Sources should not compete with the reading');
  await sources.locator('summary').click({timeout});
  assert.ok(await sources.getByRole('link',{name:'三峰资料'}).isVisible(),'Sources should remain accessible');
  await showMap(page);
  await memberControl(page,'siguniang-er').click({timeout});
  await expectRoute(page,'siguniang','siguniang-er');
  await tapReadingIfNeeded(page,description);
  assert.match(await description.textContent(),/二峰.*石英岩和石英砂岩.*北边紧邻的三峰.*以花岗岩为主/);
  await openRoute(page, '#group=siguniang');
  await ensureReady(page);
  const summary=page.locator('.group-elevations[aria-label="四座山峰地标与海拔"]');
  await tapReadingIfNeeded(page,summary);
  assert.deepEqual(await summary.locator('dd').allTextContents(),['5025 米','5276 米','5355 米','6247.8 米']);

}

async function loadYahaSightline(page) {
  const hash = '#group=gongga&member=yaha';
  const start = Date.now();
  await openRoute(page, hash);
  // The button can appear over a provisional regional surface. Wait for its
  // actual terrain, satellite view and camera before dispatching the first tap.
  await page.waitForFunction(hash => {
    const scene = document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene');
    const canvas = scene?.querySelector(':scope > canvas');
    const bounds = canvas?.getBoundingClientRect();
    const marker = scene?.querySelector('[data-group-marker=yaha]');
    const snapshot = history.state?.atlas;
    return location.hash === hash && snapshot?.route === hash && scene?.dataset.group === 'gongga' &&
      scene.dataset.groupMember === 'yaha' && bounds?.width > 0 && bounds.height > 0 &&
      scene.dataset.scenic === 'true' && canvas.dataset.terrain === 'close-gongga-group' &&
      canvas.dataset.imagery === 'close-gongga-group' && canvas.dataset.modelBlend === '0.000' &&
      canvas.dataset.cameraZoom === snapshot.camera.zoom.toFixed(3) &&
      canvas.dataset.cameraPitch === snapshot.camera.angle.toFixed(3) &&
      getComputedStyle(canvas).visibility === 'visible' &&
      marker?.getAttribute('aria-pressed') === 'true' && marker.title.includes('查看观景点') &&
      marker.getClientRects().length > 0;
  }, hash, {polling: 120, timeout: coldNavigationTimeout});
  console.log('Yaha cold sightline ready in', Date.now() - start, 'ms');
}

async function openYahaDetail(page, mobile) {
  const route = '#place=yaha-pass&view=photo';
  // A frozen renderer may stop replying even to the failure snapshot.
  // Keep these reads bounded on the Node side and preserve the initial error.
  async function readTrace(read, limit = timeout) {
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('Yaha trace timed out after '+limit+' ms')), limit);
    });
    try { return await Promise.race([page.evaluate(read), deadline]); }
    finally { clearTimeout(timer); }
  }
  const errors = [];
  const onError = error => errors.push(error.message);
  page.on('pageerror', onError);
  let phase = 'cold marker actionability';
  const start = Date.now();
  try {
    const marker = page.locator('[data-group-marker=yaha]');
    // Playwright may wait several cold frames for the button to settle before
    // dispatching input. Time the real pointer separately, including touch-up.
    await marker.evaluate(button => {
      const input = window.yahaInput = {events: []};
      const controller = new AbortController();
      window.endYahaTrace = () => controller.abort();
      // Count through the first HD frame. A second pointer can land on the
      // map after the marker vanishes, so listen above the changing layers.
      for (const type of ['pointerdown','pointerup','click']) {
        document.addEventListener(type, event => {
          if (!event.isTrusted && !button.contains(event.target)) return;
          input.events.push(event.isTrusted ? event.type : 'synthetic '+event.type);
          if (event.type === 'pointerdown') {
            input.start ??= event.timeStamp;
            input.down = performance.now();
          }
          if (event.type === 'pointerup') input.up = performance.now();
        }, {capture: true, signal: controller.signal});
      }
      button.addEventListener('click', event => {
        if (event.isTrusted) {
          input.route = location.hash;
          input.elapsed = performance.now() - input.start;
        }
      }, {signal: controller.signal});
    });
    await marker[mobile ? 'tap' : 'click']({timeout: coldNavigationTimeout});
    phase = 'one-click navigation';
    const input = await readTrace(() => window.yahaInput);
    assert.equal(input.route, route, 'One trusted click must open Yaha');
    assert.ok(input.elapsed >= 0 && input.elapsed <= timeout, 'Yaha input to route: '+input.elapsed+' ms');
    await page.waitForURL(url => url.hash === route, {timeout, waitUntil: 'commit'});
    const navigated = Date.now();
    phase = 'first HD frame';
    await page.waitForFunction(hash => location.hash === hash &&
      document.querySelector('#ha-scene > canvas')?.dataset.core === 'core-yaha-pass',
      route, {polling: 120, timeout: coldNavigationTimeout});
    assert.deepEqual(await readTrace(() => window.yahaInput.events),
      ['pointerdown','pointerup','click'], 'Expected a single trusted Yaha interaction');
    assert.deepEqual(errors, [], 'Unexpected application errors entering Yaha');
    console.log('Yaha input to route', Math.round(input.elapsed), 'ms, action including preparation',
      navigated - start, 'ms, then HD', Date.now() - navigated, 'ms');
  } catch (error) {
    const rendered = await readTrace(() => ({
      route: location.hash, input: window.yahaInput, canvas: {...document.querySelector('#ha-scene > canvas')?.dataset},
    }), 2000).catch(() => null);
    console.error('Yaha detail failed at', phase, {rendered, errors});
    throw error;
  } finally {
    await readTrace(() => window.endYahaTrace?.(), 2000).catch(() => {});
    page.off('pageerror', onError);
  }
}

async function checkMarkerReturn(browser, viewport, slow=false) {
  const mobile = viewport.width < 760;
  const page = await browser.newPage({viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'no-preference'});
  try {
    await loadYahaSightline(page);
    // Use the map's rendered readout to verify the final pose, not history alone.
    const readPose = () => page.evaluate(() => [
      document.querySelector('#ha-reading').textContent,
      document.querySelector('.compass i').style.transform,
    ]);
    const expected = await readPose();
    const pitch=Number(await page.locator('#ha-scene > canvas').getAttribute('data-camera-pitch') ?? NaN);
    assert.ok(Number.isFinite(pitch)&&pitch<=30,'Yaha should first open along the view towards Gongga: '+pitch);
    const savedPitch=await page.evaluate(()=>history.state.atlas.camera.angle);
    assert.ok(Math.abs(savedPitch-pitch)<.01,'Yaha settled camera and history differ: '+pitch+' vs '+savedPitch);
    // Yaha has already been focused; the next marker tap should open its detail.
    await openYahaDetail(page, mobile);
    const initial = await readPose();
    assert.equal(initial[1], expected[1], 'A close-up opened from the group must keep the current heading');
    assert.notDeepEqual(initial, expected, 'Landmark detail must have a distinct camera');
    await page.evaluate(() => {
      const scene = document.querySelector('#ha-scene');
      const canvas = scene.querySelector('canvas');
      const readout = scene.querySelector('#ha-reading');
      const compass = document.querySelector('.compass i');
      window.returnSamples = [];
      const motion = window.returnMotion = {zoom: Number(canvas.dataset.cameraZoom), last: 0};
      const observer = new MutationObserver(() => {
        if (scene.dataset.group !== 'gongga') return;
        const sample = [readout.textContent, compass.style.transform, canvas.dataset.core,
          canvas.dataset.cameraZoom, canvas.dataset.cameraPitch];
        const last = window.returnSamples.at(-1);
        if (last && sample.every((value,i)=>last[i]===value)) return;
        window.returnSamples.push(sample);
        const zoom = Number(canvas.dataset.cameraZoom);
        if (zoom < motion.zoom) {
          motion.zoom = zoom;
          motion.last = performance.now();
        }
      });
      observer.observe(scene, {attributes: true, attributeFilter: ['data-group']});
      observer.observe(canvas, {attributes: true, attributeFilter: ['data-core', 'data-camera-zoom', 'data-camera-pitch']});
      observer.observe(readout, {childList: true});
      observer.observe(compass, {attributes: true, attributeFilter: ['style']});
    });
    if(slow) await page.evaluate(()=>{
      const request=window.requestAnimationFrame.bind(window);
      const cancel=window.cancelAnimationFrame.bind(window);
      const pending=new Map();
      window.requestAnimationFrame=callback=>{
        const id=request(()=>{
          pending.set(id,setTimeout(()=>{pending.delete(id);callback(performance.now());},850));
        });
        return id;
      };
      window.cancelAnimationFrame=id=>{
        clearTimeout(pending.get(id));pending.delete(id);cancel(id);
      };
    });
    await returnToGroup(page, 'gongga', {memberName:'雅哈垭口', touch:mobile});
    await expectRoute(page, 'gongga', 'yaha');
    // Keep the 20 s stall limit. A long, visibly advancing pullback can span
    // several such intervals on software WebGL. Repainting cannot renew it.
    const start = await page.evaluate(() => performance.now());
    await page.waitForFunction(({expected, start, idle}) => {
      const scene = document.querySelector('#ha-scene');
      if (performance.now() - Math.max(start, window.returnMotion.last) > idle) {
        throw new Error('Yaha return stalled: '+JSON.stringify(window.returnSamples.slice(-6)));
      }
      return location.hash === '#group=gongga&member=yaha' &&
        scene.querySelector('canvas').dataset.core === '' &&
        scene.querySelector('#ha-reading').textContent === expected[0] &&
        document.querySelector('.compass i').style.transform === expected[1];
    }, {expected, start, idle: timeout}, {polling: 150, timeout: coldNavigationTimeout}).catch(async error => {
      const rendered = await page.evaluate(() => {
        const scene = document.querySelector('#ha-scene');
        return {route: location.hash, core: scene?.querySelector('canvas')?.dataset.core,
          readout: scene?.querySelector('#ha-reading')?.textContent,
          bearing: document.querySelector('.compass i')?.style.transform,
          samples: window.returnSamples?.slice(-6)};
      }).catch(() => null);
      console.error('Yaha return did not settle', JSON.stringify({expected, rendered}));
      throw error;
    });
    assert.equal(new URL(page.url()).hash, '#group=gongga&member=yaha');
    const samples = await page.evaluate(() => window.returnSamples);
    assert.ok(samples.some(([readout, bearing, core]) =>
      core === 'core-yaha-pass' && (readout !== expected[0] || bearing !== expected[1])),
      'Early pullback should retain the outgoing HD tile: '+JSON.stringify(samples));
    const poses = new Set(samples.map(([readout,bearing,,zoom,pitch])=>JSON.stringify([readout,bearing,zoom,pitch])));
    assert.ok(poses.size >= 3, 'No intermediate camera poses during return: '+JSON.stringify(samples));
  } finally {
    await page.close();
  }
}

async function checkFreshMarkerLink(browser, viewport) {
  const mobile = viewport.width < 760;
  const page = await browser.newPage({viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'no-preference'});
  // A cold document load gets its own deadline; interaction timeouts stay unchanged.
  try {
    await loadYahaSightline(page);
    await openYahaDetail(page, mobile);
  } finally {
    await page.close();
  }
}

async function withPage(browser, viewport, label, run) {
  const mobile = viewport.width < 760;
  const page = await browser.newPage({viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => {
    if (!page.isClosed() && request.failure()?.errorText !== 'net::ERR_ABORTED') {
      console.error('Request failed', new URL(request.url()).pathname, request.failure()?.errorText);
    }
  });
  try {
    console.log('Checking ' + label + ' at ' + viewport.width + ' px');
    await run(page);
    assert.deepEqual(errors, [], 'Unexpected application errors in ' + label);
  } catch (error) {
    console.error('Browser failure in ' + label, page.url(), errors);
    throw error;
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await launchAtlasBrowser();
  try {
    const viewports = [];
    if (device !== 'desktop') viewports.push({width: 320, height: 700});
    if (device !== 'mobile') viewports.push({width: 1378, height: 950});
    for (const viewport of viewports) {
      const mobile = viewport.width < 760;
      if (section === 'all' || section === 'links') {
        for (const [id, [member, place]] of Object.entries(linkedMembers)) {
          await withPage(browser, viewport, 'group ' + id, page => checkGroup(page, id, member, place, mobile && id === 'yala'));
        }
      }
      if (section === 'links') continue;
      if (section !== 'marker' && section !== 'marker-normal') {
        await checkCompass(browser, viewport);
        for (const check of [checkPeakReading, checkGroupSearch, checkDirectoryRowLayout,
          checkSingleDirectorySearch, checkExpandedGongga, checkExpandedYading, checkSiguniangValleys,
          checkJiuzhai, checkZesangla, checkSaddle]) {
          await withPage(browser, viewport, check.name, check);
        }
      }
      if (section === 'controls') continue;
      const markerViewport = mobile ? {width: 390, height: 844} : viewport;
      // The standalone mobile marker test includes the 850 ms/frame delay.
      // marker-normal isolates the same two cold starts used by mobile all.
      const slow = section === 'marker' && mobile;
      console.log('Checking Yaha marker at', markerViewport.width, 'px,', slow ? '850 ms/frame delay on return' : 'normal return');
      await checkMarkerReturn(browser, markerViewport, slow);
      console.log('Verified marker focus, detail and animated camera return at ' + markerViewport.width + ' px');
      await checkFreshMarkerLink(browser, markerViewport);
      console.log('Verified cold focused Yaha link opens detail in one tap at ' + markerViewport.width + ' px');
    }
    if (['all', 'details', 'controls'].includes(section) && device !== 'mobile') await checkFlatCompass(browser);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
