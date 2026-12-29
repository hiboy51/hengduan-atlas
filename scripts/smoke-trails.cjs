const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {openFullTrail,checkViewport}=require('./check-interaction.cjs');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {runInNewContext}=require('node:vm');
const {checkWebArgs}=require('./atlas-web.cjs');
const base=checkWebArgs(process.argv.slice(2));
const read=file=>readFileSync(resolve(__dirname,'..',file),'utf8');
const {travelTrails,regionalTrails,places,catalogAdditions,landmarkExtraCategories,travelGroups}=runInNewContext([
  ...['exploration-trails','catalog','extra-landmarks','landmark-categories','travel-groups'].map(name=>read('content/'+name+'.js')),
  '({travelTrails,regionalTrails,places,catalogAdditions,landmarkExtraCategories,travelGroups})'
].join('\n'));
const evidence=['routes','snow','seasons'].flatMap(name=>JSON.parse(read('docs/audit-west/'+name+'.json')));
function reviewed(title){
  const trail=travelTrails.find(t=>t.title===title);
  const key=trail.key==='lixiao'?'lixiao-route':trail.key;
  const ids=evidence.filter(row=>row.categories.includes(key)).map(row=>row.id);
  assert.ok(ids.length,'Missing route evidence for '+title);
  const stops=[...trail.stops.keys()];
  // The ring roads and themes group evidence by source. Other routes record travel order.
  if(ids.some(id=>id.startsWith('group:')))assert.deepEqual(stops,ids,title);
  else assert.deepEqual([...stops].sort(),ids.sort(),title);
  return stops;
}
function regionalStops(key){
  const region=regionalTrails.find(r=>r.key===key);
  return [...new Set(region.routes.flatMap(reviewed))];
}
// Keep the original stops in order even if both the audit and the catalogue change.
function required(ids,baseline){
  const original=baseline.split(' ');
  assert.deepEqual(ids.filter(id=>original.includes(id)),original);
  return ids;
}
const small=required(reviewed('川西小环线'),
  'wenchuan maobiliang shuangqiao zhonglu danba jiaju bamei tagong balang-shengdu zheduo-pass zheduotang kangding moxi hailuo '+
  'moshi xinduqiao muge luding-bridge siguniang-town yala balang-pass yajiageng');
const lakes=required(reviewed('海子'),
  'jiuzhai-shuzheng jiuzhai-rhinoceros jiuzhai-mirror arrow-bamboo jiuzhai-panda five-flower-lake long-lake jiuzhai-five-color '+
  'diexi-upper diexi baila-lower baila-upper songping-long songping-ink songping-white dagu-tear-lake zoige-flower-lake '+
  'longwang-hai panyang-lake longzhucuo yulongcuo honghaizi qisehai muge lenggacuo yala-youcuo hulu-hai cuopu-lake '+
  'cuopu-sisters xingyicuo genie-eye milk yading-five-color pearl');
const groups=required(regionalStops('dianxibei').filter(id=>id.startsWith('group:')).map(id=>id.slice(6)),
  'lijiang-basin jiantang nixi-valley benzilan-valley baima-roads deqin-valley cizhong-valley hutiao-villages sanba '+
  'pihe-valley fugong-valley shiyueliang-valley bing-villages jianchuan shaxi xizhou-shore heqing-basin dulong-tunnel '+
  'dulong-valley lugu-lake');
const memberTowns=new Set(Object.values(travelGroups).flatMap(group=>group.members
  .filter(m=>!m.place&&(m.kind==='town'||m.categories?.includes('town'))).map(m=>m.id)));
const towns=required(regionalStops('plateau').filter(id=>memberTowns.has(id)||landmarkExtraCategories[id]?.includes('town')||
  (catalogAdditions[id]?.type??places[id]?.[1])==='town'),
  'xiewu zhimenda-village yushu batang-qinghai nangqen chenduo guowu labu mangkang zhuka-village zuogong tiantuo '+
  'banda-town basu ranwu laigu quzika upper-yanjing qamdo-town karuo jitang sanjiang-maduo sanjiang-zaduo midui-houses '+
  'yupu songzong bomi jiangda gangtuo gangtuo-village gongya-town dege-town baizha-village bamai');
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
    const input=dialog.locator('input[type=search]');
    const rows=dialog.locator('[data-destination]');
    const row=id=>dialog.locator('[data-destination="'+id+'"]');
    const order=()=>rows.evaluateAll(nodes=>nodes.map(node=>node.dataset.destination));
    const press=locator=>mobile?locator.tap():locator.click();
    if(mobile)await page.addStyleTag({content:'html{font-size:135%!important}'});
    for(const [name,count,id] of [['川西大环线',24,'xinlong'],['川西小环线',small.length,'balang-pass'],['赏秋',24,'qisehai'],
      ['雪山名胜',20,'siguniang-da'],['观雪山',18,'maobiliang'],['高原草甸',8,'luorong'],['海子',lakes.length,'genie-eye']]){
      await openFullTrail(dialog,name,press);
      assert.equal(await rows.count(),count,name);
      assert.deepEqual(await order(),reviewed(name),name);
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
    const settlements=['sinanda','zhuangfang','xianghua','daba','siguniang-town'];
    assert.deepEqual(await order(),settlements);
    await press(dialog.locator('[data-kind=lake]'));
    assert.deepEqual(await order(),[]);
    await press(dialog.getByRole('button',{name:new RegExp('在全部分类中搜索.*'+settlements.length+' 条')}));
    assert.deepEqual(await order(),settlements);
    await input.fill('滇西北 群景');
    assert.deepEqual(await order(),groups,'滇西北 群景');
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
    assert.deepEqual(await order(),towns,'青藏高原东缘 聚落');
    await press(dialog.locator('[data-reset]'));
    await input.fill('海子');
    await dialog.locator('[data-kind=site]').click();
    assert.equal(await rows.count(),lakes.length);
    assert.deepEqual(await order(),lakes,'海子 · 景点');
    await row('cuopu-sisters').waitFor();
    await row('genie-eye').click();
    await page.waitForSelector('#ha-scene>canvas[data-core=core-genie-eye]');
    await open();
    assert.equal(await input.inputValue(),'海子');
    assert.equal(await dialog.locator('[data-kind=site]').getAttribute('aria-pressed'),'true');
    await dialog.locator('[data-dismiss]').click();
    assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(errors,[]);
    console.log(width+'px: routes, themes, aliases, group core and filter recovery passed',
      {small:small.length,groups:groups.length,towns:towns.length});
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [390,1378])await checkViewport(browser,width,check)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
