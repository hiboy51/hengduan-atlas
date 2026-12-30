// Web Audio decodes on a silent offline context at the original sample
// rate. The live context belongs to the foreground, focus-approved mixer.
async function renderRiver(){
  const response=await offlineDownload(ATLAS_TRACK,()=>{});
  const decoder=new OfflineAudioContext(2,1,24000);
  const buffer=await decoder.decodeAudioData(await response.arrayBuffer());
  if(buffer.numberOfChannels!==2||buffer.sampleRate!==24000||buffer.length!==24000*120){
    throw Error('Incomplete offline audio');
  }
  performance.mark('atlas-music-ready');
  return buffer;
}
