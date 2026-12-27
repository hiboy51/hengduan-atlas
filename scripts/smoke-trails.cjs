const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const assert=require('node:assert/strict');
const base=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve('dist/index.html')).href;
async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?820:870},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(16000);
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    const canvas=await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    const open=()=>page.locator('.head [data-mode=places]').click();
    await open();
    const dialog=page.locator('#atlas-explore');
    const input=dialog.locator('input');
    const rows=dialog.locator('[data-destination]');
    const row=id=>dialog.locator('[data-destination="'+id+'"]');
    const order=()=>rows.evaluateAll(nodes=>nodes.map(node=>node.dataset.destination));
    const press=locator=>mobile?locator.tap():locator.click();
    if(mobile)await page.addStyleTag({content:'html{font-size:135%!important}'});
    for(const [name,count,id] of [['川西大环线',24,'xinlong'],['川西小环线',21,'balang-pass'],['赏秋',24,'qisehai'],
      ['雪山名胜',20,'siguniang-da'],['观雪山',18,'maobiliang'],['高原草甸',8,'luorong'],['海子',28,'genie-eye']]){
      await dialog.locator('[data-trail="'+name+'"]').click();
      assert.equal(await rows.count(),count,name);
      assert.equal(await row(id).count(),1,id);
      assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      await dialog.locator('[data-reset]').click();
    }
    for(const [term,id] of [['zhimayongcuo','cuopu-sisters'],['康珠拉错','cuopu-sisters'],['seda','seda-town'],['mul uo zi','siguniang-changping'],['野人海','muge'],['卓玛拉措','pearl'],
      ['chuanxidahuanxian','kangding'],['红石公园','yajiageng'],['shangqiu','jiuzhai-shuzheng']]){
      await input.fill(term);
      assert.equal(await rows.first().getAttribute('data-destination'),id,term);
    }
    await input.fill('湖泊');
    await row('lugu').waitFor();
    await input.fill('雪山');
    await row('yulong').filter({hasText:'扇子陡'}).waitFor();
    const villages=['sinanda','zhuangfang','xianghua','daba'];
    for(const q of ['理小路 村庄','lǐ xiǎo lù cūn zhuāng','lxl cz','g662村子']){
      await input.fill(q);
      assert.deepEqual(await order(),villages,q);
    }
    await input.fill('理小路 小金段');
    assert.deepEqual(await order(),['daerpu','xianghua','jiesi','daba','chenmazi']);
    await input.fill('理小路 聚落');
    assert.deepEqual(await order(),['sinanda','zhuangfang','xianghua','jiesi','daba','siguniang-town']);
    await press(dialog.locator('[data-kind=lake]'));
    assert.deepEqual(await order(),[]);
    await press(dialog.getByRole('button',{name:/在全部分类中搜索.*6 条/}));
    assert.equal(await rows.count(),6);
    await input.fill('滇西北 群景');
    assert.equal(await rows.count(),10);
    assert.match(await row('bing-villages').innerText(),/怒江峡谷/);
    await input.fill('理小路 村庄');
    await press(row('zhuangfang'));
    await page.waitForSelector('#ha-scene>canvas[data-core=core-bipeng-gate]');
    const back=page.locator('[data-primary-back]:visible');
    assert.equal(await back.getAttribute('aria-label'),'回搜索结果');
    await press(back);
    await dialog.locator('[data-destination=zhuangfang][aria-current=true]').waitFor();
    assert.equal(await input.inputValue(),'理小路 村庄');
    assert.deepEqual(await order(),villages);
    await press(dialog.locator('[data-clear]'));
    assert.equal(await input.inputValue(),'');
    await press(dialog.locator('[data-kind=town]'));
    await input.fill('青藏高原东缘');
    assert.equal(await rows.count(),21);
    await press(dialog.locator('[data-reset]'));
    await input.fill('海子');
    await dialog.locator('[data-kind=site]').click();
    assert.equal(await rows.count(),28);
    await row('cuopu-sisters').waitFor();
    await row('genie-eye').click();
    await page.waitForSelector('#ha-scene>canvas[data-core=core-genie-eye]');
    await open();
    assert.equal(await input.inputValue(),'海子');
    assert.equal(await dialog.locator('[data-kind=site]').getAttribute('aria-pressed'),'true');
    await dialog.locator('[data-dismiss]').click();
    assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(errors,[]);
    console.log(width+'px: routes, themes, aliases, group core and filter recovery passed');
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [390,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
