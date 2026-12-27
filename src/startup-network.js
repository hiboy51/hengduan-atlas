(() => {
  const pack=ATLAS_OVERVIEW_PACK;
  const zipped=typeof DecompressionStream==='function';
  const [url,total]=zipped?pack.gzip:pack.raw;
  const state=window.atlasOpeningState={download};
  window.atlasOpeningFailed=()=>{
    state.failed=true;
    state.paint?.();
  };
  addEventListener('error',event=>{
    if(event.target instanceof HTMLScriptElement&&event.target.defer&&
       /\/tiles\/atlas-[0-9a-f]{12}\.js$/.test(new URL(event.target.src).pathname)){
      window.atlasOpeningFailed();
    }
  },true);

  // Count the decoded HTTP response body. The build knows its exact size even
  // when a host applies transfer compression or omits Content-Length.
  async function download(path,report,signal){
    const backdrop=/^tiles\/(regional|overview-context)-/.test(path);
    const response=await fetch(path,{priority:backdrop?'low':'auto',signal});
    if(!response.ok) throw new Error('Map data '+response.status);
    if(!response.body||typeof TransformStream!=='function') return response;
    let loaded=0;
    return new Response(response.body.pipeThrough(new TransformStream({
      transform(chunk,controller){
        loaded+=chunk.byteLength;
        report(loaded);
        controller.enqueue(chunk);
      }
    })));
  }
  window.atlasDownloadTile=(path,report,signal)=>download(path,report,signal).then(response=>response.json());

  async function readOverview(){
    const response=await download(url,loaded=>{
      const percent=Math.min(99,Math.floor(100*loaded/total));
      if(state.percent!==percent){
        state.percent=percent;
        state.paint?.();
      }
    });
    const bytes=await (zipped?new Response(response.body.pipeThrough(new DecompressionStream('gzip'))):response).arrayBuffer();
    if(bytes.byteLength!==pack.raw[1]) throw new Error('Incomplete overview');
    const size=new DataView(bytes).getUint32(0,true);
    const payload=new DataView(bytes,4+size);
    const paths=[];
    const data=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)),(_,value)=>{
      if(value?.$path===undefined) return value;
      if(!Array.isArray(value.$path)||value.$path.length!==6||!value.$path.every(Number.isSafeInteger)){
        throw new Error('Invalid map path header');
      }
      let [pos,end,width,scale,x,y]=value.$path;
      if((width!==2&&width!==4)||scale<=0||pos<0||end<pos||end>payload.byteLength||(end-pos)%(2*width)){
        throw new Error('Invalid map path');
      }
      paths.push([pos,end]);
      const line=[[x/scale,y/scale]];
      const delta=i=>width===2?payload.getInt16(i,true):payload.getInt32(i,true);
      for(;pos<end;pos+=2*width){
        x+=delta(pos);
        y+=delta(pos+width);
        line.push([x/scale,y/scale]);
      }
      return line;
    });
    let offset=4+size;
    for(const [key,length,channels] of data.planes){
      const source=new Uint8Array(bytes,offset,length);
      const result=new Uint8Array(length);
      for(let i=0,j=0;i<channels;i++){
        for(let k=i;k<length;k+=channels) result[k]=source[j++];
        if(key==='ridge'){
          // Reverse the per-channel and adjacent-colour differences, modulo 256.
          for(let pass=i===3?2:1;pass>0;pass--){
            for(let k=i+channels;k<length;k+=channels) result[k]+=result[k-channels];
          }
          if(i===1||i===2) for(let k=i;k<length;k+=channels) result[k]+=result[k-1];
        }
      }
      data[key]=result;
      offset+=length;
    }
    // Numeric object keys may be visited in a different order than on disk.
    let expected=data.pathStart;
    if(expected!==offset-4-size) throw new Error('Invalid overview');
    for(const [start,end] of paths.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
      if(start!==expected) throw new Error('Invalid path range');
      expected=end;
    }
    if(expected!==payload.byteLength) throw new Error('Invalid overview');
    if(data.crop){
      const [start,stride,width,rows]=data.crop;
      data.region=new Uint8Array(width*rows);
      for(let i=0,at=start;i<rows;i++,at+=stride){
        data.region.set(data.context.subarray(at,at+width),i*width);
      }
    }
    state.ready=true;
    state.paint?.();
    return data;
  }
  // Start alongside the deferred script. Never wait for a landmark to display
  // the interactive map, and never execute downloaded data as code.
  window.atlasOpening=readOverview().catch(error=>{
    window.atlasOpeningFailed();
    console.error(error);
    return null;
  });
  const closeupLinks=ATLAS_CLOSEUP_LINKS;
  const groupLinks=ATLAS_GROUP_LINKS;
  const route=new URLSearchParams(location.hash.slice(1));
  if(route.has('topic')) return;
  const place=route.get('place'),group=route.get('group');
  const layers=ATLAS_LAYER_URLS;
  const detail=route.get('detail')==='1'?group+'/'+route.get('member'):null;
  const index=Object.hasOwn(groupLinks,detail)?groupLinks[detail]:Object.hasOwn(groupLinks,group)?groupLinks[group]:
    (Object.hasOwn(closeupLinks,place)?closeupLinks[place]:null);
  if(index===null) return;
  const early=window.atlasInitialLayer={bundle:layers[index],loaded:0,controller:new AbortController()};
  early.response=window.atlasDownloadTile(early.bundle,bytes=>{
    early.loaded=bytes;
    early.report?.(bytes);
  },early.controller.signal).catch(()=>null);
})();
