// 强制更新：只清网页缓存，不碰存档案的数据库。装着任何旧版都能用。
(async () => {
  try {
    const r = await fetch("./?ping=" + Date.now(), { cache: "no-store" });           // 顺带刷新浏览器自己的缓存
    if (!r.ok) throw new Error();
    for (const k of await caches.keys()) await caches.delete(k);
    const reg = await navigator.serviceWorker?.getRegistration();
    reg?.update().catch(() => {});
    location.replace("./?u=" + Date.now());
  } catch {
    document.getElementById("msg").textContent = "没连上网络，请换个网络再打开这个网址。档案不受影响。";
  }
})();
