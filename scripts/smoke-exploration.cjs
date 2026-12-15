const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';

async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?760:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const click=selector=>page.locator(selector).click();
  const read=async()=>{if(mobile)await click('button[data-mobile-view=reading]')};
  const route=value=>page.waitForFunction(value=>location.hash.includes(value),value);
  const open=()=>click('.head [data-mode=places]');
  const dialog=page.locator('#atlas-explore');
  const input=dialog.locator('input');
  const lake='[data-destination=five-flower-lake]';
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    const canvas=await page.locator('#ha-scene>canvas').elementHandle();
    await open();
    assert.equal(await dialog.locator('.category-size:visible').count(),6);
    await input.fill('maoxian');
    await dialog.locator('[data-destination=diexi]').waitFor();
    await input.fill('九寨沟 湖泊');
    assert.equal(await dialog.locator('[data-destination=diexi]').count(),0);
    await dialog.locator(lake).waitFor();
    await input.press('ArrowDown');
    assert.ok(await dialog.locator('[data-destination]:focus').count());
    await page.keyboard.press('ArrowUp');
    assert.ok(await input.evaluate(node=>node===document.activeElement));
    await input.fill('');
    await click('#atlas-explore [data-kind=lake]');
    await input.fill('无此地标xyz');
    assert.equal(await dialog.getByText(/在全部分类中搜索/).count(),0);
    for(const query of ['五花海','wǔ huā hǎi','wuhuahai','WHH']){
      await input.fill(query);
      await dialog.locator(lake).waitFor();
    }
    await click(lake);
    await route('place=five-flower-lake');
    await read();
    const resume=page.locator('#ha-reading-panel [data-explore-exit=resume]');
    assert.equal(await resume.textContent(),'返回「WHH」搜索结果');
    await resume.click();
    assert.equal(await input.inputValue(),'WHH');
    await dialog.locator('[data-dismiss]').click();
    await dialog.waitFor({state:'hidden'});
    await click('#ha-place-facts .trip-article');
    await route('article=five-flower-water');
    if(mobile)await click('.journal-tools button:last-child');
    const fresh=page.locator('#ha-column-view [data-explore-exit=fresh]');
    await fresh.scrollIntoViewIfNeeded();
    const before=await page.locator('#ha-column-view').evaluate(node=>node.scrollTop);
    await fresh.click();
    assert.equal(await input.inputValue(),'');
    await dialog.locator('[data-kind=peak]').click();
    await page.goBack();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await page.locator('#ha-column-view').evaluate(node=>node.scrollTop),before);
    await click('#ha-column-view [data-explore-exit=resume]');
    assert.equal(await input.inputValue(),'WHH');
    await dialog.locator('[data-dismiss]').click();
    await dialog.waitFor({state:'hidden'});
    const inline='#ha-column-body [data-trip-target=jiuzhai-panda]';
    await page.locator(inline).scrollIntoViewIfNeeded();
    const position=()=>page.locator('#ha-column-view').evaluate(node=>node.scrollTop);
    const y=await position();
    await open();
    assert.equal(await input.inputValue(),'WHH');
    await dialog.locator(lake+'[aria-current=true]').waitFor();
    await dialog.locator('[data-dismiss]').click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await position(),y);
    await click(inline);
    await route('member=jiuzhai-panda&detail=1');
    const back=page.locator(mobile?'.mobile-place-rail [data-place-directory]':'[data-place-return]');
    assert.match(await back.textContent(),/返回正文/);
    await back.click();
    await route('article=five-flower-water');
    await page.waitForFunction(y=>Math.abs(document.querySelector('#ha-column-view').scrollTop-y)<2,y);
    await page.locator(inline).waitFor();
    await click('.journal-tools button:first-child');
    await route('place=five-flower-lake');
    for(const target of ['jiuzhai-panda','jiuzhai-mirror','nuorilang','nuorilang-lookout','long-lake']){
      await click('#ha-place-facts [data-trip-target='+target+']');
      await route(target.startsWith('jiuzhai-')?'member='+target:'place='+target);
      await read();
    }
    await resume.click();
    assert.equal(await input.inputValue(),'WHH');
    assert.equal(await dialog.locator('[data-kind=lake]').getAttribute('aria-pressed'),'true');
    await input.fill('gongga');
    await dialog.getByText(/在全部分类中搜索/).click();
    await dialog.locator('[data-destination=gongga]').filter({hasText:'山峰'}).click();
    await route('place=gongga');
    await read();
    await click('#ha-place-facts [data-trip-target=zimei-pass]');
    await route('place=zimei-pass');
    await page.goBack();
    await route('place=gongga');
    await open();
    assert.equal(await input.inputValue(),'gongga');
    await click('#atlas-explore [data-reset]');
    await dialog.locator('[data-kind=lake]').waitFor();
    assert.equal(await input.inputValue(),'');
    await click('#atlas-explore [data-kind=lake]');
    await click(lake);
    await route('place=five-flower-lake');
    await read();
    assert.equal(await resume.textContent(),'继续浏览湖泊');
    await resume.click();
    assert.equal(await dialog.locator('[data-kind=lake]').getAttribute('aria-pressed'),'true');
    assert.ok(await canvas.evaluate(el=>el===document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(errors,[]);
    console.log('Exploration, search, article and map history passed at',width);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const width of [360,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
