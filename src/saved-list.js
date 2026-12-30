// The list shares the exploration sheet. Only the underlying public search is linkable.
const savedList=(()=>{
  const model=createSavedPlaces(exploreEntries,resultKey);
  const dialog=exploreDialog,heading=dialog.querySelector('h2'),form=dialog.querySelector('form');
  const icon='<svg aria-hidden="true" viewBox="0 0 16 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2 2h12v16l-6-4-6 4Z"/></svg>';
  const button=(name,text)=>{
    const node=document.createElement('button');
    node.type='button';
    node.dataset[name]='';
    node.textContent=text;
    return node;
  };
  const open=button('savedOpen','');
  open.innerHTML=icon+'<span>我的清单</span>';
  open.setAttribute('aria-controls','ha-saved-list');
  dialog.querySelector('.explore-tools').append(open);
  const toggle=button('saveCurrent','');
  toggle.innerHTML=icon+'<span>加入清单</span>';
  const notice=document.createElement('span');
  notice.className='save-notice';
  notice.setAttribute('aria-live','polite');
  placeExit.append(toggle,notice);

  const sheet=document.createElement('div');
  sheet.id='ha-saved-list';
  sheet.hidden=true;
  sheet.innerHTML=`
    <div class="saved-tools">
      <button type="button" data-saved-back>← 继续探索</button>
      <small></small>
      <button type="button" data-saved-edit>调整顺序</button>
    </div>
    <div class="saved-feedback" aria-live="polite" aria-atomic="true">
      <span></span>
      <button type="button" data-saved-undo hidden>撤销</button>
    </div>
    <ol></ol>
    <p class="saved-empty">打开地标或群景，在介绍下方点「加入清单」。</p>
    <p class="saved-storage"></p>
    /* @web */
    <p class="saved-update" hidden aria-live="polite"></p>
    <div class="saved-files">
      <button type="button" data-saved-export>导出清单</button>
      <button type="button" data-saved-import>从文件导入</button>
    </div>
    <div class="saved-preview" hidden>
      <p aria-live="polite"></p>
      <ul></ul>
      <div class="saved-files">
        <button type="button" data-saved-cancel>取消</button>
        <button type="button" data-saved-merge>合并清单</button>
      </div>
    </div>`;
    /* @end-web */
    /* @mobile `; */
  dialog.append(sheet);
  const find=selector=>sheet.querySelector(selector);
  const back=find('[data-saved-back]'),edit=find('[data-saved-edit]'),list=find('ol');
  const undo=find('[data-saved-undo]'),message=find('.saved-feedback span');
  /* @web */
  const fileIn=find('[data-saved-import]'),fileOut=find('[data-saved-export]');
  const update=find('.saved-update');
  const preview=find('.saved-preview'),confirm=find('[data-saved-merge]'),cancel=find('[data-saved-cancel]');
  let editing=false,scroll=0,selection=null,fileText=null,reading=0;
  /* @end-web */
  /* @mobile let editing=false,scroll=0,selection=null; */
  const active=()=>!sheet.hidden;
  const describe=key=>model.entry(key)?.name||key;
  const currentKey=()=>{
    if(state.mode!=='places'||state.preview)return;
    if(state.place)return model.keyFor({id:state.place});
    if(state.group)return model.keyFor({id:state.group,group:selectedGroup(),member:selectedGroupMember()});
  };
  /* @web */
  const warning=({issue,keys,pending})=>{
    if(!issue)return '';
    if(!keys.length){
      if(pending)return '这次移除只在本页生效。刷新后可能仍有旧清单。';
      return issue==='read'?'此浏览器无法保存清单。':'浏览器里的旧清单无法读取。';
    }
    if(issue==='conflict')return '另一个标签页也改了清单。请先导出这一页的清单。';
    if(['invalid','version','size'].includes(issue))return '读不到浏览器里的旧清单。关闭页面前，请先导出新清单。';
    return '浏览器未能保存清单。关闭页面前，请先导出清单。';
  };
  const fileError=error=>error==='size'?'文件上限为 128 KiB，清单最多 1024 处。':
    error==='version'?'清单版本不兼容，请选择版本 1 的文件。':'没能读入清单，请选择从图集导出的 JSON 文件。';
  /* @end-web */
  /* @mobile include offline-saved.js */
  function sync(){
    const snapshot=model.snapshot(),{keys,pending}=snapshot,key=currentKey(),added=key&&model.has(key);
    open.querySelector('span').textContent='我的清单'+(keys.length?' '+keys.length:'');
    toggle.hidden=!key||!model.entry(key);
    toggle.setAttribute('aria-pressed',String(Boolean(added)));
    toggle.querySelector('span').textContent=added?'已加入清单':'加入清单';
    toggle.setAttribute('aria-label',toggle.querySelector('span').textContent+'，'+(key?describe(key):'')+(added?'，再次点按移除':''));
    toggle.title=added?'从清单移除':'加入我的清单';
    notice.textContent=key&&(keys.length||pending)?warning(snapshot):'';
    notice.hidden=!notice.textContent;
  }
  function inform(text='',removed=false){
    message.textContent=text;
    undo.hidden=!removed;
  }
  /* @web */
  function closePreview(){
    reading++;
    preview.hidden=true;
    fileText=null;
    fileIn.hidden=false;
    preview.querySelector('ul').replaceChildren();
  }
  /* @end-web */
  function clear(){
    editing=false;
    selection=null;
    /* @web */
    update.hidden=true;
    /* @end-web */
    inform();
    /* @web */
    closePreview();
    /* @end-web */
  }
  function show(on){
    sheet.hidden=!on;
    form.hidden=exploreScroll.hidden=on;
    heading.textContent=on?'我的清单':'探索山河';
  }
  function render(){
    const snapshot=model.snapshot(),{keys,missing}=snapshot;
    const y=sheet.scrollTop;
    const frag=document.createDocumentFragment();
    find('small').textContent=keys.length+' 处';
    if(!keys.length)editing=false;
    edit.hidden=!keys.length;
    edit.textContent=editing?'完成':keys.length===1?'整理清单':'调整顺序';
    edit.setAttribute('aria-pressed',String(editing));
    /* @web */
    fileOut.hidden=!keys.length;
    /* @end-web */
    find('.saved-empty').hidden=Boolean(keys.length);
    /* @web */
    const note=warning(snapshot)||'清单保存在这个浏览器里。';
    find('.saved-storage').textContent=note+(missing.length?'其中 '+missing.length+' 处未收录，导出时会保留。':'');
    /* @end-web */
    /* @mobile find('.saved-storage').textContent=storageNote(snapshot); */
    for(const [index,key] of keys.entries()){
      const row=document.createElement('li'),entry=model.entry(key);
      row.dataset.savedEntry=key;
      const title=entry?button('savedVisit',''):document.createElement('div');
      title.className='saved-title';
      const number=document.createElement('span'),name=document.createElement('strong');
      number.textContent=String(index+1).padStart(2,'0');
      name.textContent=describe(key);
      title.append(number,name);
      if(entry){
        if(key===selection)title.setAttribute('aria-current','true');
        title.addEventListener('click',()=>{
          selection=key;
          navigateAtlas(()=>{
            freshExplore=false;
            restoreExplore(null);
            openExploreDestination(entry,'all');
          });
        });
      }
      const info=document.createElement('div'),kind=document.createElement('small');
      info.className='saved-controls';
      kind.textContent=entry?(entry.group?groupKindLabel:exploreLabels[entry.kinds[0]]||entry.note):'这份图集未收录';
      info.append(kind);
      if(editing){
        for(const [action,label,step] of [['savedUp','上移',-1],['savedDown','下移',1],['savedRemove','移除',0]]){
          if(index+step<0||index+step>=keys.length)continue;
          const control=button(action,label);
          control.setAttribute('aria-label',label+'，'+describe(key));
          control.addEventListener('click',()=>adjust(key,index,step));
          info.append(control);
        }
      }
      row.append(title,info);
      frag.append(row);
    }
    list.replaceChildren(frag);
    sheet.scrollTop=y;
  }
  function focusRow(i,selector){
    const row=list.children[Math.min(list.children.length-1,i)];
    const node=row?.querySelector(selector)||row?.querySelector('[data-saved-visit],button')||back;
    node.focus({preventScroll:true});
    node.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  async function adjust(key,index,step){
    const name=describe(key);
    const result=await model.edit(()=>step?model.move(key,step):model.remove(key));
    sync();
    if(!active())return;
    const i=step?model.snapshot().keys.indexOf(key):index;
    inform(result.changed?(step?name+' 已移到第 '+(i+1)+' 位。':'已移除第 '+(index+1)+' 处。'):'',!step&&result.changed);
    render();
    if(i<0||!list.children.length)(undo.hidden?back:undo).focus();
    else focusRow(i,step<0?'[data-saved-up]':step>0?'[data-saved-down]':'[data-saved-visit]');
  }
  undo.addEventListener('click',async()=>{
    const result=await model.edit(()=>model.undo());
    sync();
    if(!active())return;
    inform(result.ok?'已放回清单。':fileError(result.error),!result.ok);
    render();
    if(result.ok){
      const position=model.snapshot().keys.indexOf(result.key);
      if(position>=0)focusRow(position,'[data-saved-visit]');
      else back.focus();
    }
  });
  toggle.addEventListener('click',async()=>{
    const key=currentKey();
    if(!key)return;
    const result=await model.edit(()=>model.has(key)?model.remove(key):model.add(key));
    sync();
    if(!result.ok&&key===currentKey()){
      notice.hidden=false;
      notice.textContent=fileError(result.error);
    }
    if(!notice.hidden&&key===currentKey())notice.scrollIntoView({block:'nearest',behavior:'instant'});
  });
  open.addEventListener('click',()=>{
    uiMotion.stop();
    scroll=exploreScroll.scrollTop;
    clear();
    model.refresh();
    sync();
    show(true);
    render();
    sheet.scrollTop=0;
    back.focus({preventScroll:true});
    saveNavigationSnapshot();
  });
  back.addEventListener('click',()=>{
    clear();
    show(false);
    exploreScroll.scrollTop=scroll;
    open.focus({preventScroll:true});
    saveNavigationSnapshot();
  });
  edit.addEventListener('click',()=>{
    editing=!editing;
    inform();
    render();
    saveNavigationSnapshot();
  });
  sheet.addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
  list.addEventListener('keydown',event=>{
    if(event.altKey||event.metaKey||event.ctrlKey||event.isComposing||!event.target.matches('[data-saved-visit]'))return;
    const buttons=[...list.querySelectorAll('[data-saved-visit]')];
    const i=buttons.indexOf(event.target);
    const to={Home:0,End:buttons.length-1,ArrowUp:i-1,ArrowDown:i+1};
    if(!Object.hasOwn(to,event.key))return;
    event.preventDefault();
    buttons[to[event.key]]?.focus();
  });
  /* @web */
  fileOut.addEventListener('click',()=>{
    const blob=new Blob([model.exportJSON()],{type:'application/json'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='穿行横断-我的清单.json';
    sheet.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    sync();
  });
  fileIn.addEventListener('click',()=>{
    update.hidden=true;
    const picker=document.createElement('input');
    picker.type='file';
    picker.accept='.json,application/json';
    const token=++reading;
    picker.addEventListener('change',async()=>{
      const file=picker.files[0];
      if(!file||token!==reading)return;
      let text=null;
      if(file.size<=model.maxBytes)try{text=await file.text()}catch{}
      if(token!==reading||!active())return;
      const data=file.size>model.maxBytes?{ok:false,error:'size'}:model.preview(text);
      sync();
      render();
      fileIn.hidden=true;
      preview.hidden=false;
      const summary=preview.querySelector('p');
      summary.textContent=data.ok?'可新增 '+data.added+' 处'+
        (data.duplicates?'，跳过 '+data.duplicates+' 处重复地点。':'。')+
        (data.missing.length?data.missing.length+' 处未收录，将保留编号。':''):fileError(data.error);
      const names=preview.querySelector('ul');
      names.replaceChildren();
      if(data.ok){
        for(const key of data.keys){
          const item=document.createElement('li');
          item.textContent=describe(key)+(model.has(key)?' · 已在清单':'');
          names.append(item);
        }
        fileText=text;
      }
      names.hidden=!names.childElementCount;
      confirm.hidden=!data.ok||!data.added;
      cancel.textContent=confirm.hidden?'返回清单':'取消';
      cancel.focus();
      preview.scrollIntoView({block:'nearest',behavior:'instant'});
    });
    picker.click();
  });
  cancel.addEventListener('click',()=>{closePreview();fileIn.focus()});
  confirm.addEventListener('click',async()=>{
    const text=fileText;
    if(!text||confirm.disabled)return;
    confirm.disabled=true;
    try{
      const result=await model.edit(()=>model.merge(text));
      sync();
      if(!active())return;
      closePreview();
      inform(result.ok?'已新增 '+result.added+' 处。':fileError(result.error));
      render();
      sheet.scrollTop=0;
      back.focus({preventScroll:true});
    }finally{confirm.disabled=false}
  });
  /* @end-web */
  addEventListener('storage',event=>{
    if(event.key!==null&&event.key!==model.storageKey)return;
    model.refresh();
    sync();
    if(active()){
      const focused=document.activeElement;
      const row=focused?.closest('li[data-saved-entry]');
      const i=Array.from(list.children).indexOf(row);
      const control=['up','down','remove'].map(action=>'[data-saved-'+action+']')
        .find(selector=>focused?.matches(selector))||'[data-saved-visit]';
      /* @web */
      const changed=!preview.hidden;
      // The preview may contain obsolete duplicate counts. Re-check on the next file choice.
      if(changed){
        closePreview();
        update.hidden=false;
        update.textContent='另一个标签页已修改清单，请重新选择文件。';
      }
      render();
      if(changed)fileIn.focus();
      else if(i>=0){
      /* @end-web */
      /* @mobile render();
      if(i>=0){ */
        const index=model.snapshot().keys.indexOf(row.dataset.savedEntry);
        // Keep the action on its place, even if another tab inserted a row above.
        if(index>=0)focusRow(index,control);
        else if(list.children.length)focusRow(i,'[data-saved-visit]');
        else back.focus();
      }else if(sheet.contains(focused)&&!focused.getClientRects().length)back.focus();
    }
  });
  return {
    active,sync,
    snapshot:()=>active()?{scroll,list:{scroll:sheet.scrollTop,editing,selection}}:{scroll:exploreScroll.scrollTop},
    close(){clear();show(false)},
    prepare(saved){
      clear();
      model.refresh();
      sync();
      show(Boolean(saved.list));
      if(saved.list){
        scroll=saved.scroll||0;
        editing=Boolean(saved.list.editing);
        selection=saved.list.selection||null;
        render();
      }
    },
    restore(saved){
      if(!saved.list){exploreScroll.scrollTop=saved.scroll||0;return}
      sheet.scrollTop=saved.list.scroll||0;
      const item=list.querySelector('[aria-current=true]');
      const view=sheet.getBoundingClientRect(),box=item?.getBoundingClientRect();
      if(item&&(box.bottom<=view.top||box.top>=view.bottom))item.scrollIntoView({block:'nearest',behavior:'instant'});
      if(item)item.focus({preventScroll:true});
      else if(!sheet.scrollTop)back.focus({preventScroll:true});
    }
  };
})();
