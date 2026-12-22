// node scripts/smoke-locator-neighbors.cjs URL [desktop|mobile|both]
// URL can be the web build or a file:// URL for the offline page.
const assert=require('node:assert/strict');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');

const offline=require('node:url').pathToFileURL(require('node:path').resolve('dist/index.html')).href;
const [base=offline,device='both']=process.argv.slice(2);
const widths={desktop:[1378],mobile:[390],both:[1378,390]};
assert.ok(Object.hasOwn(widths,device),'Unknown device '+device);

const neighborSelector='[data-locator-neighbor]';
const focusSelector='.locator-focus[aria-current=location]';
const jiuzhaiMembers=new Set(['jiuzhai-panda','jiuzhai-pearl-shoal','jiuzhai-mirror','jiuzhai-five-color']);

function waitForMap(page,{id,regional=false,group=null}){
  return page.waitForFunction(({id,regional,group})=>{
    const scene=document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene');
    const canvas=scene?.querySelector(':scope > canvas')?.dataset;
    const saved=history.state?.atlas;
    const route=new URLSearchParams(location.hash.slice(1));
    const destination=group?route.get('group')===group&&route.get('member')===id&&route.get('detail')==='1':route.get('place')===id;
    return destination&&saved?.route===location.hash&&Boolean(saved.map.placeContext)===regional&&
      scene?.dataset.placeScope===(regional?'region':'local')&&canvas?.mode==='webgl'&&
      canvas.modelBlend===(regional?'1.000':'0.000')&&(regional||canvas.imagery?.startsWith('close-'))&&
      canvas.cameraZoom===saved.camera.zoom.toFixed(3)&&canvas.cameraPitch===saved.camera.angle.toFixed(3);
  },{id,regional,group},{polling:100});
}

