importScripts('./version.js')
const cacheName='skyfall-'+skyfallVersion
const files=['./','./index.html','./version.js','./game.js','./art.js','./style.css','./app.webmanifest','./icon-192.png','./icon-512.png']
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(files.map(file=>new Request(file,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('skyfall-')&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 if(event.request.method==='GET')event.respondWith(caches.open(cacheName).then(async cache=>
  await cache.match(event.request,{ignoreSearch:true})||fetch(event.request)))
})
