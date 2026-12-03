const CACHE='focusramp-auth-shell-v2';
const ASSETS=['./app.html','./styles.css','./cloud.css','./app.js','./app-ai.mjs','./auth.mjs','./cloud-ui.mjs','./cloud-sync.mjs','./logic.mjs','./stats.mjs','./icon.svg'];
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('focusramp-auth-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('message',event=>{if(event.data?.type==='CACHE_AUTHENTICATED_SHELL')event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS.map(path=>new URL(path,self.registration.scope).href));})());});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 const approved=ASSETS.some(path=>new URL(path,self.registration.scope).pathname===url.pathname);if(!approved)return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(event.request);if(response.ok&&await cache.match(new URL('./app.html',self.registration.scope).href))await cache.put(event.request,response.clone());return response;}catch{const response=await cache.match(event.request,{ignoreSearch:true});if(response)return response;throw new Error('First sign-in requires an internet connection.');}})());
});
