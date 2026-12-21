// Test the Genyen south group against an HTTP streaming build.
const assert=require('node:assert/strict');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkReadingClick}=require('./check-interaction.cjs');
const base=new URL(process.argv[2]||'http://127.0.0.1:8813/web/');
const group='genie-south';
const area='close-'+group;
const local=['lenggu-new','genie-eye','naiganduo','xiazetong','yilaka-pass'];
const ids=['genie','lenggu',...local];
const timeout=25000;
const canvas='#ha-scene > canvas';
const route=(member='',detail=false)=>'#group='+group+(member?'&member='+member:'')+(detail?'&detail=1':'');
async function go(page,hash){
  await page.goto(new URL(hash,base).href,{waitUntil:'commit',timeout});
  await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
}
async function core(page,id){
  await page.waitForFunction(({canvas,id})=>document.querySelector(canvas)?.dataset.core===id,{canvas,id},{timeout,polling:100});
}
async function reading(page){
  const control=page.locator('button[data-mobile-view=reading]');
  if(await control.isVisible()) await checkReadingClick(page,timeout);
}
(async()=>{
  const b=await launchAtlasBrowser();
  try{
    for(const width of [320,1378]){
      const page=await b.newPage({viewport:{width,height:880},hasTouch:width===320,isMobile:width===320,reducedMotion:'reduce'});
      const errors=[],requests=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>requests.push(r.url()));
      await go(page,route());
      await page.waitForFunction(({canvas,area})=>document.querySelector(canvas)?.dataset.imagery===area,{canvas,area},{timeout,polling:100});
      assert.deepEqual(await page.locator('[data-group-marker]').evaluateAll(nodes=>nodes.map(n=>n.dataset.groupMarker)),ids);
      assert.ok(await page.locator('[data-group-marker]:visible').count()>=3,'The group should open with usable map markers.');
      const elevation=page.locator('#ha-place-facts .group-elevations');
      await reading(page);
      assert.equal(await page.locator('#ha-title').textContent(),'格聂南线');
      assert.equal(await elevation.locator('dt a').count(),7);
      assert.match((await elevation.allTextContents()).join(''),/老冷古寺.*新冷古寺/);
      const labels=await page.locator('#ha-place-facts .group-elevations dt a').allTextContents();
      assert.equal(labels.filter(t=>t.includes('下则通')||t.includes('然日卡')).length,1);
      for(const id of local){
        await go(page,route(id,true));
        await core(page,'core-'+id);
        assert.ok(requests.some(x=>x.includes('/tiles/core-'+id+'-')),id+' did not request real detail imagery');
        await reading(page);
        assert.equal(await page.locator('#ha-place-facts .summit-elevation').getAttribute('data-elevation-method'),'grid',id);
        assert.match(await page.locator('#ha-place-facts .summit-elevation').textContent(),/约.*米/);
      }
      await go(page,route('genie-eye'));
      await reading(page);
      const view=page.locator('#ha-action');
      await view.click({timeout});
      await core(page,'core-genie-eye');
      const hash=new URL(page.url()).hash;
      assert.ok(hash.includes('detail=1'));
      await page.goBack({waitUntil:'commit',timeout});
      await page.waitForFunction(()=>!new URLSearchParams(location.hash.substring(1)).has('detail'),null,{timeout});
      assert.match(new URL(page.url()).hash,/member=genie-eye/);
      assert.deepEqual(errors,[]);
      console.log(width+'px: Genyen south group, seven landmarks, five HD windows, elevation and back verified.');
      await page.close();
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
