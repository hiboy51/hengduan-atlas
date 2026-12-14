// Review-only embellishments. Keep the published map and its history in the frame.
function decorate(doc,win,root){
  const q=s=>doc.querySelector(s);
  const insert=(el,pos,html)=>el.insertAdjacentHTML(pos,html);
  const intro=q('.map-intro'),original=intro.textContent;
  const mark='<svg class="ed mark" viewBox="0 0 48 43" aria-hidden="true"><circle cx="35" cy="8" r="5" fill="var(--rust)"/><path d="M1 32 15 11l4 6 5-13 18 28H1zm10-5 5-8 3 4 5-11 8 13-8-6-5 9-4-4zM2 36h39l-9 3H11Z" fill="currentColor" fill-rule="evenodd"/></svg>';
  insert(q('.mast'),'afterbegin',mark);
  insert(q('.reading-header'),'beforeend',`<figure class="ed frontis">
    <button type="button" aria-label="进入贡嘎山卫星近景"><img alt="从西面看贡嘎主峰与雪壁"><span>贡嘎山　↗</span></button>
    <figcaption>贡嘎西壁 · 版面裁切　<a href="https://commons.wikimedia.org/wiki/File:Minya_Konka_West_Summit_Range.JPG" target="_blank" rel="noopener">Kogo</a> · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-sa/3.0">CC BY-SA 3.0</a></figcaption></figure>`);
  q('.frontis img').src=q('#atlas-explore [data-kind=peak] img').src;
  q('.frontis button').onclick=()=>q('.featured-landmark button')?.click();
  // The folds are a schematic, not a topographic cross section. Outlet names
  // follow the overview essay and the directory's principal river entries.
  function triptych(){
    let paths='';
    for(let i=0;i<4;i++){
      const x=i*117-6,high=[51,31,47,20][i];
      paths+='<g transform="translate('+x+' 0)"><path fill="#375b52" d="M-43 125 -15 79 2 '+high+' 19 63 27 62 55 126Z"/>';
      for(let j=0;j<12;j++){
        const v=j*3;
        paths+='<path d="M'+(1+v*.14)+' '+(high+2+v*.95)+' l'+(-5+v*.05)+' 13 -6 4 '+(-26+v*.93)+' '+(98-high-v*.55)+'" fill="none" stroke="#e6e6cb" stroke-width=".75"/>';
      }
      paths+='<path fill="#fffdf0" d="M-8 '+(high+18)+' 2 '+high+' 11 '+(high+15)+' 3 '+(high+9)+' 1 '+(high+14)+' 0 '+(high+9)+'Z"/></g>';
    }
    return `<figure class="ed plate"><svg viewBox="0 0 360 203" role="img" aria-label="三江下游去向示意，由西向东为怒江、澜沧江、金沙江">
      <defs><linearGradient id="skypaper" x2="0" y2="1"><stop stop-color="#d4e1d8"/><stop offset="1" stop-color="#f5ead2"/></linearGradient>
      <pattern id="waves" width="18" height="6" patternUnits="userSpaceOnUse"><path d="M0 3 Q4 0 9 3 T18 3" fill="none" stroke="#649793" stroke-width=".8"/></pattern></defs>
      <path fill="url(#skypaper)" d="M0 0H360V131H0Z"/><circle cx="253" cy="40" r="23" fill="#ce6234"/>
      <path fill="#a5baac" d="M0 64 27 28 59 62 80 44 114 70 162 23 177 41 182 39 212 78 238 65 268 76 297 41 322 59 351 31 360 50V128H0Z"/>
      <path fill="#759383" d="M0 80 39 67 60 91 110 48 181 90 203 56 245 90 278 60 322 83 360 61V133H0Z"/>
      <path fill="#e6e9dc" d="M0 124H360V203H0Z"/>${paths}
      <path fill="url(#waves)" d="M0 179H360V203H0Z"/>
      ${['怒江','澜沧江','金沙江'].map((name,i)=>`<g transform="translate(${54+117*i} 0)">
        <path d="M-2 88 Q18 98 -6 107 T0 126V157" stroke="#f6f2dd" stroke-width="6" fill="none"/>
        <path d="M-2 88 Q18 98 -6 107 T0 126V157" stroke="#287888" stroke-width="2.6" fill="none"/>
        <path d="M-4 152 0 159 4 152" fill="#287888"/>
        <rect x="-25" y="121" width="50" height="21" rx="1" fill="#185969"/>
        <g text-anchor="middle" font-size="12" font-weight="600"><text y="136" fill="white">${name}</text><text y="174" fill="#204742">${['安达曼海','南海','东海'][i]}</text></g></g>`).join('')}
      </svg><figcaption>图 01　／　三江下游去向示意　·　自西向东排列</figcaption></figure>`;
  }
  insert(q('.reading-header'),'beforeend',triptych());
  const hooks=[['#ha-title','三条大江，三片海','雪峰下的三条江'],
    ['#ha-tag','01　／　横断山脉','横断山脉　·　序章'],
    ['#ha-description','怒江、澜沧江和金沙江，在滇西北并肩向南。江水相隔不过几道山岭，怎么会流向三片海？','在青藏高原东南缘，三条江挤进相邻的深谷。沿江南下，它们却分别流向安达曼海、南海和东海。'],
    ['#ha-knowledge .article-passage:first-child h2','山岭南北走，江水沿谷行','横过七脉六江'],
    ['#ha-knowledge .article-passage:first-child p','青藏高原东南缘，横断山脉纵贯川西、藏东南与滇西北。构造变形影响山岭的走向，流水下切加深河谷。几道山岭隔开了三条江。金沙江是长江上游，澜沧江和怒江出境后分别称湄公河和萨尔温江。','横断山脉纵贯川西、藏东南与滇西北。山岭大致南北延伸，流水沿谷下切。沿东西方向穿越，刚下到江边，又得爬上下一道山脊。'],
    ['#ha-river-guide h2','七脉六江之间，找贡嘎','从河谷望向雪峰'],
    ['#ha-river-guide p','在雅砻江与大渡河之间找到大雪山。转到贡嘎山东坡，看冰舌怎样沿海螺沟伸进森林。','在雅砻江和大渡河之间，贡嘎山从群峰中升起。山的东坡，为什么海螺沟的冰舌能一直伸进森林？']];
  const saved=new WeakMap();
  const diagram=`<figure class="ed iceprint"><svg viewBox="0 0 360 162" role="img" aria-label="冰从高处的积累区沿谷地下移，流入低处的消融区">
    <path fill="#b7c7c0" d="M0 98 24 60 42 74 85 11 109 42 118 34 165 97 210 116 270 61 302 97 320 72 360 107V149H0Z"/>
    <path fill="#fcfaf1" d="M45 70 85 11 109 42 118 34 140 63 116 51 111 65 86 35 73 61 70 53Z"/>
    <path fill="#3c615d" d="M0 104 30 68 49 83 70 54 89 68 153 104 207 119 242 95 281 124 303 103 320 119 354 89 360 110V149H0Z"/>
    <path fill="#c4e8e5" d="M69 53 84 35 147 85Q195 119 253 121L307 139Q217 140 154 111L90 79Z"/>
    <path stroke="#fff" fill="none" d="M94 51Q155 112 231 122m-132-61Q154 116 250 129m-129-45q72 47 121 48"/>
    <path fill="none" stroke="#963c1c" stroke-width="2" d="M110 58Q149 95 211 109m-10-8 10 8-13 2"/>
    <path fill="none" stroke="#2d4b49" d="M90 43 128 19h21M260 128l12-57h23"/>
    <g fill="#183b3b" font-size="12"><text x="154" y="24">积累区</text><text x="298" y="75">消融区</text><text x="156" y="78">冰流方向</text></g></svg>
    <figcaption>冰川纵剖示意　／　箭头表示冰流方向，图形不按比例。</figcaption></figure>`;
  function refresh(){
    const t=root.dataset.art;
    const line=t==='base'?original:t==='a'?'横断山脉深处，三条大江并肩南下，为什么最终流向三片海？':'在横断山脉，三条大江挤进深谷，雪峰上的冰川伸入森林。';
    if(intro.textContent!==line)intro.textContent=line;
    if(root.dataset.chapter==='overview'&&q('.overview-guide')){
      for(const [sel,a,b] of hooks){
        const n=q(sel);
        if(!n)continue;
        if(!saved.has(n)||![a,b].includes(n.textContent))saved.set(n,n.textContent);
        const value=t==='base'?saved.get(n):t==='a'?a:b;
        if(n.textContent!==value)n.textContent=value;
      }
    }
    const section=q('#ha-column-section-2');
    if(t!=='base'&&section&&win.location.hash.includes('article=how-to-read-snowline')&&!section.querySelector('.iceprint')){
      insert(section.querySelector('h2'),'afterend',diagram);
    }
  }
  const observer=new win.MutationObserver(refresh);
  for(const sel of ['#ha-knowledge','#ha-column-body'])observer.observe(q(sel),{childList:true});
  return refresh;
}
