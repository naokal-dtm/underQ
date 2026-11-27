/* クイズプレイヤー Service Worker
   ★ index.html などを更新して公開するときは、下の VER を必ず書き換えること
     （sw.js の中身が変わると、ユーザーのアプリが「新しいバージョンがあります」と表示する） */
const VER="2026.11.27-1";
const CACHE="quiz-player-"+VER;
const FILES=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png"];
self.addEventListener("install",e=>{
  /* cache:"reload" で、ブラウザの古いキャッシュではなく必ず最新ファイルを取得する。skipWaiting はしない（ユーザーが［こうしん］を押すまで待つ） */
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(FILES.map(f=>c.add(new Request(f,{cache:"reload"}))))))});
self.addEventListener("message",e=>{if(e.data==="SKIP_WAITING")self.skipWaiting()});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("quiz-player-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
/* 保存済みデータを最優先で返す（オフラインでも即起動）。無いものだけネットから取る */
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.match(r,{cacheName:CACHE,ignoreSearch:true}).then(h=>h||fetch(r).then(res=>{
    if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp))}return res
  }).catch(()=>r.mode==="navigate"?caches.match("index.html",{cacheName:CACHE}):Response.error())))});
