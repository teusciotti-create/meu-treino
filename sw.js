const CACHE='meu-treino-v2.3.0';
// Release final: fluxo de carga, estados da sessão, evolução e abertura, 2026-12-02.
const FILES=['./index.html','./style.css','./app.js','./program.js','./session.js','./db.js','./legacy.js','./timing.js','./screens.js','./tracking.js','./editors.js','./analytics.js','./ui.js','./manifest.webmanifest','./assets/mt-mark.svg','./assets/mt-logo.svg','./assets/mt-track.svg','./assets/mt-192.png','./assets/mt-512.png','./assets/mt-maskable.png'];
self.addEventListener('install',event=>{
 const requests=FILES.map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'}));
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(requests)));
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys();
 await Promise.all(names.filter(n=>n.startsWith('meu-treino-v')&&n!==CACHE).map(n=>caches.delete(n)));
 await self.clients.claim();
})()));
self.addEventListener('message',event=>{if(event.data==='SKIP_WAITING')event.waitUntil(self.skipWaiting());});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==location.origin||!url.href.startsWith(self.registration.scope))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(request.mode==='navigate')return await cache.match('./index.html')||fetch(request);
  return await cache.match(request)||fetch(request);
 })());
});
