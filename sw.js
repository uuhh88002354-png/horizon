// 离线缓存。带哈希的文件永不变；全部取齐后才换首页，旧版与新版不会混用。
// 首页联网时先取最新的（等 4 秒），取不到才用缓存，所以更新后重新打开就是新版。
const FILES = ["rt-8545dca6c58d/pyodide.mjs","rt-8545dca6c58d/pyodide.asm.mjs","rt-8545dca6c58d/pyodide.asm.wasm","rt-8545dca6c58d/python_stdlib.zip","rt-8545dca6c58d/pyodide-lock.json","payload-53b59c34ecee.bin","worker-d588904a4aa2.js","boot-e6e5e83f8dc7.js","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","index.html","./"];
const NAME = "horizon-site";

/** 安装时全取；补齐时（onlyMissing）只补缺的，免得旧版把新首页提前写进来 */
async function fill(onlyMissing) {
  const c = await caches.open(NAME);
  for (const f of FILES) {
    const fixed = /-[0-9a-f]{12}[./]/.test(f);
    if ((fixed || onlyMissing) && await c.match(f)) continue;
    const r = await fetch(f, { cache: "no-cache" });
    if (!r.ok) throw new Error(f);
    await c.put(f, r);
  }
}
async function home(request) {
  const cached = async () => (await (await caches.open(NAME)).match(request, { ignoreSearch: true }));
  let timer;
  const late = new Promise((ok) => { timer = setTimeout(ok, 4000, null); });
  const net = fetch(request.url, { cache: "no-cache" }).then((r) => (r.ok ? r : null), () => null);
  const first = await Promise.race([net, late]);
  clearTimeout(timer);
  return first ?? (await cached()) ?? (await net) ?? Response.error();
}

self.addEventListener("install", (e) => e.waitUntil(fill(false).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const c = await caches.open(NAME);
  const keep = new Set(FILES.map((f) => new URL(f, self.registration.scope).href));
  for (const k of await c.keys()) if (!keep.has(k.url)) await c.delete(k);
  await self.clients.claim();
})()));
// 缓存被系统清掉过的话，补齐
self.addEventListener("message", (e) => { if (e.data === "fill") e.waitUntil(fill(true).catch(() => {})); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (/\/update\.(html|js)$/.test(u.pathname) || u.searchParams.has("ping") || e.request.cache === "reload") return;          // 强制更新页与联网校验永远走网络
  if (e.request.mode === "navigate") { e.respondWith(home(e.request)); return; }
  e.respondWith((async () => (await (await caches.open(NAME)).match(e.request, { ignoreSearch: true })) ?? fetch(e.request))());
});