async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const scene=page.locator('#ha-scene');
  const toggle=page.locator('.place-locator');
  const markers=scene.locator(neighborSelector+':visible');
  const press=target=>mobile?target.tap():target.click();
  const pose=()=>page.evaluate(()=>history.state.atlas.camera);
  const capture=name=>process.env.ATLAS_SCREENSHOTS&&page.screenshot({path:`dist/test-neighbors/${width}-${name}.png`});

  async function readNeighbors(origin,name){
    await scene.locator('.closeup-anchor').waitFor();
    const focus=scene.locator(focusSelector);
    await focus.waitFor();
    assert.equal(await focus.count(),1,origin+' should have one visible focus label');
    assert.ok((await focus.innerText()).includes(name),origin+' has the wrong focus label');
    await markers.first().waitFor();
    const visible=await markers.evaluateAll((nodes,focusSelector)=>{
      const scene=nodes[0].closest('#ha-scene');
      const map=scene.querySelector(':scope > canvas').getBoundingClientRect();
      const focusBoxes=['.closeup-anchor',focusSelector].map(selector=>scene.querySelector(selector).getBoundingClientRect());
      const labels=nodes.map(node=>node.getBoundingClientRect());
      const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
      return nodes.map((node,i)=>{
        const label=labels[i];
        const x=label.x+label.width/2,y=label.y+label.height/2;
        return {id:node.dataset.locatorNeighbor,hasDistance:/直线.*[0-9].*(?:公里|米)/.test(node.innerText),
          withinMap:label.left>=map.left&&label.right<=map.right&&label.top>=map.top&&label.bottom<=map.bottom,
          reachable:x>map.left&&x<map.right&&y>map.top&&y<map.bottom&&
          node.contains(document.elementFromPoint(x,y)),
          coversFocus:focusBoxes.some(box=>overlaps(label,box)),
          overlapsNeighbor:labels.some((other,j)=>j!==i&&overlaps(label,other))};
      });
    },focusSelector);
    assert.ok(visible.length>=2&&visible.length<=3,origin+' should have two or three nearby map entries');
    const ids=visible.map(marker=>marker.id);
    assert.equal(new Set(ids).size,ids.length,origin+' has duplicate entries');
    assert.ok(!ids.includes(origin)&&(origin!=='five-flower-lake'||!ids.includes('five-flower')),origin+' reappears as a neighbor');
    for(const marker of visible){
      assert.ok(marker.withinMap,marker.id+' extends outside the map');
      assert.ok(marker.hasDistance,marker.id+' should report straight distance');
      assert.ok(marker.reachable,origin+' has an obscured neighbor '+marker.id);
      assert.ok(!marker.coversFocus,marker.id+' overlaps the focal landmark');
      assert.ok(!marker.overlapsNeighbor,marker.id+' overlaps another neighbor');
    }
    return ids;
  }

  try{
    for(const [id,fullName] of [['five-flower-lake','九寨沟 · 五花海'],['lugu','泸沽湖']]){
      const name=fullName.split(' · ').at(-1);
      await page.goto(new URL('#place='+id,base).href,{waitUntil:'domcontentloaded'});
      await waitForMap(page,{id});
      assert.equal(await markers.count(),0,'Neighbors in the original satellite view');
      const localPose=await pose();
      const localLabel=await toggle.getAttribute('aria-label');
      assert.equal(localLabel,'查看全局位置：'+fullName);
      const regionalLabel='飞回卫星近景：'+fullName;
      await press(toggle);
      await waitForMap(page,{id,regional:true});
      const regionalPose=await pose();
      assert.equal(await toggle.getAttribute('aria-label'),regionalLabel);
      const ids=await readNeighbors(id,name);
      await capture(id+'-regional');

      const group=id==='five-flower-lake'?'jiuzhai':null;
      const next=group?ids.find(candidate=>jiuzhaiMembers.has(candidate)):ids[0];
      assert.ok(next,'The Jiuzhai map should offer a grouped landmark');
      await press(scene.locator(`[data-locator-neighbor="${next}"]:visible`));
      await waitForMap(page,{id:next,group});
      assert.equal(await markers.count(),0,'Neighbors in the destination satellite view');

      const back=page.locator('[data-primary-back]:visible');
      assert.equal(await back.getAttribute('aria-label'),'回'+name);
      await press(back);
      await waitForMap(page,{id,regional:true});
      assert.deepEqual(await readNeighbors(id,name),ids,'Back should restore the same nearby entries');
      assert.deepEqual(await pose(),regionalPose,'Back should restore the regional camera');
      assert.equal(await toggle.getAttribute('aria-label'),regionalLabel);
      await capture(id+'-back');

      await press(toggle);
      await waitForMap(page,{id});
      assert.equal(await toggle.getAttribute('aria-label'),localLabel);
      assert.equal(await markers.count(),0,'Neighbors after returning to the original satellite view');
      assert.deepEqual(await pose(),localPose,'Return to satellite should restore the original close-up camera');
      console.log(width,id,'→',next,'→',id,`(${ids.length} nearby entries)`);
    }
    if(mobile){
      // Small type is not a substitute for leaving room on either side of the pin.
      await page.setViewportSize({width:320,height:700});
      await page.goto(new URL('#place=diexi',base).href);
      const enlarged=await page.addStyleTag({content:'html{font-size:200%!important}'});
      await waitForMap(page,{id:'diexi'});
      await press(toggle);
      await waitForMap(page,{id:'diexi',regional:true});
      await readNeighbors('diexi','叠溪海子');
      await capture('narrow');
      // Both nearby names need room even when they cannot fit side by side.
      await page.goto(new URL('#place=maerke-pass',base).href);
      await waitForMap(page,{id:'maerke-pass'});
      await press(toggle);
      await waitForMap(page,{id:'maerke-pass',regional:true});
      await readNeighbors('maerke-pass','玛尔可垭口');
      await capture('long-names');
      await enlarged.evaluate(style=>style.remove());

      // The lake is beyond the northern edge of the principal regional DEM.
      await page.setViewportSize({width:844,height:390});
      const group='sanjiangyuan',id='zhaling';
      await page.goto(new URL('#group='+group+'&member='+id+'&detail=1',base).href);
      await waitForMap(page,{id,group});
      await press(toggle);
      await waitForMap(page,{id,group,regional:true});
      const ids=await readNeighbors(id,'扎陵湖');
      assert.ok(ids.includes('eling'));
      await capture('landscape');
      await press(scene.locator('[data-locator-neighbor=eling]'));
      await waitForMap(page,{id:'eling',group});
      await press(page.locator('[data-primary-back]:visible'));
      await waitForMap(page,{id,group,regional:true});
      assert.deepEqual(await readNeighbors(id,'扎陵湖'),ids);
      console.log('320px enlarged labels and 844px headwaters round trip passed');
    }
    assert.deepEqual(errors,[]);
  }finally{
    await page.close();
  }
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    for(const width of widths[device]) await check(browser,width);
  }finally{
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1});
