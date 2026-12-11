// Bound accumulated animation lag, while keeping an early visible frame
// (with the outgoing terrain) even if the next render is very late.
function advanceMapTween(tween,now,duration,maxStep){
  const elapsed=Math.max(0,now-tween.start);
  const last=tween.last??tween.start;
  const delta=Math.max(0,now-last);
  const previous=tween.elapsed??0;
  tween.last=Math.max(last,now);
  const next=Math.max(previous+Math.min(delta,maxStep),elapsed/2);
  tween.elapsed=previous<duration/4&&next>duration/2?duration/4:next;
  return Math.min(1,tween.elapsed/duration);
}
