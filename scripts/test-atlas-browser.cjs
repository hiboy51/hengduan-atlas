// Check driver selection and cleanup without launching a browser.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {test}=require('node:test');
const source=fs.readFileSync(require.resolve('./atlas-browser.cjs'),'utf8');

function mock(renderer,{driver,platform='darwin',arch='arm64',timeout=false}={}){
  const events={launches:[],pagesClosed:0,closed:0};
  const page={
    async evaluate(){if(renderer instanceof Error)throw renderer;return renderer},
    async close(){events.pagesClosed++},
  };
  const browser={async newPage(){return page},async close(){events.closed++}};
  const chromium={async launch(options){events.launches.push(options);return browser}};
  const mod={exports:{}};
  vm.runInNewContext(source,{
    require(name){assert.equal(name,'playwright');return {chromium}},
    process:{platform,arch,env:{ATLAS_RENDERER:driver}},
    console:{log(){},warn(){}},module:mod,setTimeout:timeout?fn=>fn():setTimeout,clearTimeout,
  });
  return {launch:mod.exports.launchAtlasBrowser,events};
}

test('Apple Silicon selects Metal without a software fallback',async()=>{
  const {launch,events}=mock('ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)');
  const browser=await launch();
  assert.equal(events.launches.length,1);
  const options=events.launches[0];
  assert.ok(options.args.includes('--use-angle=metal'));
  assert.ok(options.args.includes('--disable-software-rasterizer'));
  assert.ok(options.ignoreDefaultArgs.includes('--enable-unsafe-swiftshader'));
  assert.equal(events.pagesClosed,1);
  assert.equal(events.closed,0);
  await browser.close();
});

for(const renderer of [null,'ANGLE SwiftShader','Metal software','llvmpipe',new Error('Invalid WebGL2 pixel')]){
  test('Metal rejects '+renderer+' and closes the probe',async()=>{
    const {launch,events}=mock(renderer,{driver:'metal'});
    await assert.rejects(launch,/Metal unavailable|Invalid WebGL2 pixel/);
    assert.deepEqual([events.launches.length,events.pagesClosed,events.closed],[1,1,1]);
  });
}

test('unknown driver fails before launch',async()=>{
  const {launch,events}=mock(null,{driver:'metla'});
  await assert.rejects(launch,/Unknown ATLAS_RENDERER/);
  assert.equal(events.launches.length,0);
});

test('Metal probe timeout closes the browser without retrying',async()=>{
  const {launch,events}=mock(new Promise(()=>{}),{timeout:true});
  await assert.rejects(launch,/WebGL2 probe timed out/);
  assert.equal(events.launches.length,1);
  assert.equal(events.closed,1);
});

test('x64 Node on macOS also checks Metal and never retries on CPU',async()=>{
  for(const driver of [undefined,'mesa']){
    const {launch,events}=mock(new Error('no GPU'),{arch:'x64',driver});
    await assert.rejects(launch,/no GPU/);
    assert.equal(events.launches.length,1);
    if(!driver)assert.ok(events.launches[0].args.includes('--use-angle=metal'));
    assert.equal(events.closed,1);
  }
});

test('Linux Mesa keeps its probe and single fallback',async()=>{
  for(const [renderer,count] of [['llvmpipe',1],[new Error('no Mesa'),2]]){
    const {launch,events}=mock(renderer,{platform:'linux',arch:'x64',driver:'mesa'});
    const browser=await launch();
    assert.equal(events.launches.length,count);
    assert.equal(events.launches[0].env.GALLIUM_DRIVER,'llvmpipe');
    if(count===2)assert.ok(events.launches[1].args.includes('--use-angle=swiftshader'));
    await browser.close();
    assert.equal(events.closed,count);
  }
});
