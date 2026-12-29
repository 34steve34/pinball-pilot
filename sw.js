const root=self.registration.scope;
const prefix='pinball-pilot:'+root+':';
const cacheName=prefix+'ac9d8ef760200f99';
const assets=['mansion.html','app.webmanifest','pilot-180.png','pilot-192.png','pilot-512.png','pilot-maskable.png'];
const pages=new Set(['','index.html','index','chrome-lab.html','chrome-lab']);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await Promise.all(['',...assets].map(async path=>{
   const url=root+path;
   const response=await fetch(url,{cache:'reload',credentials:'same-origin'});
   if(!response.ok||response.type!=='basic'||response.redirected)throw Error('Missing game asset');
   if(!path&&!(await response.clone().text()).includes('Pinball Pilot · v0.2.17'))throw Error('Skyway update still publishing');
   if(path==='mansion.html'&&!(await response.clone().text()).includes('name="application-version" content="0.2.17"'))throw Error('Mansion update still publishing');
   await cache.put(url,response);
 }));
 // Replace the cached routes without reloading or interrupting any active game.
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||!url.href.startsWith(root))return;
 const path=(url.origin+url.pathname).slice(root.length);
 if(request.mode==='navigate'&&(path==='classic.html'||path==='classic')){
   event.respondWith(Response.redirect(root,302));return;
 }
 const page=request.mode==='navigate'&&pages.has(path);
 if(!page&&!assets.includes(path))return;
 event.respondWith(caches.open(cacheName).then(async cache=>await cache.match(page?root:root+path)||fetch(request)));
});
