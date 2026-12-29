// A source address remains readable in place, even without the native host.
// Reuse the existing caption and attribution elements, including reused links.
const offlineDownload=window.atlasOpeningState.download;
function offlineCredit(node,url,label){
  if(label!==undefined)node.textContent=label;
  if(node.nextElementSibling?.classList.contains('offline-address'))node.nextElementSibling.remove();
  node.removeAttribute('href');
  node.removeAttribute('target');
  node.dataset.credit=url;
  node.setAttribute('role','button');
  node.setAttribute('aria-expanded','false');
  node.tabIndex=0;
  return node;
}
for(const item of root.querySelectorAll('[data-credit]'))offlineCredit(item,item.dataset.credit);
root.addEventListener('keydown',event=>{
  const item=event.target.closest('[data-credit]');
  if(item&&!event.repeat&&(event.key===' '||event.key==='Enter')){
    event.preventDefault();
    item.click();
  }
});
root.addEventListener('click',event=>{
  const item=event.target.closest('[data-credit]');
  if(!item)return;
  event.preventDefault();
  const open=item.getAttribute('aria-expanded')==='true';
  if(open){
    if(item.nextElementSibling?.classList.contains('offline-address'))item.nextElementSibling.remove();
  }else{
    const address=document.createElement('span');
    address.className='offline-address';
    address.textContent=item.dataset.credit;
    item.after(address);
  }
  item.setAttribute('aria-expanded',String(!open));
});
// Only fragment links belong to the reader. A newly introduced or stale
// external anchor must never open a browser, a new window or a file picker.
for(const type of ['click','auxclick']){
  document.addEventListener(type,event=>{
    const link=event.target.closest('a[href]');
    if(link&&(!link.getAttribute('href').startsWith('#')||link.hasAttribute('target')))event.preventDefault();
  },true);
}
