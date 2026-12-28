const {createHash}=require('node:crypto');

function webURL(input='http://127.0.0.1:8890/'){
  const url=new URL(input);
  if(!/^https?:$/.test(url.protocol))throw new Error('Expected an HTTP or HTTPS atlas URL');
  return url.href;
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

module.exports={webURL,watchExternalRequests,documentHash};
