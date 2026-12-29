const {createHash}=require('node:crypto');

function webURL(input='http://127.0.0.1:8890/'){
  const url=new URL(input);
  if(!/^https?:$/.test(url.protocol))throw new Error('Expected an HTTP or HTTPS atlas URL');
  return url.href;
}

// Fail before launching a browser when an extra argument would silently
// repeat a device, skip a group or send the run to a different site.
function checkWebArgs(args,allowed=[]){
  const flags=args.filter(word=>word.startsWith('--'));
  if(args.length-flags.length>1||flags.length!==new Set(flags).size||flags.some(flag=>!allowed.includes(flag))){
    throw new Error('Expected one web URL and unique options: '+allowed.join(' '));
  }
  return webURL(args.find(word=>!word.startsWith('--')));
}

function watchExternalRequests(page,base,requests){
  const {origin}=new URL(base);
  page.on('request',request=>{
    const url=new URL(request.url());
    if(/^https?:$/.test(url.protocol)&&url.origin!==origin)requests.push(url.href);
  });
}

async function documentHash(response){
  if(!response?.ok())throw new Error('Atlas document failed to load: '+response?.status());
  return createHash('sha256').update(await response.body()).digest('hex');
}

module.exports={webURL,checkWebArgs,watchExternalRequests,documentHash};
