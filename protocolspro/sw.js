/* Firm C Protocols Pro offline worker. Bump CACHE whenever any app file changes. */
const CACHE = "protocolspro-1.1.2";
const FILES = [
  "./", "./index.html", "./manifest.webmanifest", "./og-image.jpg",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png",
  "./icons/icon-maskable-192.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png",
];
// Fetch every file FRESH when installing a version, so a new version never holds old files.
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
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("protocolspro-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("message", e=>{ if(e.data==="skipWaiting") self.skipWaiting(); });
self.addEventListener("fetch", e=>{
  const url = new URL(e.request.url);
  if(e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, {ignoreSearch:true}).then(hit=>hit || fetch(e.request).catch(()=>caches.match("./index.html"))));
});
