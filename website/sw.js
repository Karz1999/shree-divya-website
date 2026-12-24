/* Shree Divya offline helper.
   - The page itself: always asked from the internet first (so changes show at once), with the saved copy
     used when the internet is slow (over 3 s) or missing.
   - Photos, film frames and fonts: shown from the saved copy straight away, and quietly refreshed in the background.
   - Videos, WhatsApp, Maps and Instagram are left alone (they always use the internet).
   BUILD is filled in by the GitHub deploy, so every deploy gives the page a fresh saved copy. */
const BUILD='__BUILD__';
const PAGE='sd-page-'+BUILD, MEDIA='sd-media-v1';
const CORE=['./','logo.webp',
 'products/hair-oil.webp','products/shampoo.webp','products/soap.webp','products/foot-cream.webp','products/mehandi.webp',
 'ingredients/amla-ai.webp','ingredients/curry-leaves-ai.webp','ingredients/aloe-vera-ai.webp','ingredients/coconut-castor-ai.webp','ingredients/rosemary-sesame-ai.webp',
 'reviews/before-after.webp','reviews/msg-1.webp','reviews/msg-2.webp','reviews/msg-3.webp','reviews/google/smitha.webp','reviews/google/varshitha.webp',
 'testimonials/customer-video.webp','testimonials/customer-video-2.webp'];
const FONTS=/^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const lite=()=>{try{return !!(navigator.connection&&navigator.connection.saveData)}catch(_){return false}};
const okRes=r=>r&&(r.ok||r.type==='opaque');

self.addEventListener('install',e=>{
 e.waitUntil((async()=>{
  const page=await caches.open(PAGE);
  await page.add(new Request('./',{cache:'no-cache'}));
  if(!lite()){                       /* the rest of the photos, from the browser's own store when it has them */
   const media=await caches.open(MEDIA);
   await Promise.all(CORE.slice(1).map(async u=>{try{if(!(await media.match(u))){const r=await fetch(u);if(r.ok)await media.put(u,r)}}catch(_){}}));
  }
  await self.skipWaiting();
 })());
});

self.addEventListener('activate',e=>{
 e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('sd-page-')&&k!==PAGE)await caches.delete(k);
  await self.clients.claim();
 })());
});

/* the page hands over the files it already downloaded */
self.addEventListener('message',e=>{
 const list=e.data&&Array.isArray(e.data.keep)?e.data.keep.slice(0,300):[];
 e.waitUntil((async()=>{
  const media=await caches.open(MEDIA);
  for(const u of list){
   try{
    const url=new URL(u);
    if(!(url.origin===location.origin||FONTS.test(u))||/\.mp4$/.test(url.pathname)||url.pathname.endsWith('/sw.js'))continue;
    if(url.origin===location.origin&&(url.pathname==='/'||url.pathname.endsWith('.html')))continue;
    if(await media.match(u))continue;
    const r=await fetch(u);if(okRes(r))await media.put(u,r);
   }catch(_){}
  }
 })());
});

async function pageFirst(e){
 const page=await caches.open(PAGE);
 const net=(async()=>{
  const r=await fetch(e.request,{cache:'no-cache'});
  if(r&&r.ok&&r.type==='basic')await page.put('./',r.clone());
  return r;
 })();
 e.waitUntil(net.catch(()=>{}));
 const saved=await page.match('./');
 if(!saved)return net;
 /* use the internet if it answers within 3 s, otherwise show the saved copy (the fresh one is kept for next time) */
 const slow=new Promise(res=>setTimeout(()=>res(null),3000));
 try{const r=await Promise.race([net,slow]);if(r&&r.ok)return r}catch(_){}
 return saved;
}

async function savedFirst(e){
 const media=await caches.open(MEDIA);
 const hit=await media.match(e.request,{ignoreVary:true});
 const net=fetch(e.request).then(r=>{if(okRes(r))media.put(e.request,r.clone()).catch(()=>{});return r});
 if(hit){e.waitUntil(net.catch(()=>{}));return hit}
 return net;
}

self.addEventListener('fetch',e=>{
 const q=e.request;if(q.method!=='GET')return;
 const url=new URL(q.url);
 if(url.origin===location.origin){
  if(q.mode==='navigate'){if(url.pathname==='/'||url.pathname==='/index.html')e.respondWith(pageFirst(e));return}
  if(q.headers.has('range')||/\.(mp4|webm|mov)$/.test(url.pathname)||url.pathname.endsWith('/sw.js'))return;
  e.respondWith(savedFirst(e));
 }else if(FONTS.test(q.url)){
  e.respondWith(savedFirst(e));
 }
});
