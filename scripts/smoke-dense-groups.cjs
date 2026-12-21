// Verify direct map access to both lakes even where the name list would fit only after scrolling.
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const base=process.argv[2]||pathToFileURL(resolve('dist/index.html')).href;
const group='#group=jiuzhai';
const lakes=[['five-flower','five-flower-lake'],['jiuzhai-panda','jiuzhai-panda']];

async function checkMarkers(page){
  const layout=await page.evaluate(()=>{
    const map=document.querySelector('#ha-scene>canvas');
    const bounds=map.getBoundingClientRect();
    const buttons=[...document.querySelectorAll('button[data-group-marker]')].filter(b=>b.getClientRects().length);
    const boxes=buttons.map(b=>b.getBoundingClientRect());
    const blocked=[];
    for(const [i,b] of buttons.entries()){
      const r=boxes[i];
      if(r.left<bounds.left||r.right>bounds.right||r.top<bounds.top||r.bottom>bounds.bottom||
        document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==b||
        boxes.slice(0,i).some(a=>a.left<r.right&&a.right>r.left&&a.top<r.bottom&&a.bottom>r.top)){
        blocked.push(b.textContent);
      }
    }
    let free=0,total=0;
    for(let x=bounds.left+6;x<bounds.right;x+=12){
      for(let y=bounds.top+6;y<bounds.bottom;y+=12){
        if(document.elementFromPoint(x,y)===map)free++;
        total++;
      }
    }
    return {ids:buttons.map(b=>b.dataset.groupMarker),blocked,ratio:free/total};
  });
  assert.deepEqual(layout.blocked,[]);
  for(const [id] of lakes) assert.ok(layout.ids.includes(id),id+' missing from '+layout.ids);
  assert.ok(layout.ratio>.8,'Insufficient map space for touch and drag');
  return layout.ids.length;
}

async function check(browser,width,height){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const activate=locator=>mobile?locator.tap():locator.click();
  const state=()=>page.evaluate(()=>({camera:history.state.atlas.camera,depth:history.state.atlas.depth}));
  async function overview(){
    await page.waitForFunction(hash=>{
      const canvas=document.querySelector('#ha-scene>canvas');
      return location.hash===hash&&history.state?.atlas?.route===hash&&
        canvas?.dataset.imagery==='close-jiuzhai'&&!canvas.dataset.core&&
        document.querySelector('.group-overlay:not([hidden])');
    },group);
    return checkMarkers(page);
  }
  try{
    await page.goto(new URL(group,base).href,{waitUntil:'commit',timeout:60000});
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    if(width===320) await page.addStyleTag({content:'html{font-size:200%!important}'});
    await page.evaluate(()=>document.fonts.ready);
    const count=await overview();
    const canvas=await page.locator('#ha-scene>canvas').elementHandle();
    const start=await state();
    for(const [id,core] of lakes){
      await activate(page.locator('[data-group-marker="'+id+'"]'));
      await page.waitForSelector('#ha-scene>canvas[data-core="core-'+core+'"]');
      const selected=await state();
      assert.equal(selected.depth,start.depth+1);
      assert.equal(selected.camera.yaw,start.camera.yaw);
      const back=page.locator('button[data-primary-back]:visible');
      assert.equal(await back.count(),1);
      assert.equal(await page.locator('[data-place-group]:visible').count(),0);
      assert.equal(await back.getAttribute('aria-label'),'回九寨沟周边');
      assert.equal(await back.innerText(),width<=365?'九寨沟周边':'回九寨沟周边');
      await activate(back);
      await overview();
      assert.deepEqual(await state(),start);
      assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    }
    assert.deepEqual(errors,[]);
    console.log(width+'px: '+count+' Jiuzhaigou labels, two lake entries and returns passed');
  }finally{await page.close()}
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const size of [[320,700],[390,844],[1378,900]])await check(browser,...size)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
