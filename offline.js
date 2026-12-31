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
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(${JSON.stringify(assets)})))
self.onactivate=e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('echovault-')&&key!==version)await caches.delete(key)
 await clients.claim()
})())
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith((async()=>{
 const c=await caches.open(version)
 const hit=await c.match(e.request.mode==='navigate'?'index.html':e.request)
 return hit||fetch(e.request)
 })())
}
`,
);
