/* Keeps a copy of DarsNest's own files on the device, so it opens without a connection. It never sees the kitchen, which stays in the browser's storage.
   build.py fills in VERSION and CORE. The page always comes from the network when there is one, so an update shows on the next visit */
const VERSION='dev',CORE=[],NOW='darsnest-'+VERSION,PICS='darsnest-pics';
/* page and files are stored together, and only if they belong together */
addEventListener('install',e=>e.waitUntil((async()=>{const page=await fetch('./',{cache:'reload'}),text=await page.clone().text();if(!page.ok||!CORE.filter(f=>f.includes('?v=')).every(f=>text.includes(f)))throw new Error('page and files do not match yet');
  const c=await caches.open(NOW);await c.addAll(CORE.map(f=>new Request(f,f.includes('?v=')?{}:{cache:'reload'})));await c.put('./',page);await self.skipWaiting()})()));
addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('darsnest-')&&k!==NOW&&k!==PICS)await caches.delete(k);await clients.claim()})()));
const saved=async r=>(await caches.open(NOW)).match(r);
/* a store with one bar: wait four seconds, then use the copy */
async function page(){const net=fetch('./',{cache:'no-cache'}),slow=new Promise(r=>setTimeout(r,4000));try{const r=await Promise.race([net,slow]);if(r?.ok)return r}catch{}return await saved('./')||net}
async function file(r){const hit=await saved(r)||await caches.match(r);if(hit)return hit;const x=await fetch(r);if(x.status===200&&/\/[eiq]\//.test(new URL(r.url).pathname)){const copy=x.clone();caches.open(PICS).then(c=>c.put(r,copy)).catch(()=>{})}return x}
addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;const root=new URL('./',location).pathname;if(r.mode==='navigate'){if(u.pathname===root||u.pathname===root+'index.html')e.respondWith(page())}else e.respondWith(file(r))});
