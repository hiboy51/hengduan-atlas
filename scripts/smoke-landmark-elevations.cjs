// Check the actual reading panel for the whole catalog, without waiting for each imagery tile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');

const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/web/');
const root = path.join(__dirname, '..');
const literal = name => {
  const text=fs.readFileSync(path.join(root,name),'utf8');
  return JSON.parse(text.slice(text.indexOf('=')+1).trim().replace(/;$/,''));
};

(async()=>{
  const sampled=literal('data/terrain/landmark-elevations.js');
  const peaks=literal('content/peak-elevations.js');
  const published=literal('content/published-landmark-elevations.js');
  const places=Object.keys(literal('content/landmark-geography.js'));
  const groups={
    gongga:literal('content/gongga-group.js'),
    ...literal('content/other-peak-groups.js'),
    ...literal('content/travel-groups.js'),
    yala:{members:['yala','yunrao-yala','balang-shengdu'].map(id=>({id,place:id}))}
  };
  function expected(id,groupValue,groupApproximate){
    const item=peaks[id]?{metres:peaks[id][0]}:published[id]||(Number.isFinite(groupValue)?{metres:groupValue,approximate:groupApproximate}:null);
    return item?{method:'published',text:(item.approximate?'约 ':'')+item.metres+' 米'}
      :{method:'grid',text:'约 '+sampled[id][0]+' 米'};
  }
  const checks=places.map(id=>['#place='+id,expected(id)]);
  for(const [id,group] of Object.entries(groups)){
    for(const member of group.members){
      checks.push(['#group='+id+'&member='+member.id,expected(member.place||member.id,member.elevation,member.elevationApproximate)]);
    }
  }

  const browser=await launchAtlasBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    await page.goto(new URL('#story=overview',base).href);
    await page.locator('#hengduan-atlas:not([data-atlas-loading])').waitFor();
    const results=await page.evaluate(routes=>routes.map(route=>{
      history.replaceState(null,'',route);
      dispatchEvent(new PopStateEvent('popstate',{state:null}));
      const facts=document.querySelector('#ha-place-facts');
      const elevation=facts.querySelector('.summit-elevation');
      const intro=facts.querySelector('#ha-description');
      const photos=Array.from(facts.querySelectorAll('.landmark-photo'));
      const next=facts.querySelector('.continue-trip');
      const before=(a,b)=>!!(a&&b&&(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING));
      return {
        ordered:before(elevation,intro)&&(!next||before(intro,next))&&photos.every(photo=>
          photo.classList.contains('context-photo')?before(intro,photo)&&(!next||before(photo,next)):before(photo,elevation)),
        text:elevation?.querySelector('strong')?.textContent,
        method:elevation?.dataset.elevationMethod,
        label:elevation?.querySelector('span')?.textContent,
        url:elevation?.querySelector('a')?.href,
        shown:!facts.hidden,
      };
    }),checks.map(([route])=>route));
    checks.forEach(([route,expected],number)=>{
      const result=results[number];
      assert.ok(result.ordered,route+' detail order should be primary photos, elevation, introduction, context photos, then links');
      assert.ok(result.shown,route+' did not open with an elevation');
      assert.equal(result.text,expected.text,route);
      assert.equal(result.method,expected.method,route);
      assert.match(result.label,/海拔/,route);
      assert.match(result.url,/^https:\/\//,route);
      if(expected.method==='grid'&&route==='#place=hailuo') assert.match(result.label,/冰川图钉处/,route);
    });
    console.log('Verified elevation and provenance on '+places.length+' directory landmarks and '+(checks.length-places.length)+' group members.');
  }finally{
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
