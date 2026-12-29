// ANDROID_SERIAL=emulator-5572 node scripts/android-fonts.cjs
// For an isolated phone emulator at the debug atlas root. Uses the actual
// Android font setting. CSS zoom alone does not reproduce WebView textZoom.
const {connect,shell,wait,shot}=require('./android-webview.cjs');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const dir='dist/android-fonts/'+new Date().toISOString().replace(/:/g,'-');
const root='#story=overview',ridge=root+'&range=shaluli',group='#group=genie-south';
const settings=['font_scale','user_rotation','accelerometer_rotation'];
const get=key=>shell('settings','get','system',key);
const set=(key,val)=>val==='null'?shell('settings','delete','system',key):shell('settings','put','system',key,val);
function measure(){
  const $=s=>document.querySelector(s),rect=el=>el.getBoundingClientRect();
  const visible=el=>el&&el.clientWidth&&getComputedStyle(el).visibility==='visible';
  const bad=[],buttons=[];
  const nodes=document.querySelectorAll('.head button, .mobile-map-switch button, .mobile-place-rail button, '+
    '.mobile-camera-tools button, .camera-actions button, .camera-actions summary');
  for(const button of nodes){
    if(!visible(button))continue;
    const r=rect(button),center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    const name=button.getAttribute('aria-label')||button.innerText.trim();
    buttons.push([name,r.width,r.height]);
    // The switch has an underline outside its 44px hit target. Measure the
    // actual text lines rather than including decorative pseudo-elements.
    const walker=document.createTreeWalker(button,NodeFilter.SHOW_TEXT);
    let clipped=false;
    for(let label=walker.nextNode();label;label=walker.nextNode()){
      if(!label.textContent.trim())continue;
      const range=document.createRange();
      range.selectNodeContents(label);
      for(const line of range.getClientRects())if(line.width&&line.height&&
        (line.top<r.top-1||line.bottom>r.bottom+1||line.left<r.left-1||line.right>r.right+1))clipped=true;
    }
    if(!button.contains(center)||r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
        button.scrollWidth>button.clientWidth+1||clipped){
      bad.push([name,'clipped or obscured',r.x,r.y,r.width,r.height,button.scrollWidth,button.scrollHeight]);
    }
    if(innerWidth>innerHeight&&(r.width<43.5||r.height<43.5))bad.push([name,'small target',r.width,r.height]);
  }
  for(const selector of ['.head','.mobile-map-switch','#ha-reading-panel']){
    const el=$(selector);
    if(visible(el)&&el.scrollWidth>el.clientWidth+1)bad.push([selector,'overflow',el.clientWidth,el.scrollWidth]);
  }
  const body=$('#ha-description'),canvas=$('#ha-scene>canvas');
  return {hash:location.hash,root:parseFloat(getComputedStyle(document.documentElement).fontSize),
    body:visible(body)?parseFloat(getComputedStyle(body).fontSize):null,viewport:[innerWidth,innerHeight],
    canvas:[canvas.clientWidth,canvas.clientHeight],theme:$('#hengduan-atlas').dataset.theme,bad,buttons};
}
async function run(){
  const old=settings.map(get);
  const records=[];
  let d;
  fs.mkdirSync(dir,{recursive:true});
  console.log(dir,process.env.ANDROID_SERIAL);
  try{
    set('accelerometer_rotation',0);
    for(const scale of [1,1.5,2]){
      set('user_rotation',0);
      set('font_scale',scale);
      await wait(2400);
      d=await connect();
      await d.at(root);
      await d.check('!!document.querySelector("#ha-scene>canvas")?.dataset.mode&&!document.querySelector("[data-atlas-loading]")');
      await wait(850);
      const checkpoint=async name=>{
        const state=await d.js('('+measure.toString()+')()');
        records.push({scale,name,...state});
        fs.writeFileSync(dir+'/report.json',JSON.stringify(records,null,2)+'\n');
        shot(dir,scale+'-'+name);
        console.log(scale,name,state.viewport,state.root,state.body,state.bad);
        assert.equal(state.root,16*scale);
        if(name==='reading')assert.equal(state.body,state.root);
        assert.deepEqual(state.bad,[]);
        assert.deepEqual(d.errors,[]);
      };
      await checkpoint('portrait');
      set('user_rotation',1);
      await d.check('innerWidth>innerHeight');
      await wait(1000);
      await checkpoint('landscape');
      await d.tap('.range-marker[data-mountain=shaluli]',ridge);
      await wait(1300);
      await d.tap('[data-geography-label=genie-south]',group);
      await wait(1400);
      await checkpoint('group');
      await d.tap('button[data-mobile-view=reading]');
      await wait(400);
      await checkpoint('reading');
      await d.back(ridge);
      await d.back(root);
      await wait(1100);
      d.close();d=null;
    }
    console.log('PASS portrait, landscape, group, split reading at Android font scales 1, 1.5 and 2');
  }catch(e){shot(dir,'failure');throw e}
  finally{
    d?.close();
    settings.forEach((key,i)=>set(key,old[i]));
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
