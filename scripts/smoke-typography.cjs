const assert=require('node:assert/strict');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkReadingClick}=require('./check-interaction.cjs');
const base=new URL(process.argv[2]||'http://127.0.0.1:8765/web/');
const fixtures=[
  ['#place=ge-di-la-mu','格底拉姆','观景台'],
  ['#place=yunrao-yala','云绕雅拉','观景台'],
  ['#place=nuorilang-lookout','诺日朗瀑布','观景台'],
  ['#place=dagong','贡嘎山','大贡巴','冰川'],
  ['#place=dagu','达古','17号冰川'],
  ['#place=jianziwan-pass','剪子弯山','垭口'],
  ['#group=gongga&member=zesangla','泽桑拉','空中花园'],
  ['#group=siguniang','四姑娘山','四峰三沟'],
  ['#group=yulong','玉龙雪山','与虎跳峡']
];
const timeout=24000;
async function check(browser,viewport,large=false){
  const mobile=viewport.width<=760;
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  try{
    if(large) await page.addInitScript(()=>{
      new MutationObserver((_,observer)=>{
        if(!document.head) return;
        const css=document.createElement('style');
        css.textContent='html{font-size:200%} #hengduan-atlas #ha-title{font-size:3rem}';
        document.head.append(css);
        observer.disconnect();
      }).observe(document,{childList:true,subtree:true});
    });
    await page.goto(new URL(fixtures[0][0],base).href,{waitUntil:'commit',timeout});
    for(const [route,...phrases] of fixtures){
      await page.evaluate(route=>location.hash=route,route);
      await page.waitForFunction(({route,full})=>history.state?.atlas?.route===route&&
        document.querySelector('#ha-title').textContent.replace(/ · /g,'')===full,{route,full:phrases.join('')},{timeout});
      const reading=page.locator('button[data-mobile-view=reading]');
      if(mobile&&await reading.getAttribute('aria-pressed')!=='true') await checkReadingClick(page,timeout);
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
      const size=await page.locator('#ha-title').evaluate(el=>{
        const heading=el.getBoundingClientRect();
        const probe=document.createElement('canvas').getContext('2d');
        const style=getComputedStyle(el);
        probe.font=style.font;
        const tokens=[...el.querySelectorAll('.geographic-token')].map(node=>{
          const box=node.getBoundingClientRect();
          const range=document.createRange();
          range.selectNodeContents(node);
          const lines=new Set([...range.getClientRects()].map(r=>Math.round(r.y))).size;
          return {text:node.textContent.replace(/ · $/,''),lines,
            measured:probe.measureText(node.textContent).width,inside:box.right<=heading.right+.6&&box.left>=heading.left-.6};
        });
        const separators=[...el.querySelectorAll('.geographic-separator')].map(dot=>{
          const next=dot.parentElement.nextElementSibling?.nextElementSibling;
          const d=dot.getBoundingClientRect(),n=next.getBoundingClientRect();
          return {wraps:n.top>d.top+d.height*.4,visible:getComputedStyle(dot).visibility==='visible'};
        });
        return {w:heading.width,tokens,separators,tag:document.querySelector('#ha-tag').textContent};
      });
      assert.deepEqual(size.tokens.map(t=>t.text),phrases);
      for(const token of size.tokens){
        assert.ok(token.inside,token.text+' overflowed the heading');
        if(token.measured<=size.w) assert.equal(token.lines,1,token.text+' broke mid-name');
      }
      assert.ok(size.separators.every(x=>x.wraps!==x.visible),'A separator must not show at a line split');
      if(route===fixtures[0][0]) assert.ok(!size.tag.includes('格底拉姆'), 'Do not repeat the headline in the category eyebrow');
    }
    console.log(viewport.width+'px'+(large?' with large type':'')+': meaningful title wrapping');
  }finally{await page.close();}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    for(const [w,h,large] of [[390,844,false],[320,680,true],[1100,790,true],[1378,900,false]]){
      await check(browser,{width:w,height:h},large);
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
