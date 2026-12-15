// Bound accumulated animation lag, while keeping an early visible frame
// (with the outgoing terrain) even if the next render is very late.
function advanceMapTween(tween,now,duration,maxStep){
  const elapsed=Math.max(0,now-tween.start);
  const last=tween.last??tween.start;
  const delta=Math.max(0,now-last);
  const previous=tween.elapsed??0;
  tween.last=Math.max(last,now);
  let next=Math.max(previous+Math.min(delta,maxStep),elapsed/2);
  // A late terrain frame must not skip the middle of a regional or local zoom.
  // The first satellite visit can spend several frames decoding the basemap.
  // Keep the intervening valley in view even for direct search / hash entries.
  const enteringDetail=tween.geographic&&tween.from.zoom<5&&tween.to.zoom>=18;
  if(tween.regionalApproach||tween.localApproach||enteringDetail){
    // An unusually slow pullback can spend seconds on each frame. Once the
    // clock is over a duration behind, keep the phases but catch up faster.
    const stalledReturn=tween.localApproach&&tween.returning&&elapsed-previous>duration;
    next=Math.min(next,previous+duration/(stalledReturn?4:10));
  }
  if(tween.checkpoints){
    // Submit a frame at each visual phase of a long flight, even if the
    // elapsed clock jumps past the point where it reaches its widest view.
    for(const checkpoint of tween.checkpoints){
      const mark=checkpoint*duration;
      if(previous<mark&&next>mark){next=mark;break;}
    }
  }else if(previous<duration/4&&next>duration/2) next=duration/4;
  tween.elapsed=next;
  return Math.min(1,tween.elapsed/duration);
}
