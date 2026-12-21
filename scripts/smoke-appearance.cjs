const assert=require('node:assert/strict');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';

async function check(browser,width){
  const mobile=width<760;
  const viewport={width,height:width===320?640:mobile?844:900};
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,colorScheme:'dark',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const ready=()=>page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
  const activate=locator=>mobile?locator.tap():locator.click();
  const toggle=page.locator('#ha-appearance-toggle');
  const dialog=page.locator('dialog#ha-appearance');
  const panel=page.locator('#ha-reading-panel');
  const paper=()=>panel.evaluate(node=>getComputedStyle(node).backgroundColor);
  const state=(appearance,theme)=>page.waitForSelector(
    '#hengduan-atlas[data-appearance='+appearance+'][data-theme='+theme+']');
  async function system(colorScheme,appearance='system'){
    await page.emulateMedia({colorScheme});
    // An unchanged manual theme must still hold after the media change event.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await state(appearance,appearance==='system'?colorScheme:appearance);
  }
  async function open(selected){
    await activate(toggle);
    await dialog.waitFor();
    assert.ok(await dialog.evaluate(node=>node.open&&node.scrollWidth<=node.clientWidth+1));
    assert.equal(await dialog.locator('button[data-appearance]').count(),3);
    for(const choice of ['system','light','dark']){
      const button=dialog.locator('button[data-appearance='+choice+']');
      assert.equal(await button.getAttribute('aria-pressed'),String(choice===selected));
    }
  }
  async function choose(choice,theme=choice){
    await activate(dialog.locator('button[data-appearance='+choice+']'));
    await dialog.waitFor({state:'hidden'});
    await state(choice,theme);
  }
  async function checkSelectedLabel(button){
    const colors=await button.evaluate(async node=>{
      const transitions=node.getAnimations({subtree:true}).filter(a=>a instanceof CSSTransition);
      await Promise.allSettled(transitions.map(a=>a.finished));
      const style=getComputedStyle(node),span=node.querySelector('span');
      return {theme:node.closest('[data-theme]').dataset.theme,kind:node.dataset.kind,
        pressed:node.getAttribute('aria-pressed'),hover:node.matches(':hover'),
        label:getComputedStyle(span).color,foreground:style.color,background:style.backgroundColor};
    });
    const details='Selected category at '+width+' '+JSON.stringify(colors);
    assert.equal(colors.pressed,'true',details);
    if(!mobile)assert.ok(colors.hover,details);
    assert.equal(colors.label,colors.foreground,details);
    assert.notEqual(colors.label,colors.background,details);
  }
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await ready();
    await state('system','dark');
    const night=await paper();
    const canvas=page.locator('#ha-scene > canvas');
    const frame=await canvas.boundingBox();
    await system('light');
    assert.notEqual(await paper(),night,'The reading paper must change with the system');
    assert.deepEqual(await canvas.boundingBox(),frame,'Appearance changed the map area');
    const enlarged=width===320&&await page.addStyleTag({content:'html{font-size:200%!important}'});
    const blocked=await page.locator('#ha-appearance-toggle,#ha-sound-toggle,.head [data-mode=places]').evaluateAll(
      buttons=>buttons.filter(button=>{
        const r=button.getBoundingClientRect();
        return r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight||
          !button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }).map(button=>button.id||button.dataset.mode));
    assert.deepEqual(blocked,[],'Header controls are clipped or covered at '+width);
    await open('system');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    await state('system','light');
    if(enlarged)await enlarged.evaluate(node=>node.remove());
    await open('system');
    await choose('dark');
    await page.reload({waitUntil:'domcontentloaded'});
    await ready();
    await state('dark','dark');
    assert.equal(await paper(),night);
    await system('dark','dark');
    await system('light','dark');
    await open('dark');
    await choose('light');
    await system('dark','light');

    // Change back to automatic while reading a search result, then resume the search.
    const explore=page.locator('.head [data-mode=places]');
    const search=page.locator('#atlas-explore input');
    const lakes=page.locator('#atlas-explore [data-kind=lake]');
    const lake=page.locator('#atlas-explore [data-destination=five-flower-lake]');
    await activate(explore);
    await activate(lakes);
    await search.fill('WHH');
    await activate(lake);
    await page.waitForSelector('#ha-scene > canvas[data-core=core-five-flower-lake]');
    if(mobile)await activate(page.locator('button[data-mobile-view=reading]'));
    await panel.waitFor();
    await panel.evaluate(node=>node.scrollTop=100);
    const scene=()=>page.evaluate(()=>({url:location.href,camera:history.state.atlas.camera,
      scroll:document.querySelector('#ha-reading-panel').scrollTop,view:document.querySelector('#ha-map-view').dataset.mobileView}));
    const before=await scene();
    assert.ok(before.scroll>0);
    const original=await canvas.elementHandle();
    await open('light');
    await choose('system','dark');
    assert.deepEqual(await scene(),before);
    assert.ok(await original.evaluate(node=>node===document.querySelector('#ha-scene > canvas')));
    await activate(explore);
    await system('light');
    assert.equal(await search.inputValue(),'WHH');
    assert.equal(await lakes.getAttribute('aria-pressed'),'true');
    assert.equal(await lake.getAttribute('aria-current'),'true');
    // Use the fixed category row so the pointer stays on the selected label.
    const sites=page.locator('#atlas-explore [data-kind=site]');
    await system('dark');
    await activate(sites);
    await checkSelectedLabel(sites);
    await system('light');
    await checkSelectedLabel(sites);
    await activate(lakes);
    await checkSelectedLabel(lakes);
    await activate(page.locator('#atlas-explore [data-dismiss]'));
    await page.locator('#atlas-explore').waitFor({state:'hidden'});
    assert.deepEqual(await scene(),before);
    assert.deepEqual(errors,[]);
    console.log('System and manual appearance, reload and reading context passed at',width);
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [1378,390,320])await check(browser,width)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
