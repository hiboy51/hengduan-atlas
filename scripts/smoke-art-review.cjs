const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.argv[2] || 'http://127.0.0.1:8875/web/v012/';
const dir = process.env.ART_DIR;
if (dir) fs.mkdirSync(dir,{recursive:true});

async function check(browser,width) {
  const page = await browser.newPage({viewport:{width,height:width===390?844:900},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  await page.waitForSelector('body[data-ready=home]');
  const frame=page.frames()[1];
  const canvas=await frame.waitForSelector('#ha-scene canvas');
  const scenes=await page.locator('select option').evaluateAll(nodes=>nodes.map(n=>n.value));
  assert.equal(scenes.length,12);
  for (const scene of scenes) {
    await page.selectOption('select',scene);
    await page.waitForSelector('body[data-ready='+scene+']');
    if(dir) await page.waitForTimeout(950);
    for(const theme of ['a','b','base']) {
      await page.click('[data-theme='+theme+']');
      await frame.waitForSelector('#hengduan-atlas[data-art='+theme+']');
      assert(await canvas.evaluate(c=>c.isConnected));
      assert(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(scene==='search')assert.equal(await frame.inputValue('#atlas-explore input'),'gongga');
      if(scene==='explore'||scene==='search')assert(await frame.isVisible('#atlas-explore'));
      if(dir && theme!=='base'){
        await page.waitForTimeout(300);
        await page.screenshot({path:dir+'/'+scene+'-'+width+'-'+theme+'.jpg',quality:90});
      }
    }
    console.log(width,scene,frame.url().split('#')[1]);
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {for(const width of [1350,390])await check(browser,width);}
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
