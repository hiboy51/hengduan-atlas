// Accumulate the part of a gesture beyond the regional scale stop. Normal
// zoom/pan belongs to OrbitControls until the national threshold is crossed.
const touches=new Map();
let draining=false,pinch=null,wheel=null,returnPose=null;
function gesture(){
  // Restore the reader's overview, not the half-completed last pinch frame.
  return {pose:{...camera},zoom:Math.max(1,camera.zoom)};
}
function cancelPending(){
  requestId++;
  if(!active())returnPose=null;
  message('');
}
function reset(){
  cancelPending();
  wheel=pinch=null;
  if(active()||locked()){restorePose();finish(false)}
}
function restorePose(){
  if(returnPose){
    Object.assign(camera,returnPose);
    returnPose=null;
    nextPose=true;
    scheduleNavigationSnapshot();
  }
}
function enterRegion(){
  if(mode==='national')start('inward');
}
target.addEventListener('click',enterRegion);
const inputTarget=e=>e.target===canvas||labels.contains(e.target)||e.target.closest?.('.range-labels,.pins');
function block(event){
  if(event.cancelable)event.preventDefault();
  event.stopImmediatePropagation();
}
// Do not intercept pointerup or pointercancel. OrbitControls must release
// pointers already captured before a pinch changed scale.
for(const type of ['pointerdown','click','keydown','wheel','touchstart']){
  root.addEventListener(type,event=>{
    if(locked())return block(event);
    if(type==='click'&&(active()||loading)&&!inputTarget(event)&&
        event.target.closest('[data-mode],[data-story],#ha-reading-panel button,.chapter-jump,.sheet-tabs button')){
      reset();
    }
  },{capture:true,passive:false});
}
window.addEventListener('popstate',()=>{returnPose=null;reset()});
window.addEventListener('blur',()=>{
  touches.clear();
  pinch=wheel=null;
  draining=false;
  const view=rendererCache.get(canvas);
  if(view&&!active())view.orbit.enabled=true;
});
scene.addEventListener('wheel',event=>{
  if(!inputTarget(event)||!eligible()||flight||event.metaKey)return;
  const dy=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?100:1)*(event.ctrlKey?10:1);
  const now=performance.now();
  if(!wheel||now-wheel.time>340||Math.sign(dy)!==Math.sign(wheel.sum)){
    wheel={sum:0,...gesture()};
  }
  wheel.sum+=dy;
  wheel.time=now;
  if(active()){
    block(event);
    if(wheel.sum<=-135){wheel=null;enterRegion()}
  }else if(dy<0){
    cancelPending();
  }else if(wheel.sum>=Math.log(wheel.zoom)/.00042+205){
    block(event);
    const pose=wheel.pose;
    wheel=null;
    outward(pose);
  }
},{capture:true,passive:false});
scene.addEventListener('pointerdown',event=>{
  if(!eligible()||!inputTarget(event))return;
  if(loading&&!first)cancelPending();
  if(event.pointerType!=='touch')return;
  touches.set(event.pointerId,[event.clientX,event.clientY]);
  if(touches.size===2){
    pinch={span:span(),...gesture()};
  }
},true);
function span(){
  const [a,b]=touches.values();
  return Math.hypot(a[0]-b[0],a[1]-b[1]);
}
document.addEventListener('pointermove',event=>{
  if(!touches.has(event.pointerId))return;
  touches.set(event.pointerId,[event.clientX,event.clientY]);
  if(draining||locked()||!pinch||touches.size!==2||!eligible()||flight)return;
  const ratio=span()/Math.max(1,pinch.span);
  if(pinch.pending){
    if(ratio>pinch.pending*1.15){
      cancelPending();
      pinch=null;
    }
  }else if(active()&&ratio>1.15){
    enterRegion();
  }else if(!active()&&pinch.zoom*ratio**.82<.88){
    const pose=pinch.pose;
    pinch.pending=ratio;
    outward(pose);
  }
},true);
function release(event){
  if(!touches.delete(event.pointerId))return;
  if(touches.size<2)pinch=null;
  if(touches.size)return;
  draining=false;
  const view=rendererCache.get(canvas);
  if(view&&!active())view.orbit.enabled=true;
}
document.addEventListener('pointerup',release,true);
document.addEventListener('pointercancel',release,true);
canvas.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.metaKey||event.altKey||!eligible()||flight)return;
  if(loading&&!first&&event.key!=='-')cancelPending();
  if(event.key==='-'&&!active()){block(event);outward()}
  else if(active()&&['+','=','Enter','Escape'].includes(event.key)){block(event);enterRegion()}
},true);
