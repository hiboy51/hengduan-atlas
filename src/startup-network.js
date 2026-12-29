(() => {
  /* @mobile if(!Object.hasOwn)Object.defineProperty(Object,'hasOwn',{
    value:(item,key)=>Object.prototype.hasOwnProperty.call(item,key),configurable:true,writable:true
  }); */
  const pack=ATLAS_OVERVIEW_PACK;
  const zipped=typeof DecompressionStream==='function';
  const [url,total]=zipped?pack.gzip:pack.raw;
  const state=window.atlasOpeningState={download};
  window.atlasOpeningFailed=()=>{
    /* @mobile if(!state.failed)window.AtlasBridge?.postMessage(JSON.stringify({v:1,type:'loadFailed'})); */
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
    /* @web */
    const response=await fetch(path,{priority:backdrop?'low':'auto',signal});
    /* @end-web */
    /* @mobile if(typeof path!=='string'||!/^tiles\/[a-z0-9-]+-[a-f0-9]{12}\.(?:bin|json|webp)$/.test(path))throw Error('Unknown atlas path');
    const response=await fetch(path,{mode:'same-origin',redirect:'error',credentials:'omit',signal}); */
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

  // Native gzip decoding checks the trailer. Give the raw fallback the same
  // protection against accidental corruption, even on plain HTTP.
  function crc32(bytes){
    const table=new Uint32Array(256);
    for(let i=0;i<256;i++){
      let n=i;
      for(let bit=0;bit<8;bit++) n=(n>>>1)^((n&1)?0xedb88320:0);
      table[i]=n;
    }
    let crc=-1;
    for(let i=0;i<bytes.length;i++) crc=(crc>>>8)^table[(crc^bytes[i])&255];
    return ~crc>>>0;
  }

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
    if(!zipped&&crc32(new Uint8Array(bytes))!==pack.rawCrc32) throw new Error('Corrupt overview');
    const size=new DataView(bytes).getUint32(0,true);
    const payload=new DataView(bytes,4+size);
    const paths=[];
    // Each dictionary entry is one complete quoted JSON string. Compact
    // JSON escapes literal newlines and NULs, including those in CSS.
    const words=new TextDecoder().decode(new Uint8Array(bytes,4,size)).split('\n');
    const header=words.pop().replace(/\0(\d+)\0/g,(_,index)=>{
      if(!Object.hasOwn(words,index)) throw new Error('Invalid overview string');
      return words[index];
    });
    const data=JSON.parse(header,(_,value)=>{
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
      const count=length/channels;
      const stored=key==='context'?count+data.heightHighBytes:length;
      const source=new Uint8Array(bytes,offset,stored);
      const result=new Uint8Array(length);
      for(let i=0,j=0;i<channels;i++){
        if(key==='context'&&i===1){
          // Two-bit changes in the high byte, followed by the larger steps.
          let at=j+Math.ceil(count/4),value=0;
          for(let k=0;k<count;k++){
            let code=source[j+(k>>2)]>>((k&3)*2)&3;
            if(code===3)code=source[at++];
            value+=(code>>1)^-(code&1);
            result[2*k+1]=value;
          }
          if(at!==stored)throw new Error('Invalid height data');
          continue;
        }
        for(let k=i;k<length;k+=channels) result[k]=source[j++];
        if(key==='light'&&i===1) for(let k=i;k<length;k+=channels) result[k]+=result[k-1];
        if(key==='ridge'){
          // Reverse the per-channel and adjacent-colour differences, modulo 256.
          for(let pass=i===3?2:1;pass>0;pass--){
            for(let k=i+channels;k<length;k+=channels) result[k]+=result[k-channels];
          }
          if(i===1||i===2) for(let k=i;k<length;k+=channels) result[k]+=result[k-1];
        }
      }
      data[key]=result;
      offset+=stored;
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
    data.attachFiles=(key,files)=>{
      const records=data[key];
      for(const id of Object.keys(records)){
        if(!Object.hasOwn(files,id)) throw new Error('Missing atlas asset');
        Object.assign(records[id],files[id]);
      }
      return records;
    };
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
  const layers=ATLAS_LAYER_STEMS;
  const detail=route.get('detail')==='1'?group+'/'+route.get('member'):null;
  const index=Object.hasOwn(groupLinks,detail)?groupLinks[detail]:Object.hasOwn(groupLinks,group)?groupLinks[group]:
    (Object.hasOwn(closeupLinks,place)?closeupLinks[place]:null);
  if(index===null) return;
  const early=window.atlasInitialLayer={bundle:'tiles/'+layers[index]+'.json',loaded:0,controller:new AbortController()};
  early.response=window.atlasDownloadTile(early.bundle,bytes=>{
    early.loaded=bytes;
    early.report?.(bytes);
  },early.controller.signal).catch(()=>null);
})();
