const assert=require('node:assert/strict');
const {chromium}=require('playwright');

const base=process.argv[2]||'http://127.0.0.1:8875/web/';
async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.goto(new URL('#group=jiuzhai',base).href,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    const scene=page.locator('#ha-scene');
    const canvas=await scene.locator('canvas').first().elementHandle();
    const pose=()=>page.evaluate(()=>history.state.atlas.camera);
    const origin=await pose();
    const selections=[['five-flower','five-flower-lake','五花海'],['jiuzhai-panda','jiuzhai-panda','熊猫海']];
    for(const [marker,id,name] of selections){
      const pin=page.locator('[data-group-marker='+marker+']');
      if(await pin.isVisible()) await pin.click();
      else{
        // A narrow group view can suppress a colliding label. Use its elevation row.
        if(mobile)await page.click('button[data-mobile-view=reading]');
        await page.locator('.group-elevations').getByText(name,{exact:true}).click();
        if(mobile&&await page.locator('button[data-mobile-view=map]').getAttribute('aria-pressed')==='false')
          await page.click('button[data-mobile-view=map]');
      }
      await page.waitForFunction(id=>document.querySelector('#ha-scene canvas').dataset.core==='core-'+id,id);
      await scene.locator('.closeup-anchor').waitFor();
      assert.equal(await scene.locator('.group-overlay').isVisible(),false);
      const camera=await pose();
      assert.equal(camera.zoom,320);
      assert.equal(camera.angle,45);
      assert.ok(Math.abs(camera.yaw)<.001);
      const locator=page.locator('.place-locator');
      assert.ok((await locator.getAttribute('aria-label')).includes(name));
      await locator.click();
      await page.waitForFunction(()=>document.querySelector('#ha-scene').dataset.model==='true');
      await locator.click();
      await page.waitForFunction(id=>document.querySelector('#ha-scene canvas').dataset.core==='core-'+id,id);
      await page.locator('.group-return').click();
      await page.waitForFunction(()=>location.hash==='#group=jiuzhai');
      await page.waitForFunction(()=>document.querySelector('#ha-scene canvas').dataset.core==='');
      assert.deepEqual(await pose(),origin);
      assert.ok(await canvas.evaluate(el=>el===document.querySelector('#ha-scene canvas')));
    }
    assert.deepEqual(errors,[]);
    console.log('Jiuzhai lake framing, locator and group return passed at',width);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const width of [390,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
