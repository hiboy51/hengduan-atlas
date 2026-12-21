// All six groups must be usable without opening the reading column or the member list.
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const base=process.argv[2]||pathToFileURL(resolve('dist/index.html')).href;
const groups=JSON.parse(readFileSync(resolve(__dirname,'../content/travel-groups.js'),'utf8')
  .replace(/^const travelGroups\s*=\s*/, '').trim().replace(/;$/,''));
const destinations={
  'huanglong-pools':['huanglong-five-color','黄龙'],'tagong-basin':['muya-stupa','塔公'],
  'danba-valley':['danba','丹巴'],'songpan-valley':['chuanzhusi','松潘'],
  'muge-lakes':['qisehai','木格措'],bipeng:['panyang-lake','毕棚沟']
};
const allNew='daofu luhuo barkam danba siguniang-town garze-town tangke bamei kangding yajiang daocheng songpan chuanzhusi shangrila-town yading-village tagong-monastery muya-stupa honghaizi qisehai huanglong-five-color zhengyan-pools huanglong-temple longzhucuo lenggacuo yala-youcuo hulu-hai cuopu-lake longwang-hai panyang-lake arrow-bamboo dagu-tear-lake'.split(' ');

async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const activate=async selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
  const settled=async id=>page.waitForFunction(id=>{
    const c=document.querySelector('#ha-scene>canvas')?.dataset,s=history.state?.atlas;
    return s?.route==='#place='+id&&c?.core==='core-'+id&&Math.abs(c.cameraZoom-s.camera.zoom)<.01;
  },id);
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    const canvas=await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    await activate('.head [data-mode=places]');
    await activate('#atlas-explore [data-kind=town]');
    const input=page.locator('#atlas-explore input');
    await input.fill('补给');
    for(const place of ['siguniang-town','garze-town'])await page.locator('[data-destination="'+place+'"]').waitFor();
    await input.fill('jiaotongshuniu');
    await page.locator('[data-destination=chuanzhusi]').waitFor();
    await input.fill('');
    await activate('#atlas-explore [data-kind=cluster]');
    await activate('#atlas-explore [data-destination=huanglong-pools]');
    for(const [group,[place,name]] of Object.entries(destinations)){
      if(group!=='huanglong-pools')await page.evaluate(id=>{location.hash='group='+id},group);
      const overview=()=>page.waitForFunction(({group,area})=>{
        const map=document.querySelector('#ha-scene>canvas').dataset;
        return history.state?.atlas?.route==='#group='+group&&map.imagery===area&&!map.core;
      },{group,area:groups[group].area});
      await overview();
      const visible=await page.evaluate(()=>[...document.querySelectorAll('button[data-group-marker]')].filter(el=>{
        const r=el.getBoundingClientRect();
        return r.width&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
      }).map(el=>el.dataset.groupMarker));
      assert.deepEqual(visible.sort(),groups[group].members.map(m=>m.id).sort(),width+' '+group+' markers');
      const original=await page.evaluate(()=>history.state.atlas);
      await activate('[data-group-marker="'+place+'"]');
      await settled(place);
      assert.equal(await page.evaluate(()=>history.state.atlas.depth),original.depth+1);
      const back='button[data-primary-back]:visible';
      assert.equal(await page.locator(back).count(),1);
      assert.equal(await page.locator('[data-place-group]:visible').count(),0);
      assert.equal(await page.locator(back).innerText(),'回'+name+'周边',group+' return label');
      await activate(back);
      await overview();
      const restored=await page.evaluate(()=>history.state.atlas);
      assert.equal(restored.depth,original.depth,group+' history depth');
      assert.deepEqual(restored.camera,original.camera,group+' camera');
    }
    for(const [origin,target] of [['bamei','daofu'],['jiaju','barkam']]){
      await page.evaluate(id=>{location.hash='place='+id},origin);
      await settled(origin);
      if(mobile)await activate('button[data-mobile-view=reading]');
      await activate('#ha-place-facts [data-trip-target="'+target+'"]');
      await settled(target);
      if(mobile)await activate('button[data-mobile-view=map]');
    }
    if(process.env.ATLAS_CHECK_ALL_WEST){
      for(const id of allNew){
        await page.evaluate(id=>{location.hash='place='+id},id);
        await settled(id);
        if(mobile)await activate('button[data-mobile-view=reading]');
        assert.ok(await page.locator('#ha-place-facts [data-trip-target]').count(),id);
        if(mobile)await activate('button[data-mobile-view=map]');
      }
      console.log(width,allNew.length,'new destinations have matching tiles, camera zoom and onward links');
    }
    assert.ok(await canvas.evaluate(el=>el===document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(errors,[]);
    console.log(width,'all six western Sichuan groups, direct entry and camera return passed');
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [390,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
