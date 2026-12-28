// node scripts/smoke-settlement-routes.cjs [local atlas URL] [--lixiao]
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {runInNewContext}=require('node:vm');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {openFullTrail}=require('./check-interaction.cjs');

const args=process.argv.slice(2);
const fullRoad=args.includes('--lixiao');
const base=args.find(arg=>arg!=='--lixiao')||pathToFileURL(resolve('dist/index.html')).href;
const read=file=>readFileSync(resolve(__dirname,'..',file),'utf8');
const {travelTrails,travelGroups,catalogAdditions,closeupForPlace}=runInNewContext([
  read('content/exploration-trails.js'),read('content/travel-groups.js'),
  read('content/extra-landmarks.js'),read('data/terrain/closeup-index.js'),
  '({travelTrails,travelGroups,catalogAdditions,closeupForPlace})'
].join('\n'));
const expected='lixiao diexi-upper-bank diexi-banks baila-valley shuimo-valley jiaduo riwoche-town sangduo-valley eluozhen-bend chenggan zhubalong zongla yezhi-valley zagunao chola-crossing baima-roads dulong-tunnel lugu-south lugu-grass lugu-houlong lugu-north lige-bay danba-valley xiaojin-valley songpan-valley zoige baizha-valley gangtuo-valley gangtuo-crossing midui-valley palung-valley dulong-valley jianchuan shaxi xizhou-shore heqing-basin dege-valley litang-basin cuopu chenduo-valley yushu-valley karuo-valley mangkang-valley yuqu banda-valley rawok yanjing lijiang-basin hutiao-villages sanba jiantang nixi-valley benzilan-valley deqin-valley cizhong-valley pihe-valley fugong-valley shiyueliang-valley bing-villages'.split(' ');
const routes=['理小路','叠溪与松坪沟','囊谦至昌都','巴塘至芒康','茨中至康普','汶川至理县','泸沽湖环湖','丹巴至小金','松潘至若尔盖','香达至尕尔寺','江达至德格','然乌至波密','贡山至独龙江','剑川至沙溪','喜洲至周城','鹤庆坝','道孚至德格','理塘至巴塘','理塘至亚丁','三江源水系','玉树河谷','藏东','丽江至德钦','怒江峡谷'].map(title=>{
  const trail=travelTrails.find(t=>t.title===title);
  assert.ok(trail,'Missing trail '+title);
  const stops=[...trail.stops.keys()];
  const ids=stops.map(key=>key.replace(/^group:/,''));
  const groups=stops.filter(key=>key.startsWith('group:')).map(key=>key.slice(6));
  assert.ok(groups.length,title+' has no groups');
  return {title,ids,groups};
});
assert.deepEqual(new Set(routes.flatMap(t=>t.groups).filter(id=>expected.includes(id))),new Set(expected));

function readMarkers(nodes){
  return nodes.map(button=>{
    const r=button.getBoundingClientRect();
    return {id:button.dataset.groupMarker,reachable:!!r.width&&button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
  });
}

// Aim at the actual projected ground point. Both fingers (or the wheel)
// must start on terrain, away from the neighbouring name buttons.
async function zoomAt(page,mobile,point){
  const {x,y,dx,dy}=await page.locator('#ha-scene>canvas').evaluate((canvas,{point,mobile})=>{
    const box=canvas.getBoundingClientRect();
    for(const offset of [0,-8,8,-18,18,-32,32]){
      for(const [dx,dy] of mobile?[[20,0],[0,20],[15,15],[15,-15]]:[[0,0]]){
        const x=Math.round(box.left+point[0]),y=Math.round(box.top+point[1]+offset);
        if([-1,1].every(k=>document.elementFromPoint(x+k*dx,y+k*dy)===canvas))return {x,y,dx,dy};
      }
    }
    throw Error('No map gesture near '+point);
  },{point,mobile});
  if(mobile){
    const session=await page.context().newCDPSession(page);
    const send=(type,k)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:k?
      [-1,1].map((s,id)=>({id:id+1,x:x+s*k*dx,y:y+s*k*dy})):[]});
    try{
      await send('touchStart',1);
      for(let n=1;n<=5;n++)await send('touchMove',1+n*.3);
      await send('touchEnd');
    }finally{await session.detach()}
  }else{
    await page.mouse.move(x,y);
    await page.mouse.wheel(0,-1750);
  }
}

