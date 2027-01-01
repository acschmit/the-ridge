const cacheName='ridge-v2'
const files=['./','index.html','style.css','app.js','alerts.js','woods.svg','192.png','512.png','apple.png','manifest.webmanifest','news.json']
self.addEventListener('install',e=>e.waitUntil(
  caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())
))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('ridge-')&&name!==cacheName)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url)
  if(url.origin!==location.origin || e.request.method!=='GET')return
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    const cached=await cache.match(e.request,{ignoreSearch:true})
    if(cached&&!url.pathname.endsWith('/news.json')){
      e.waitUntil(fetch(e.request).then(res=>res.ok && cache.put(e.request,res)).catch(()=>{}))
      return cached
    }
    try{
      const res=await fetch(e.request)
      if(res.ok && url.pathname.endsWith('/news.json')){
        if(!(await res.clone().json()).items)throw Error()
        await cache.put(e.request,res.clone())
      }
      return res.ok?res:cached||res
    }catch{return cached||Response.error()}
  })())
})
self.addEventListener('push',event=>{
  const payload=event.data?.json()||{}
  event.waitUntil(self.registration.showNotification(payload.title||'The Ridge',{
    body:payload.body||'Open The Ridge to see updates.',
    icon:'192.png',data:{url:payload.url},tag:payload.url||'ridge-test'
  }))
})
self.addEventListener('notificationclick',event=>{
  event.notification.close()
  const url=new URL(event.notification.data?.url||'#alerts',self.registration.scope)
  const allowed=['abc7chicago.com','patch.com','www.beverlyreview.net','bapa.org']
  event.waitUntil(clients.openWindow(url.protocol==='https:'&&allowed.includes(url.hostname)?url.href:self.registration.scope+'#alerts'))
})
