// Select the driver before opening an atlas page. Keep all viewport and page
// assertions identical across drivers.
const {chromium}=require('playwright');

async function probe(browser){
  const page=await browser.newPage();
  try{
    return await page.evaluate(()=>{
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=1;
      const gl=canvas.getContext('webgl2');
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

async function checkedRenderer(browser){
  let timer;
  try{
    return await Promise.race([
      probe(browser),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('WebGL2 probe timed out')),15000)}),
    ]);
  }finally{clearTimeout(timer)}
}

async function launchAtlasBrowser(){
  // Include x64 Node under Rosetta on Apple Silicon.
  const mac=process.platform==='darwin';
  const driver=process.env.ATLAS_RENDERER||(mac?'metal':'swiftshader');
  if(driver==='metal'){
    // Software WebGL can saturate every CPU core for the duration of a tour.
    // Refuse software fallback even when the requested GPU cannot initialize.
    const browser=await chromium.launch({
      ignoreDefaultArgs:['--enable-unsafe-swiftshader'],
      args:['--enable-gpu','--use-gl=angle','--use-angle=metal','--disable-software-rasterizer'],
      timeout:15000,
    });
    try{
      const renderer=await checkedRenderer(browser);
      if(!/Metal/i.test(renderer)||/swiftshader|llvmpipe|software/i.test(renderer))throw new Error('Metal unavailable: '+renderer);
      console.log('WebGL2 driver:',renderer);
      return browser;
    }catch(error){
      await browser.close();
      throw error;
    }
  }
  if(driver==='mesa'){
    let browser;
    try{
      browser=await chromium.launch({
        ignoreDefaultArgs:['--enable-unsafe-swiftshader'],
        env:{...process.env,LIBGL_ALWAYS_SOFTWARE:'true',GALLIUM_DRIVER:'llvmpipe'},
        args:['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl'],
        timeout:15000,
      });
      const renderer=await checkedRenderer(browser);
      if(!/llvmpipe/i.test(renderer)||/swiftshader/i.test(renderer))throw new Error('Unexpected renderer: '+renderer);
      console.log('WebGL2 driver:',renderer);
      return browser;
    }catch(error){
      // Capability fallback only. A failed atlas test never changes drivers.
      if(browser)await browser.close();
      if(mac)throw error;
      console.warn('Mesa probe failed, using SwiftShader:',error.message);
    }
  }
  if(driver!=='swiftshader'&&driver!=='mesa')throw new Error('Unknown ATLAS_RENDERER: '+driver);
  return chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
}
module.exports={launchAtlasBrowser};
