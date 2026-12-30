// Dedicated emulator only. Start at the debug overview with gesture mode
// confirmed. Check the actual screen, WebView, buttons and camera alignment.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {connect,shot,shell,wait}=require('./android-webview.cjs');
const dir='dist/android-screen/'+process.env.ANDROID_SERIAL+'-'+new Date().toISOString().replace(/:/g,'-');
const home='#story=overview',lijiang='#group=lijiang-basin';
const explore='.head [data-mode=places]',input='#atlas-explore input';
const rotation=key=>shell('settings','get','system',key);
const set=(key,n)=>shell('settings','put','system',key,n);
function geometry(){
  const $=s=>document.querySelector(s);
  const box=el=>el.getBoundingClientRect(),center=r=>r.top+r.height/2;
  const textCenter=el=>{
    const range=document.createRange();
    range.selectNodeContents(el.lastChild);
    return center(range.getBoundingClientRect());
  };
  const root=$('#hengduan-atlas'),style=getComputedStyle(root);
  const w=innerWidth,h=innerHeight,left=parseFloat(style.getPropertyValue('--cut-left'))||0,
    right=parseFloat(style.getPropertyValue('--cut-right'))||0;
  const bad=[];
  for(const selector of ['.head button','.mobile-map-switch button','.sheet-handle','.compass','.map-help summary']){
    for(const node of document.querySelectorAll(selector)){
      const b=box(node);
      if(!b.width||!b.height||getComputedStyle(node).visibility==='hidden')continue;
      if(b.x<-.5||b.right>w+.5||b.y<-.5||b.bottom>h+.5||
          b.width<43.5||b.height<43.5||node.scrollWidth>node.clientWidth+1||
          !node.contains(document.elementFromPoint(b.x+b.width/2,center(b))))bad.push(node.outerHTML.slice(0,90));
    }
  }
  const c=box($('#ha-scene>canvas')),p=box($('#ha-reading-panel'));
  if(p.width&&p.right>w-right+.5)bad.push('reader inside cutout');
  const title=box($('#ha-mobile-place-type'));
  if(title.width&&(title.top<-.5||title.bottom>h+.5||(w>h&&title.bottom>box($('.head')).bottom+.5)))bad.push('clipped place title');
  const report={view:[w,h],physical:[w*devicePixelRatio,h*devicePixelRatio],
    scene:[c.x,c.y,c.width,c.height],cutouts:[left,right],pane:[p.x,p.width],bad};
  if(w<h){
    const s=$('#ha-sound-toggle'),a=box($('#ha-appearance-toggle'));
    const r=box(s),b=$('.head [data-mode=places]'),icon=box(b.querySelector('svg'));
    const next=[...document.querySelectorAll('.modes button')].find(n=>n!==b&&box(n).width);
    report.centres=[center(r),center(a),center(box(b)),center(icon),textCenter(b),textCenter(next)];
    if(r.right>a.left+.1||r.bottom>box($('.head')).bottom-4)bad.push('sound target touches neighbour or rule');
    if(Math.max(...report.centres)-Math.min(...report.centres)>1.5)bad.push('misaligned masthead');
    if(s.hasAttribute('data-playing')&&!getComputedStyle(s).backgroundImage.includes('radial-gradient'))bad.push('full-size active fill');
  }
  return report;
}
async function run(){
  assert.equal(shell('getprop','ro.kernel.qemu'),'1');
  const original=rotation('user_rotation'),automatic=rotation('accelerometer_rotation');
  const physical=shell('wm','size').match(/\d+x\d+/g).at(-1).split('x').map(Number).sort((a,b)=>b-a);
  const page=await connect(),records=[];
  fs.mkdirSync(dir,{recursive:true});
  console.log(dir);
  const turn=async n=>{
    const history=await page.js('[location.hash,history.length,history.state.atlas.depth]');
    set('user_rotation',n);
    await page.check(n?'innerWidth>innerHeight':'innerHeight>innerWidth');
    await wait(1100);
    assert.deepEqual(await page.js('[location.hash,history.length,history.state.atlas.depth]'),history);
  };
  const record=async(name,wide=false,reading=false)=>{
    const report=await page.js('('+geometry.toString()+')()');
    records.push({name,...report});
    shot(dir,name);
    fs.writeFileSync(dir+'/report.json',JSON.stringify(records,null,2)+'\n');
    console.log(name,JSON.stringify(report));
    assert.deepEqual(report.bad,[]);
    assert.deepEqual(page.errors,[]);
    if(wide){
      assert(report.physical.every((s,i)=>Math.abs(s-physical[i])<=2));
      const [x,y,w,h]=report.scene;
      assert(x===0&&y===0&&h===report.view[1]);
      if(reading)assert(w>=report.view[0]*.5&&report.pane[1]>0);
      else assert.equal(w,report.view[0]);
    }
    return report;
  };
  try{
    set('accelerometer_rotation',0);
    await page.check('!!document.querySelector("#hengduan-atlas:not([data-atlas-loading]) #ha-sound-toggle")');
    await page.at(home);await turn(0);await record('portrait');
    await turn(1);
    const left=await record('landscape',true);
    await turn(3);
    const right=await record('reverse',true);
    assert.deepEqual(left.cutouts,[...right.cutouts].reverse());
    if(process.argv.includes('--cutout'))assert(left.cutouts[0]>0&&right.cutouts[1]>0,'expected simulated camera on both sides');
    await turn(0);
    await page.tap(explore);await page.tap(input);
    await page.command('Input.insertText',{text:'丽江'});
    const result='#atlas-explore [data-destination=lijiang-basin]';
    await page.check('!!document.querySelector("'+result+'")');
    if(shell('dumpsys','input_method').includes('mInputShown=true'))await page.back();
    await page.tap(result,lijiang,true);await wait(1500);
    await record('lijiang');
    await page.tap('#ha-sound-toggle');
    await page.check('document.getElementById("ha-sound").open');await page.back();
    await page.tap('#ha-appearance-toggle');
    await page.check('document.getElementById("ha-appearance").open');await page.back();
    await turn(1);await record('group',true);
    await page.tap('button[data-mobile-view=reading]');
    await record('reader',true,true);
    await turn(3);await record('reader-reverse',true,true);
    await page.tap('button[data-mobile-view=map]');
    await record('group-reverse',true);
    await page.tap(explore);await page.tap(input);await wait(650);
    shot(dir,'keyboard');
    if(shell('dumpsys','input_method').includes('mInputShown=true'))await page.back();
    await page.check('document.getElementById("atlas-explore").open');
    await page.back(lijiang);
    await wait(800);await record('after-keyboard',true);
    await turn(0);await page.back();
    await page.check('document.getElementById("atlas-explore").open');
    assert.equal((await page.snapshot()).query,'丽江');
    await page.back(home);
    console.log('PASS native portrait alignment, both landscape orientations, split view, keyboard and return');
  }catch(e){shot(dir,'failure');throw e}
  finally{page.close();set('user_rotation',original);set('accelerometer_rotation',automatic)}
}
run().catch(error=>{console.error(error);process.exitCode=1});
