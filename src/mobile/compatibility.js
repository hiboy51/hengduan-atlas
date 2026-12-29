// Some Android 10 installations have WebGL2 but predate ES2022 collection helpers.
for(const target of [Array.prototype,String.prototype,Object.getPrototypeOf(Uint8Array.prototype)]){
  if(target.at)continue;
  Object.defineProperty(target,'at',{configurable:true,writable:true,value(index){
    const n=Math.trunc(Number(index))||0;
    return this[n>=0?n:this.length+n];
  }});
}
if(!('inert' in HTMLElement.prototype)){
  Object.defineProperty(HTMLElement.prototype,'inert',{
    configurable:true,get(){return this.hasAttribute('inert')},
    set(value){this.toggleAttribute('inert',value)}
  });
}

// Earlier WebViews can run WebGL2 but have no dynamic viewport units or
// parent selectors. Match the native, already inset viewport and mirror just
// the controls that determine which parts of the map can be reached.
if(!CSS.supports('height','100dvh'))data.css=data.css.replace(/([0-9])[dsl]vh/g,'$1vh');
if(!CSS.supports('selector(:has(*))')){
  data.css=data.css
    .replaceAll(':has(#ha-map-view[data-mobile-view=reading])','[data-app-reading]')
    .replaceAll(':has(.locator-controls:not([hidden]))','[data-app-locator]')
    .replaceAll(':has(.reading-cover:not([hidden]))','[data-app-cover]')
    .replaceAll('.mobile-context-tools:has(>:not([hidden]))','.mobile-context-tools[data-app-facts]')
    .replaceAll('[data-locator-map]:has(+.locator-scales:not([hidden]))','[data-locator-map]:not(.place-locator)');
}
