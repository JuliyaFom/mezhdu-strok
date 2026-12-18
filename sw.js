const prefix='oracle-'+self.registration.scope+'-'
const release='2'
const version=prefix+release
const files=['./','index.html','app.js','style.css','catalog.js','oracle.js','backup.js','pwa.js',
 'manifest.webmanifest','icons/192.png','icons/512.png','icons/maskable.png']
const urls=files.map(path=>new URL(path,self.registration.scope).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))
})()))
// Новая версия активируется после закрытия вкладок старой.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim()
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key)
})()))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!urls.includes(event.request.url))return
 event.respondWith((async()=>{
  const cache=await caches.open(version)
  return await cache.match(event.request)||fetch(event.request)
 })())
})
async function checkCache(){
 const cache=await caches.open(version)
 const keys=new Set((await cache.keys()).map(req=>req.url))
 const missing=urls.filter(url=>!keys.has(url))
 if(!missing.length)return true
 // Не смешиваем файлы двух выпусков, если уже доступно обновление.
 const response=await fetch(self.location.href,{cache:'no-store'})
 if(!response.ok||!(await response.text()).includes("const release='"+release+"'"))return false
 await cache.addAll(missing.map(url=>new Request(url,{cache:'reload'})))
 return true
}
self.addEventListener('message',event=>{
 if(event.data==='status')event.waitUntil(checkCache().catch(()=>false)
  .then(ready=>event.ports[0].postMessage(ready)))
})
