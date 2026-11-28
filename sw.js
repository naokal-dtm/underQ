/* クイズプレイヤー Service Worker
   ★ index.html などを更新して公開するときは、下の VER を必ず書き換えること
     （sw.js の中身が変わると、ユーザーのアプリが「新しいバージョンがあります」と表示する） */
const VER="2026.11.27-4";
const CACHE="quiz-player-"+VER;
const FILES=["index.html","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png"];
const send=async d=>{for(const c of await self.clients.matchAll({includeUncontrolled:true,type:"window"}))c.postMessage(d)};
/* 古いバージョンのファイルサイズ（サーバーが圧縮転送でサイズを教えてくれないときの「見込みサイズ」に使う） */
async function oldSizes(){const m={};for(const k of await caches.keys()){if(k.startsWith("quiz-player-")&&k!==CACHE){const c=await caches.open(k);for(const f of FILES){const r=await c.match(f);if(r&&!m[f])m[f]=(await r.clone().blob()).size}}}return m}
self.addEventListener("install",e=>{e.waitUntil((async()=>{
  const cache=await caches.open(CACHE),old=await oldSizes();
  /* 小さいファイルから順に1つずつ取得し、いちばん大きい index.html を最後にする（進行度を最後まで細かく出すため） */
  const order=[...FILES].sort((a,b)=>(a==="index.html")-(b==="index.html"));
  let loaded=0,last=0,total=order.reduce((n,f)=>n+(old[f]||0),0);   /* 全体の見込みサイズ（前バージョンのサイズ） */
  const tick=f=>{const n=Date.now();if(f||n-last>120){last=n;send({type:"progress",loaded,total})}};
  tick(true);
  for(const f of order){
    /* cache:"reload" で、ブラウザの古いキャッシュではなく必ず最新ファイルを取得する */
    const r=await fetch(new Request(f,{cache:"reload"}));if(!r.ok)throw new Error(f);
    const cl=+r.headers.get("content-length")||0;
    if(cl&&!r.headers.get("content-encoding"))total+=cl-(old[f]||0);   /* 正確なサイズが分かれば見込みと置き換える */
    tick(true);
    const rd=r.body.getReader(),ch=[];for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);loaded+=value.length;tick()}
    const ct=r.headers.get("content-type")||"application/octet-stream",blob=new Blob(ch,{type:ct}),mk=()=>new Response(blob,{headers:{"content-type":ct}});
    await cache.put(new Request(f),mk());if(f==="index.html")await cache.put(new Request("./"),mk())}
  tick(true)})())});
self.addEventListener("message",e=>{if(e.data==="SKIP_WAITING")self.skipWaiting()});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("quiz-player-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
/* 保存済みデータを最優先で返す（オフラインでも即起動）。無いものだけネットから取る */
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.match(r,{cacheName:CACHE,ignoreSearch:true}).then(h=>h||fetch(r).then(res=>{
    if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp))}return res
  }).catch(()=>r.mode==="navigate"?caches.match("index.html",{cacheName:CACHE}):Response.error())))});
