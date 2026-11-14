const cacheName='campusbook-shell-v3';
const shell=['./','./index.html','./campus.js','./campus.css','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'];
const urls=new Set(shell.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell))));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('campusbook-shell-')&&k!==cacheName).map(k=>caches.delete(k)))),
  self.clients.claim()
])));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  if(event.request.mode==='navigate'&&event.request.url.startsWith(self.registration.scope)){
    event.respondWith(fetch(event.request).catch(()=>caches.open(cacheName).then(c=>c.match('./index.html'))));
  }else if((event.request.url.startsWith(new URL('./models/spatial/',self.registration.scope).href)&&new URL(event.request.url).pathname.endsWith('.glb'))||(event.request.url.startsWith(new URL('./_astro/environment.',self.registration.scope).href)&&new URL(event.request.url).pathname.endsWith('.js'))){
    event.respondWith(caches.open(cacheName).then(async c=>{const cached=await c.match(event.request);if(cached)return cached;const response=await fetch(event.request);if(response.ok)await c.put(event.request,response.clone());return response}));
  }else if(urls.has(event.request.url)){
    event.respondWith(caches.open(cacheName).then(async c=>(await c.match(event.request,{ignoreVary:true}))||fetch(event.request)));
  }
});
