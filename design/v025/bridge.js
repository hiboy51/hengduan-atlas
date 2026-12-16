// Only embedded in the proof. Switch the terrain material in place.
let proofEdition=1,proofField=null;
function proofState(){
  root.dataset.edition=String(proofEdition);
  queueRender();
}
if (window.parent!==window) {
  window.addEventListener('message',event=>{
    const action=event.data;
    if(event.source!==window.parent||action?.type!=='atlas-edition')return;
    if([0,1,2].includes(action.edition))proofEdition=action.edition;
    root.toggleAttribute('data-unlettered',!!action.clean);
    proofState();
  });
}
const exposureMap=new Image();
exposureMap.onload=function showEdition(){
  if(!canvas.dataset.mode){requestAnimationFrame(showEdition);return}
  if(canvas.dataset.mode==='relief'){
    window.parent.postMessage({type:'atlas-flat'},'*');
    return;
  }
  proofField=new T.Texture(exposureMap);
  proofField.flipY=false;
  proofField.minFilter=T.LinearMipmapLinearFilter;
  proofField.needsUpdate=true;
  proofState();
  window.parent.postMessage({type:'atlas-ready'},'*');
};
exposureMap.onerror=()=>window.parent.postMessage({type:'atlas-flat'},'*');
exposureMap.src='field.webp';
function syncProofLabels(){
  const visible=root.dataset.view==='story' && root.dataset.chapter==='overview' && !scene.dataset.range;
  window.parent.postMessage({type:'atlas-overview',visible},'*');
}
const proofWatch=new MutationObserver(syncProofLabels);
proofWatch.observe(root,{attributes:true,attributeFilter:['data-view','data-chapter']});
proofWatch.observe(scene,{attributes:true,attributeFilter:['data-range']});
syncProofLabels();
