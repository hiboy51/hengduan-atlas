// Do not ask a line balancer to guess where a geographic proper name ends.
const geographicPhrases={
  '贡嘎山与周边':['贡嘎山','与周边'],
  '雅拉雪山与周边':['雅拉雪山','与周边'],
  '梅里雪山与周边':['梅里雪山','与周边'],
  '四姑娘山四峰':['四姑娘山','四峰'],
  '亚丁三神山':['亚丁','三神山'],
  '玉龙雪山与虎跳峡':['玉龙雪山','与虎跳峡'],
  '长青春科尔寺':['长青春科尔寺'],
  '17号冰川':['17号冰川']
};
function geographicParts(value){
  if(Object.hasOwn(geographicPhrases,value)) return geographicPhrases[value];
  const endpoints=/^(从.+?)(到.+)$/.exec(value);
  if(endpoints) return endpoints.slice(1);
  const boundary=/^(.{3,}?)(营地观景区|观景台|观景点|观雪台|空中花园|垭口|冰川|峡谷|山口|草甸|古城)$/.exec(value);
  return boundary?boundary.slice(1):[value];
}
function geographicToken(text,separator=''){
  const part=document.createElement('bdi');
  part.className='geographic-token';
  part.textContent=text;
  if(separator){
    const punctuation=document.createElement('span');
    punctuation.className='geographic-separator';
    punctuation.setAttribute('aria-hidden','true');
    punctuation.textContent=separator;
    part.append(punctuation);
  }
  return part;
}
function refreshGeographicSeparators(node){
  for(const separator of node.querySelectorAll('.geographic-separator')){
    const current=separator.parentElement,next=current.nextElementSibling?.nextElementSibling;
    if(next?.classList.contains('geographic-token')){
      const dot=separator.getBoundingClientRect(),following=next.getBoundingClientRect();
      // Visibility leaves the measured width unchanged, so this cannot trigger reflow.
      separator.style.visibility=following.top>dot.top+dot.height*.4?'hidden':'';
    }
  }
}
const geographicResize=new ResizeObserver(entries=>{
  for(const entry of entries) refreshGeographicSeparators(entry.target);
});
function setGeographicText(node,value){
  const sections=value.split(' · ');
  const tokens=sections.flatMap((section,index)=>{
    const parts=geographicParts(section);
    return parts.map((part,i)=>geographicToken(part,index<sections.length-1&&i===parts.length-1?' · ':''));
  });
  node.replaceChildren(...tokens.flatMap((part,index)=>index?[document.createElement('wbr'),part]:[part]));
  if(node.id==='ha-title'||node.id==='ha-tag'){
    geographicResize.observe(node);
    requestAnimationFrame(()=>refreshGeographicSeparators(node));
  }
}
function setPlaceEyebrow(node,types,name,alternate){
  setGeographicText(node,types);
  if(alternate&&alternate.trim()!==name.trim()){
    const [last]=Array.from(node.querySelectorAll('.geographic-token')).slice(-1);
    const separator=document.createElement('span');
    separator.className='geographic-separator';
    separator.setAttribute('aria-hidden','true');
    separator.textContent=' / ';
    last.append(separator);
    node.append(document.createElement('wbr'),geographicToken(alternate));
  }
}

// Keep a question and its lead-in in separate phrases when they no longer
// fit on one line. Each phrase can itself wrap on a narrow or enlarged page.
function setArticleHeading(node,title){
  const phrases=title.match(/[^，]+，?/g)||[title];
  node.replaceChildren(...phrases.map(text=>{
    const phrase=document.createElement('span');
    phrase.textContent=text;
    return phrase;
  }));
}
