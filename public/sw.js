// Install a complete interface before retiring the previous one. Keep the
// registration and push subscription intact across app updates.
const cacheName='ridge-v3'
const files=['index.html','style.css?v=3','app.js?v=3','alerts.js?v=3','woods.svg','192.png','512.png','apple.png','manifest.webmanifest','news.json']
const scope=self.registration.scope
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll(files.map(file=>new Request(new URL(file,scope),{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const old=(await caches.keys()).filter(name=>/^ridge-v[0-9]+$/.test(name)&&name!==cacheName)
  await self.clients.claim()
  if(!old.length)return
  await Promise.all(old.map(name=>caches.delete(name)))
  // Legacy pages have no controllerchange listener. Reopen them once.
  const windows=await self.clients.matchAll({type:'window'})
  for(const client of windows){
    if(client.url.startsWith(scope))client.navigate(client.url).catch(()=>{})
  }
})()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if(!req.url.startsWith(scope)||req.method!=='GET')return
  const path=new URL(req.url).pathname.slice(new URL(scope).pathname.length)
  const home=req.mode==='navigate'&&(path===''||path==='index.html')
  const news=path==='news.json'
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    if(!home&&!news)return (await cache.match(req))||fetch(req)
    // Always revalidate the page and feed online, even on a normal launch.
    const key=home?'index.html':'news.json'
    try{
      const response=await fetch(req,{cache:'no-store',signal:AbortSignal.timeout(8000)})
      if(response.ok && (home?response.headers.get('content-type')?.includes('text/html'):
          Array.isArray((await response.clone().json()).items))){
        if(news)await cache.put(key,response.clone()).catch(()=>{})
        return response
      }
    }catch{/* The installed interface and last good feed work offline. */}
    return (await cache.match(key))||Response.error()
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
