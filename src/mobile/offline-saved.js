// Use the same model and key as the web list. A failed write leaves this
// session editable, so distinguish a temporary change from a stored one.
function warning({persistent,pending,issue}){
  if(persistent&&!pending)return '';
  if(['invalid','version','size'].includes(issue)){
    return '旧清单无法读取。'+(pending?'这次改动未保存。':'');
  }
  if(issue==='conflict')return '本机清单已更改。这次改动未保存。';
  return pending?'这次改动未保存，关闭图集后会丢失。':'无法读取本机清单。';
}
function storageNote(snapshot){
  const note=warning(snapshot)||'清单仅保存在本机。卸载应用或清除数据会移除清单。';
  return note+(snapshot.missing.length?'其中 '+snapshot.missing.length+' 处未收录，已保留编号。':'');
}
const fileError=error=>error==='size'?'清单最多 1024 处。':'清单没能更改。请重试。';
