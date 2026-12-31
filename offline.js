import { readdirSync, writeFileSync } from "node:fs";
const assets = readdirSync("dist", { recursive: true }).filter(
  (f) =>
    /\.(js|css|mjs|wasm|gz|svg|onnx|json|woff2|html|zip)$/.test(f) &&
    !f.includes("jsep") &&
    !f.startsWith("assets/ort-wasm") &&
    f !== "sw.js",
);
writeFileSync(
  "dist/sw.js",
  `
const version='echovault-${Date.now()}'
self.oninstall=e=>e.waitUntil((async()=>{
 await self.skipWaiting()
 const cache=await caches.open(version)
 for(const file of ${JSON.stringify(assets)}){
   const response=await fetch(file,{cache:'reload'})
   if(!response.ok)throw Error(file)
   const body=await response.arrayBuffer()
   await cache.put(file,new Response(body,{headers:{'Content-Type':response.headers.get('Content-Type')||'application/octet-stream'}}))
 }
})())
self.onactivate=e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('echovault-')&&key!==version)await caches.delete(key)
 await clients.claim()
})())
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith((async()=>{
 const c=await caches.open(version)
 if(e.request.mode==='navigate'){
   try{
     const page=await fetch(e.request,{cache:'no-cache'})
     if(page.ok)return page
   }catch{}
 }
 const hit=await c.match(e.request.mode==='navigate'?'index.html':e.request)
 return hit||fetch(e.request)
 })())
}
`,
);
