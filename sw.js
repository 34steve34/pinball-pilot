// Each build precaches the exact HTML and module URLs it imports. Let the
// previous worker finish its games before replacing that cache.
const version='229485e86dfacb33';
const prefix='pinball-pilot:'+self.registration.scope+':';
const cacheName=prefix+version;
const urls=["index.html","classic.html","chrome-lab.html","aim.html","impacts.html","app.webmanifest","driver.svg","pilot-192.png","pilot-512.png","pilot-maskable.png","pilot-180.png","install.js","travel-heading.mjs?v=070e8314dd84","table-physics.mjs?v=15d57cf4bc13","aim-physics.mjs?v=a2968feeba6b","impact-cue.mjs?v=5bd84cd3498e","aim-practice.mjs?v=f42a569cdc0a","impact-preview.mjs?v=f3337a2f37d7"].map(path=>new URL(path,self.registration.scope).href);
const shell=new URL('index.html',self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await Promise.all(urls.map(async url=>{
  const response=await fetch(url===shell?self.registration.scope:url,{cache:'reload',credentials:'same-origin'});
  const final=new URL(response.url);
  const expected=new URL(url===shell?self.registration.scope:url);
  if(final.origin!==expected.origin||final.pathname.replace(/\.html$/,'')!==expected.pathname.replace(/\.html$/,''))throw Error('Unexpected game redirect');
  if(!response.ok||response.type!=='basic'||(!url.endsWith('.html')&&response.headers.get('content-type')?.includes('text/html')))throw Error('Missing game asset');
  // Static hosts can serve /aim.html at /aim. Drop redirect metadata on saved pages.
  await cache.put(url,response.redirected?new Response(response.body,{headers:response.headers,status:response.status}):response);
 }));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||!url.href.startsWith(self.registration.scope))return;
 const page=url.origin+url.pathname;
 const asset=request.mode==='navigate'?(page===self.registration.scope?shell:urls.includes(page+'.html')?page+'.html':page):url.href;
 if(!urls.includes(asset))return;
 event.respondWith(caches.open(cacheName).then(async cache=>await cache.match(asset)||fetch(request)));
});
