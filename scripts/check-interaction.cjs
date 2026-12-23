const assert=require('node:assert/strict');

// Keep Playwright's native visibility, stability and hit testing. SwiftShader
// can spend >30 s painting the previous map before it can dispatch an input.
// Count that separately from the real pointer-to-result deadline.
async function checkMapClick(button, label, verify, responseBudget = 30000) {
  const started=performance.now();
  const input=await button.evaluateHandle(node=>{
    const trace={downs:0,clicks:0}, controller=new AbortController();
    node.addEventListener('pointerdown',event=>{
      if(event.isTrusted){trace.downs++;trace.start=event.timeStamp;}
    },{capture:true,signal:controller.signal});
    node.addEventListener('click',event=>{
      if(event.isTrusted)trace.clicks++;
    },{capture:true,signal:controller.signal});
    return {trace,controller};
  },undefined,{timeout:20000});
  try {
    await button.click({timeout:60000});
    const trace=await input.evaluate(t=>t.trace);
    assert.equal(trace.downs,1,label+' requires one trusted pointerdown');
    assert.equal(trace.clicks,1,label+' requires one trusted click');
    const elapsed=()=>input.evaluate(t=>performance.now()-t.trace.start);
    const remaining=responseBudget-await elapsed();
    assert.ok(remaining>0,label+' input exceeded '+responseBudget+' ms');
    await verify(remaining);
    const response=await elapsed();
    console.log(label,'pointer to result',Math.round(response),'ms, with preparation',Math.round(performance.now()-started),'ms');
    assert.ok(response>=0&&response<=responseBudget,label+' response exceeded '+responseBudget+' ms');
  } finally {
    await input.evaluate(t=>t.controller.abort());
    await input.dispose();
  }
}

// The atlas can set data-mobile-view on the map container too. Always
// exercise the button and verify that the reading panel is usable.
async function checkReadingClick(page,responseBudget=30000){
  const reading=page.locator('button[data-mobile-view=reading]');
  await checkMapClick(reading,'open reading panel',budget=>page.waitForFunction(()=>{
    const button=document.querySelector('button[data-mobile-view=reading]');
    const panel=document.querySelector('#ha-reading-panel');
    return button?.getAttribute('aria-pressed')==='true'&&panel&&!panel.inert&&
      panel.clientWidth>0&&panel.clientHeight>0&&getComputedStyle(panel).visibility==='visible';
  },null,{polling:80,timeout:budget}),responseBudget);
}

// The page may keep an image request open forever. Bound both the lookup and decode.
async function checkImageDecode(image,timeout){
  await image.evaluate(async (node,ms)=>{
    let timer;
    const deadline=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Image did not decode: '+node.alt)),ms);
    });
    try{await Promise.race([node.decode(),deadline]);}
    finally{clearTimeout(timer);}
  },timeout,{timeout});
}
module.exports={checkMapClick,checkReadingClick,checkImageDecode};