async function check(browser,width,height){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[],visited=new Set();
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(25000);
  const press=locator=>mobile?locator.tap():locator.click();
  const dialog=page.locator('#atlas-explore'),input=dialog.locator('input');
  const rows=dialog.locator('[data-destination]'),back=page.locator('button[data-primary-back]:visible');
  const destinations=()=>rows.evaluateAll(nodes=>nodes.map(node=>node.dataset.destination));
  const overlay=page.locator('#ha-scene .group-overlay');
  const markers=()=>overlay.locator('[data-group-marker]').evaluateAll(readMarkers);
  const lines=()=>overlay.locator('path.group-road,path.group-old-road,path.group-tunnel').evaluateAll(paths=>paths
    .filter(p=>p.checkVisibility({opacityProperty:true,visibilityProperty:true})&&p.getAttribute('d')&&p.getTotalLength()>0)
    .map(p=>p.getAttribute('class')+(getComputedStyle(p).strokeDasharray!=='none'?' dashed':'')));
  async function globalView(route,depth){
    await press(page.locator('[data-locator-scale=region]:visible'));
    await page.waitForFunction(()=>{
      const scene=document.querySelector('#ha-scene'),map=scene.querySelector('canvas').dataset;
      return scene.dataset.placeScope==='region'&&scene.dataset.model==='true'&&map.terrain==='regional'&&
        map.mode==='webgl'&&map.modelBlend==='1.000'&&!map.imagery&&!map.core&&!map.rimImagery&&!map.stationImagery;
    });
    assert.deepEqual(await page.evaluate(()=>[location.hash,history.state.atlas.route,history.state.atlas.depth]),[route,route,depth]);
    assert.deepEqual(await lines(),[],route+' leaked route lines in global view');
    assert.ok(await overlay.isHidden(),route+' leaked satellite markers in global view');
    await press(page.locator('[data-locator-scale=local]:visible'));
    console.log(width,route,'global terrain without local lines');
  }
  async function scene(route,area,core,depth){
    await page.waitForFunction(({route,area,core})=>{
      const state=history.state?.atlas,scene=document.querySelector('#ha-scene');
      const map=scene.querySelector(':scope>canvas').dataset;
      return location.hash===route&&state?.route===route&&scene.dataset.placeScope==='local'&&
        map.mode==='webgl'&&map.imagery===area&&map.core===core&&map.modelBlend==='0.000'&&
        map.cameraZoom===state.camera.zoom.toFixed(3);
    },{route,area,core},{polling:100}).catch(async error=>{
      const actual=await page.evaluate(()=>[location.hash,{...document.querySelector('#ha-scene>canvas').dataset}]);
      console.error(width,'expected',route,area,core,'got',actual);
      throw error;
    });
    const pose=await page.evaluate(()=>({depth:history.state.atlas.depth,camera:history.state.atlas.camera}));
    assert.equal(pose.depth,depth,route+' history depth');
    // A previous group's SVG can remain attached while its overlay is hidden.
    const old=['#group=chola-crossing','#group=baima-roads'].includes(route);
    const road=old||['#group=lixiao','#group=dulong-tunnel'].includes(route);
    assert.deepEqual(await lines(),road?['group-road','group-road',...(old?['group-old-road']:[]),'group-tunnel dashed']:[],route+' route lines');
    return pose.camera;
  }
  async function visit(id,title,groups){
    const group=travelGroups[id],ids=Array.from(group.members,item=>item.id);
    const row=dialog.locator('[data-destination="'+id+'"]');
    await row.scrollIntoViewIfNeeded();
    const scroll=()=>dialog.locator('.explore-scroll').evaluate(el=>el.scrollTop);
    const position=await scroll();
    await press(row);
    const overview=()=>scene('#group='+id,group.area,group.overviewCore||'',2);
    const camera=await overview();
    if(group.overviewCore){
      assert.ok(camera.zoom>=144&&camera.zoom<=340,id+' must fully reveal the common 10 m image');
      assert.equal(group.overviewCore,'core-'+(catalogAdditions[ids[0]]?.sharedCore||ids[0]));
      const legend=await page.locator('#ha-grid').textContent();
      assert.match(legend,/群景 · 网格约 30 米 · 影像约 10 米/,id+' group legend');
      await globalView('#group='+id,2);
      assert.deepEqual(await overview(),camera,id+' after global map');
    }else assert.ok(camera.zoom<=108,id+' starts beyond the renderer limit and cannot restore its initial zoom');
    await overlay.waitFor();
    const initial=await markers();
    assert.deepEqual(initial.map(m=>m.id),ids,id+' map markers');
    const list=page.locator('.group-elevations [data-group-select]');
    assert.deepEqual(await list.evaluateAll(nodes=>nodes.map(n=>n.dataset.groupSelect)),ids,id+' reading links');
    const visible=initial.filter(m=>m.reachable).map(m=>m.id);
    assert.ok(visible.length,id+' has no reachable markers');
    if(group.overviewCore)assert.deepEqual(visible,ids,id+' common view must show all labels');
    const missing=ids.filter(key=>!visible.includes(key));
    const dots=await overlay.locator('path[stroke-linecap=round]').evaluateAll(paths=>
      paths.reduce((n,p)=>n+(p.getAttribute('d')?.match(/M/g)?.length||0),0));
    const spread=group.members.some(m=>m.overviewPriority);
    console.log(width,id,'labels',visible.length+'/'+ids.length,'unreachable',missing.join(',')||'-','dots',spread?dots+'/'+ids.length:'n/a');
    if(spread)assert.equal(dots,ids.length,id+' ground points');
    // Cover shared imagery even if the smaller village label yielded to a neighbour.
    const choices=group.members.filter(m=>m.place&&closeupForPlace[m.place]&&!m.target&&m.kind!=='pass');
    const sample=choices.find(m=>catalogAdditions[m.place]?.sharedCore)||choices.find(m=>visible.includes(m.id))||choices[0];
    assert.ok(sample,id+' has no place with a close-up');
    const road=fullRoad&&id==='lixiao';
    const listStops=['zhuangfang','leishenwang','daerpu'];
    if(road){
      // The trail also offers a side trip into Bipeng Valley at its turnoff.
      const main='erdaoqiao sinanda bipeng-gate zhuangfang liangtaigou leishenwang lixiao-east lixiao-west daerpu xianghua jiesi daba chenmazi'.split(' ');
      assert.deepEqual(ids,main,'Lixiao road members');
      assert.deepEqual(routes.find(t=>t.title===title).ids.filter(key=>main.includes(key)),main,'Lixiao main road order');
      await globalView('#group=lixiao',2);
      assert.deepEqual(await overview(),camera,'group scale restore');
    }
    for(const member of road?group.members:[sample]){
      const {place}=member,core='core-'+(catalogAdditions[place]?.sharedCore||place);
      const fromList=!visible.includes(member.id)||road&&listStops.includes(member.id);
      if(fromList){
        if(mobile)await press(page.locator('button[data-mobile-view=reading]'));
        await press(list.nth(ids.indexOf(member.id)));
      }else await press(overlay.locator('[data-group-marker="'+member.id+'"]'));
      const detail=()=>scene('#place='+place,closeupForPlace[place],core,3);
      const local=await detail();
      console.log(width,place,core,fromList?'list':'marker');
      if(road&&['lixiao-east','lixiao-west'].includes(place))assert.equal(local.angle,62,place+' valley framing');
      if(road&&place==='lixiao-east'){
        await globalView('#place='+place,3);
        assert.deepEqual(await detail(),local,place+' scale restore');
      }
      await press(back);
      if(mobile&&fromList){
        // Back restores the full-screen list. Reopen its map to check the camera.
        await page.locator('#ha-map-view[data-mobile-view=reading] .group-elevations [data-group-select="'+member.id+'"]').waitFor();
        await press(page.locator('button[data-mobile-view=map]'));
      }
      assert.deepEqual(await overview(),camera,id+' return camera');
      assert.equal(await page.locator('.group-elevations [data-last-visited]').getAttribute('data-group-select'),member.id);
    }
    if(road){
      for(const key of missing){
        // Start every gesture in the original group framing.
        await press(back);
        await press(row);
        let zoom=(await overview()).zoom;
        const points=await overlay.locator('path[stroke-linecap=round]').evaluate(p=>
          p.getAttribute('d').split('M').slice(1).map(s=>s.split('h')[0].split(' ').map(Number)));
        assert.equal(points.length,ids.length);
        let found=false;
        for(let step=0;step<4&&!found&&zoom<107;step++){
          await zoomAt(page,mobile,points[ids.indexOf(key)]);
          await page.waitForFunction(before=>{
            const map=document.querySelector('#ha-scene>canvas').dataset;
            return +map.cameraZoom>before*1.01&&map.cameraZoom===history.state.atlas.camera.zoom.toFixed(3);
          },zoom);
          zoom=await page.evaluate(()=>history.state.atlas.camera.zoom);
          found=(await markers()).some(m=>m.id===key&&m.reachable);
          console.log(width,key,'zoom',zoom.toFixed(2),'reachable',found);
        }
        assert.ok(found,key+' still unreachable after zoom');
      }
    }
    await press(back);
    await dialog.waitFor();
    assert.equal(await page.evaluate(()=>history.state.atlas.depth),1);
    assert.equal(await input.inputValue(),title);
    assert.equal(await dialog.locator('[data-kind=cluster]').getAttribute('aria-pressed'),'true');
    assert.deepEqual(await destinations(),groups);
    assert.equal(await row.getAttribute('aria-current'),'true');
    assert.ok(Math.abs(await scroll()-position)<2,id+' results scroll');
    visited.add(id);
  }
  try{
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
    const canvas=await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    await press(page.locator('.head [data-mode=places]'));
    for(const term of ['lixiaolu','lxl']){
      await input.fill(term);
      assert.equal(await rows.first().getAttribute('data-destination'),'lixiao',term);
      assert.equal(await rows.first().locator('strong').textContent(),travelGroups.lixiao.title,term);
    }
    for(const [terms,parts] of [
      [['川西','chuanxi','cx'],['川西大环线','川西小环线','理小路','道孚至德格','理塘至巴塘','理塘至亚丁','松潘至若尔盖','丹巴至小金','汶川至理县','叠溪与松坪沟']],
      [['青藏高原东缘','qingzanggaoyuandongyuan','qzgydy'],['玉树河谷','藏东','三江源水系','然乌至波密','江达至德格','香达至尕尔寺','巴塘至芒康','囊谦至昌都']],
      [['滇西北','dianxibei','dxb'],['丽江至德钦','怒江峡谷','剑川至沙溪','喜洲至周城','鹤庆坝','贡山至独龙江','泸沽湖环湖','茨中至康普']]
    ]){
      const ordered=new Map();
      for(const name of parts)for(const key of travelTrails.find(t=>t.title===name).stops.keys()){
        const id=key.replace(/^group:/,'');
        if(!ordered.has(id))ordered.set(id,name);
      }
      const order=[...ordered.keys()];
      for(const term of terms){
        await input.fill(term);
        assert.deepEqual(await destinations(),order,term+' combined routes');
      }
      for(const name of parts){
        const index=order.findIndex(id=>ordered.get(id)===name);
        assert.ok(index>=0,name+' needs a distinct regional stop');
        assert.ok((await rows.nth(index).locator('small').textContent()).startsWith(name+' · '),name);
      }
    }
    for(const {title,ids,groups} of routes){
      await press(dialog.locator('[data-reset]'));
      await openFullTrail(dialog,title,press);
      assert.deepEqual(await destinations(),ids,title+' stop order');
      await press(dialog.locator('[data-kind=cluster]'));
      assert.deepEqual(await destinations(),groups,title+' groups');
      for(const id of groups)if(expected.includes(id)&&!visited.has(id))await visit(id,title,groups);
    }
    assert.deepEqual(visited,new Set(expected));
    // A regional inset applied to a small outlying tile used to push these
    // anchors offscreen, even with the right URL and high resolution imagery.
    for(const id of ['nangqen','xiewu','chenduo','ranwu']){
      const route='#place='+id;
      await page.goto(new URL(route,base).href,{waitUntil:'commit'});
      await page.waitForFunction(({route,id})=>{
        const map=document.querySelector('#ha-scene>canvas').dataset;
        return history.state?.atlas?.route===route&&map.mode==='webgl'&&map.core==='core-'+id&&
          map.cameraZoom===history.state.atlas.camera.zoom.toFixed(3);
      },{route,id});
      const offset=await page.locator('.closeup-anchor').evaluate(anchor=>{
        const r=anchor.getBoundingClientRect(),map=document.querySelector('#ha-scene>canvas').getBoundingClientRect();
        return anchor.hidden?Infinity:Math.hypot(r.x+r.width/2-map.x-map.width/2,r.y+r.height/2-map.y-map.height/2);
      });
      assert.ok(offset<12,id+' focus offset '+offset+'px');
    }
    assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height,routes.length,'routes and',visited.size,'group round trips passed');
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const size of [[390,844],[1378,900]])await check(browser,...size)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
