// Cache only the game's static files. The photo model has its own verified cache.
const store='meow-seek-shell-v24',scope=new URL(self.registration.scope)
const htmlKey=new URL('index.html',scope).href
function local(u){return u.origin===scope.origin&&u.pathname.startsWith(scope.pathname)}
function documentPath(u){return local(u)&&['','index.html'].includes(u.pathname.slice(scope.pathname.length))}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(store)
 const warm=['mewmino-512.png','packs12/mewmino.png','manifest.webmanifest','packs12/prize_kitten.webp','packs12/prize_paw.webp','packs12/ui_prize_in.wav','packs12/ui_prize_cat.wav']
 await Promise.allSettled(warm.map(file=>cache.add(new URL(file,scope))))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('meow-seek-shell-v')&&key!==store)await caches.delete(key)
 await self.clients.claim()
})()))
async function saveShell(r){
 if(!r.ok||r.redirected||!(r.headers.get('content-type')||'').includes('text/html'))return
 if(!(await r.clone().text()).includes('name="meow-release" content="24"'))return
 await (await caches.open(store)).put(htmlKey,r)
}
self.addEventListener('message',e=>{
 if(e.data?.kind!=='keep'||!e.source?.url||!documentPath(new URL(e.source.url)))return
 const u=new URL(e.source.url)
 e.waitUntil((async()=>{
  const cache=await caches.open(store)
  if(await cache.match(htmlKey))return
  // Reuse the navigation response from the HTTP cache, including the first visit.
  const r=await fetch(u,{cache:'force-cache',mode:'same-origin',redirect:'error'})
  await saveShell(r)
 })().catch(()=>{}))
})
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url)
 if(req.method!=='GET'||!local(u)||req.headers.has('range'))return
 const name=u.pathname.slice(scope.pathname.length)
 if(req.mode==='navigate'&&documentPath(u)){
  e.respondWith((async()=>{
   const hit=await caches.open(store).then(c=>c.match(htmlKey)).catch(()=>null)
   if(hit&&u.searchParams.get('v')==='24')return hit
   try{
    const res=await fetch(req)
    if(!res.ok&&hit)return hit
    if(!hit)await saveShell(res.clone()).catch(()=>{})
    return res
   }catch(err){if(hit)return hit;throw err}
  })())
  return
 }
 if(!/^(mewmino-512\.png|manifest\.webmanifest|mobile\.webp|village\.webp|packs12\/[\w.-]+)$/.test(name))return
 if(u.search&&!(name==='packs12/zh.woff'&&u.search==='?v=22'))return
 e.respondWith((async()=>{
  const cache=await caches.open(store).catch(()=>null)
  const hit=await cache?.match(req)
  if(hit)return hit
  const response=await fetch(req)
  if(response.ok&&cache)await cache.put(req,response.clone()).catch(()=>{})
  return response
 })())
})
