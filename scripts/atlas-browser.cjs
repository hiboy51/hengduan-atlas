// All atlas smoke tests run Chromium with the same viewport and WebGL settings
// they request. Select the Linux driver before opening any atlas page.
const {chromium}=require('playwright');

async function probe(browser){
  const page=await browser.newPage();
  try{
    return await page.evaluate(()=>{
      const gl=document.createElement('canvas').getContext('webgl2');
      if(!gl)throw new Error('WebGL2 unavailable');
      const extension=gl.getExtension('WEBGL_debug_renderer_info');
      const renderer=extension&&gl.getParameter(extension.UNMASKED_RENDERER_WEBGL);
      const pixel=new Uint8Array(4);
      gl.clearColor(0,1,0,1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      if(gl.getError()!==gl.NO_ERROR||pixel.join()!=='0,255,0,255')throw new Error('Invalid WebGL2 pixel');
      return renderer;
    });
  }finally{await page.close()}
}

async function launchAtlasBrowser(){
  if(process.env.ATLAS_RENDERER==='mesa'){
    let browser,timer;
    try{
      browser=await chromium.launch({
        ignoreDefaultArgs:['--enable-unsafe-swiftshader'],
        env:{...process.env,LIBGL_ALWAYS_SOFTWARE:'true',GALLIUM_DRIVER:'llvmpipe'},
        args:['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl'],
        timeout:15000,
      });
      const renderer=await Promise.race([
        probe(browser),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('WebGL2 probe timed out')),15000)}),
      ]);
      if(!/llvmpipe/i.test(renderer)||/swiftshader/i.test(renderer))throw new Error('Unexpected renderer: '+renderer);
      console.log('WebGL2 driver:',renderer);
      return browser;
    }catch(error){
      // Capability fallback only. A failed atlas test never changes drivers.
      if(browser)await browser.close();
      console.warn('Mesa probe failed, using SwiftShader:',error.message);
    }finally{clearTimeout(timer)}
  }
  return chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
}
module.exports={launchAtlasBrowser};
