/* Endo Report Pro offline worker. Bump CACHE whenever any app file changes. */
const CACHE = "endopro-1.4.2";
const FILES = [
  "./", "./index.html", "./styles.css", "./app.js", "./pro.js", "./manifest.webmanifest",
  "./vendor/jspdf.umd.min.js",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png",
  "./icons/icon-maskable-192.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png",
];
// Fetch every file FRESH when installing a version (skip the browser's and the host's saved copies),
// so a new version is never filled with the previous version's files.
self.addEventListener("install", e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(FILES.map(async u=>{
    const plain = new URL(u, self.location).href;
    const fresh = new URL(u, self.location); fresh.searchParams.set("v", CACHE);
    const r = await fetch(fresh.href, {cache:"reload"});
    if(!r.ok) throw new Error("Could not fetch " + u);
    await c.put(plain, r);
  }))));
});
self.addEventListener("activate", e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("message", e=>{ if(e.data==="skipWaiting") self.skipWaiting(); });
// Files shared to Endo Report Pro (e.g. from the Google Drive app): keep them for the page, then open it.
function idbPut(key, val){
  return new Promise((res, rej)=>{
    const r = indexedDB.open("endopro", 1);
    r.onupgradeneeded = ()=>{ r.result.createObjectStore("reports", {keyPath:"id"}); r.result.createObjectStore("kv"); };
    r.onsuccess = ()=>{ const t = r.result.transaction("kv","readwrite"); t.objectStore("kv").put(val, key); t.oncomplete = ()=>res(); t.onerror = ()=>rej(t.error); };
    r.onerror = ()=>rej(r.error);
  });
}
self.addEventListener("fetch", e=>{
  const url = new URL(e.request.url);
  if(e.request.method === "POST" && url.pathname.endsWith("/share-target")){
    e.respondWith((async()=>{
      try{ const fd = await e.request.formData();
           const files = fd.getAll("files").filter(f=>f && typeof f !== "string" && f.size);
           await idbPut("incoming", files.map(f=>({name:f.name||"shared file", type:f.type||"", blob:f}))); }
      catch(_){}
      return Response.redirect("./#incoming", 303);
    })());
    return;
  }
  if(e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, {ignoreSearch:true}).then(hit=>hit || fetch(e.request).catch(()=>caches.match("./index.html"))));
});
