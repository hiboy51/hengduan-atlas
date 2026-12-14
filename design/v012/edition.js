// Review-only embellishments. Keep the published map and its history in the frame.
function decorate(doc,win,root){
  const q=s=>doc.querySelector(s);
  const insert=(el,pos,html)=>el.insertAdjacentHTML(pos,html);
  const intro=q('.map-intro'),original=intro.textContent;
  insert(q('.reading-header'),'beforeend',`<figure class="ed frontis">
    <button type="button" aria-label="进入贡嘎山卫星近景"><img alt="从西面看贡嘎主峰与雪壁"><span>贡嘎山　↗</span></button>
    <figcaption>贡嘎西壁 · 版面裁切　<a href="https://commons.wikimedia.org/wiki/File:Minya_Konka_West_Summit_Range.JPG" target="_blank" rel="noopener">Kogo</a> · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-sa/3.0">CC BY-SA 3.0</a></figcaption></figure>`);
  q('.frontis img').src=q('#atlas-explore [data-kind=peak] img').src;
  q('.frontis button').onclick=()=>q('.featured-landmark button')?.click();
  const hooks=[['#ha-title','三条大江，三片海','雪峰下的三条江'],
    ['#ha-tag','01　／　横断山脉','横断山脉　·　序章'],
    ['#ha-description','怒江、澜沧江和金沙江，在滇西北并肩向南。江水相隔不过几道山岭，怎么会流向三片海？','在青藏高原东南缘，三条江挤进相邻的深谷。沿江南下，它们却分别流向安达曼海、南海和东海。'],
    ['#ha-knowledge .article-passage:first-child h2','山岭南北走，江水沿谷行','横过七脉六江'],
    ['#ha-knowledge .article-passage:first-child p','青藏高原东南缘，横断山脉纵贯川西、藏东南与滇西北。构造变形影响山岭的走向，流水下切加深河谷。几道山岭隔开了三条江。金沙江是长江上游，澜沧江和怒江出境后分别称湄公河和萨尔温江。','横断山脉纵贯川西、藏东南与滇西北。山岭大致南北延伸，流水沿谷下切。沿东西方向穿越，刚下到江边，又得爬上下一道山脊。'],
    ['#ha-river-guide h2','七脉六江之间，找贡嘎','从河谷望向雪峰'],
    ['#ha-river-guide p','在雅砻江与大渡河之间找到大雪山。转到贡嘎山东坡，看冰舌怎样沿海螺沟伸进森林。','在雅砻江和大渡河之间，贡嘎山从群峰中升起。山的东坡，为什么海螺沟的冰舌能一直伸进森林？']];
  const saved=new WeakMap();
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
  }
  const observer=new win.MutationObserver(refresh);
  for(const sel of ['#ha-knowledge','#ha-column-body'])observer.observe(q(sel),{childList:true});
  return refresh;
}
