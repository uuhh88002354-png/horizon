// 外壳：取加密包 → 用密码解开 → 启动排盘程序与界面。这里不含任何排盘内容。
const $ = (id) => document.getElementById(id);
// 载入页的语言：选过就照选的，没选过随系统（与界面 i18n/lang.ts 同一规则，自用各版）
let EN = false;
try { const l = localStorage.getItem("lang"); EN = l ? l === "en" : !navigator.language.toLowerCase().startsWith("zh"); } catch { /* 读不到就用中文 */ }
const SAY_EN = { "正在载入…": "Loading…", "正在启动排盘程序…": "Starting the chart engine…", "正在核对密码…": "Checking the password…", "密码不对": "Wrong password",
  "浏览器版本太旧，请升级系统或换用新版 Safari / Chrome / Edge": "This browser is too old; please update it or use a recent Safari, Chrome or Edge", "出错了，请刷新页面": "Something went wrong; please reload the page" };
const say = (t) => { $("msg").textContent = EN ? SAY_EN[t] ?? t : t; };
if (EN) {
  document.documentElement.lang = "en";
  $("g-name").textContent = "Moonview Stars"; $("g-alt").textContent = "月见星空";
  $("ver").textContent = "Moonview Stars 1.0"; $("wish").textContent = "May the stars guide you";
  $("pass").placeholder = "Access password"; $("pass").setAttribute("aria-label", "Access password");
  $("keep").nextSibling.textContent = "Remember on this device"; $("go").textContent = "Enter";
  say("正在载入…");
}
// 载入页跟着上次的外观
let look = null;
try { look = localStorage.getItem("theme"); } catch { /* 读不到就用默认 */ }
look = look === "light" ? "day" : look === "dark" ? "night" : look;
document.documentElement.dataset.theme = ["day", "night", "ink", "starlight", "alchemy"].includes(look) ? look : "starlight";
const pause = (t) => new Promise((ok) => setTimeout(ok, t));
const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

/* ---------- 安卓应用的外壳（网页里没有） ---------- */
const shell = globalThis.HorizonApp;
const asked = new Map();
let turn = 0;
globalThis.horizonAppReply = (id, v) => { asked.get(id)?.(v); asked.delete(id); };
const toShell = (op, ...args) => new Promise((ok, no) => {
  const id = ++turn;
  asked.set(id, ok);
  try { shell[op](id, ...args); } catch (e) { asked.delete(id); no(e); }
});
/** 状态栏底色跟着外观 */
function bars() {
  const rgb = [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor.match(/[\d.]+/g)?.map(Number)).find((c) => c && (c[3] ?? 1) > 0.5);
  if (rgb) shell.bars((rgb[0] << 16) | (rgb[1] << 8) | rgb[2]);
}
if (shell) new MutationObserver(() => setTimeout(bars, 60)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

/* ---------- 版本与更新 ---------- */
const VERSION = "2026-12-04 09:17";
$("ver").dataset.build = VERSION;             // 版本名写在页面上，构建时间只留给核对用（档案库底部也写着）
let registration = null;
function ready() {
  if ($("newver")) return;
  const bar = document.createElement("div");
  bar.id = "newver";
  bar.setAttribute("role", "status");
  bar.style.cssText = "position:fixed;z-index:99;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));max-width:480px;margin:auto;display:flex;gap:12px;align-items:center;justify-content:space-between;padding:10px 14px;border-radius:6px;background:#2b2f5e;color:#fff;box-shadow:0 6px 28px rgb(0 0 0/.35);font:16px/1.5 sans-serif";
  bar.append("新版已下载好");
  const b = document.createElement("button");
  b.textContent = "立即更新";
  b.style.cssText = "min-height:44px;padding:0 16px;border:0;border-radius:4px;background:#fff;color:#1c2049;font:inherit";
  b.onclick = () => { b.disabled = true; b.textContent = "正在换上…"; return (shell ? shell.apply() : location.reload()); };
  bar.append(b);
  document.body.append(bar);
}
let checking = null;                          // 启动时的自动检查与手动点的共用一次，不排队
/** 问服务器有没有新版。有就在后台下载，下好弹出更新条。tell：过程中说给人听 */
async function checkUpdate(tell) {
  if (shell) {
    checking ??= toShell("check").finally(() => { checking = null; });
    const t0 = Date.now();
    const tick = () => {
      const n = Math.round((Date.now() - t0) / 1000);
      let at = "";
      try { at = shell.doing?.() ?? ""; } catch { /* 旧外壳没有这一项 */ }
      tell(`${at || "正在检查，有新版就下载"}…已等 ${n} 秒${n >= 30 && !at.includes("下载") ? "。多半是网络连不上 github.io，可换个网络再试" : ""}`);
    };
    if (tell) tick();
    const timer = tell && setInterval(tick, 1000);
    const r = await checking.finally(() => clearInterval(timer));
    if (r === "ready") { ready(); return "新版已下载好，点「立即更新」换上"; }
    return r === "latest" ? "已经是最新版" : `没有更新成（${r.slice(1) || "没连上网络"}），稍后再试；现在这版照常能用`;
  }
  const sw = await fetch("sw.js", { cache: "no-cache" }).then((r) => (r.ok ? r.text() : ""), () => "");
  if (!sw) return "没连上网络，稍后再试";
  if (sw.includes("boot-f2394eaaffe6.js")) return "已经是最新版";
  registration?.update().catch(() => {});
  return "有新版，正在后台下载，好了会弹出提示";
}
function watch() {
  if (shell) {                                                // 应用：打开时悄悄查一次，之后每次切回来、最多半小时一次
    let last = 0;
    const look = () => { if (document.visibilityState === "visible" && Date.now() - last > 30 * 60e3) { last = Date.now(); checkUpdate().catch(() => {}); } };
    setTimeout(look, 4000);
    document.addEventListener("visibilitychange", look);
    return;
  }
  if (!("serviceWorker" in navigator)) return;
  const had = Boolean(navigator.serviceWorker.controller);
  let seen = had;
  navigator.serviceWorker.addEventListener("controllerchange", async () => {
    if (!seen) { seen = true; return; }                       // 第一次安装，不算更新
    const r = await caches.open("horizon-site").then((c) => c.match("index.html")).catch(() => null);
    if (r && !(await r.text()).includes("boot-f2394eaaffe6.js")) ready();   // 缓存已换成别的版本
  });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(async (r) => {
    registration = r;
    r.update().catch(() => {});
    (await navigator.serviceWorker.ready).active?.postMessage("fill");
  }).catch(() => {});
  // 苹果手机切回来只是恢复页面，不会重新载入，所以每次切回来都问一下
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") registration?.update().catch(() => {}); });
  setInterval(() => registration?.update().catch(() => {}), 30 * 60e3);
}

/* ---------- 设备本地存储 ---------- */
let opening;
function db() {
  return opening ??= new Promise((ok, no) => {
    const r = indexedDB.open("horizon", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("keys"); r.result.createObjectStore("charts", { keyPath: "id" }); };
    // 别的标签页要升级或清除数据库时让出来，免得互相卡住
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = undefined; }; ok(r.result); };
    r.onerror = () => { opening = undefined; no(r.error); };
  });
}
/** 一次事务；fn 里只能等待数据库自己的请求。等事务真正落盘才算完成 */
async function tx(store, mode, fn) {
  const t = (await db()).transaction(store, mode);
  const done = new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); });
  done.catch(() => {});
  const out = await fn(t.objectStore(store));
  await done;
  return out;
}

/* ---------- 解密 ---------- */
const HEAD = 4 + 16 + 4 + 12;
async function derive(pass, salt, iterations) {
  const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, raw, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
}
async function decrypt(key, box) {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: box.iv, additionalData: box.head }, key, box.body);
  const zip = new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip")));
  const b = new Uint8Array(await zip.arrayBuffer());
  const n = new DataView(b.buffer).getUint32(0);
  const list = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)));
  const out = new Map();
  let at = 4 + n;
  for (const [name, size] of list) { out.set(name, b.slice(at, at + size)); at += size; }
  return out;
}

/* ---------- 排盘程序（后台线程） ---------- */
const worker = new Worker("worker-d588904a4aa2.js", { type: "module" });
const waiting = new Map();
let seq = 0, dead = "";
function fail(m) {
  dead = m || "排盘程序出错，请刷新页面";
  for (const w of waiting.values()) w.no(new Error(dead));
  waiting.clear();
}
worker.onerror = (e) => { e.preventDefault(); fail("排盘程序没能启动，请刷新页面再试"); };
worker.onmessage = ({ data }) => {
  const w = waiting.get(data.id);
  waiting.delete(data.id);
  if (w) data.error ? w.no(new Error(data.error)) : w.ok(data.out);
};
function ask(op, args, transfer = []) {
  if (dead) return Promise.reject(new Error(dead));
  return new Promise((ok, no) => { waiting.set(++seq, { ok, no }); worker.postMessage({ id: seq, op, args }, transfer); });
}
const py = async (method, url, body, old) => JSON.parse(await ask("call", [method, url, body && JSON.stringify(body), old && JSON.stringify(old)]));

/** 删除记录：编号 → 何时删的。只用于合并备份 */
const graves = () => tx("keys", "readonly", (s) => req(s.get("deleted"))).then((x) => x ?? {});
async function bury(add, back = []) {
  await tx("keys", "readwrite", async (s) => {
    const all = { ...(await req(s.get("deleted")) ?? {}), ...add };
    for (const id of back) delete all[id];
    s.put(all, "deleted");
  });
}
/** 设备里的全部档案与删除记录 */
async function device() {
  const all = await tx("charts", "readonly", (s) => req(s.getAll()));
  return { charts: all.sort((a, b) => b.seq - a.seq).map((x) => x.data), deleted: await graves() };
}

/** 与电脑版接口同样的地址与返回；命盘读写走设备本地存储，其余交给排盘程序 */
async function call(method, url, body) {
  if (url === "/api/backup") return py("POST", url, undefined, await device());
  const m = /^\/api\/charts(?:\/(import|[0-9a-f]{32}))?$/.exec(url);
  if (!m) return py(method, url, body);
  const gone = { status: 404, body: { detail: "找不到这个命盘，可能已被删除" } };
  try {
    if (method === "GET") {
      const all = await tx("charts", "readonly", (s) => req(s.getAll()));
      return { status: 200, body: all.sort((a, b) => b.seq - a.seq).map((x) => x.data) };
    }
    if (method === "DELETE") {
      const had = await tx("charts", "readwrite", async (s) => { const x = await req(s.get(m[1])); if (x) s.delete(m[1]); return x; });
      if (had) await bury({ [m[1]]: new Date().toISOString().slice(0, 19) + "+00:00" });
      return had ? { status: 200, body: { ok: true } } : gone;
    }
    let old;
    if (method === "PUT") {
      old = await tx("charts", "readonly", (s) => req(s.get(m[1])));
      if (!old) return gone;
    }
    const r = await py(method, url, body, m[1] === "import" ? await device() : old?.data);
    if (r.status !== 200) return r;
    navigator.storage?.persist?.().catch(() => {});
    if (m[1] === "import") {
      if (r.body.items) return r;                                // 只看会改什么，还没写
      await tx("charts", "readwrite", async (s) => {
        let n = 0;
        for (const data of r.body.put) {
          const was = await req(s.get(data.id));
          s.put({ id: data.id, seq: was ? was.seq : -Date.now() - n++, data });
        }
        for (const id of Object.keys(r.body.drop)) s.delete(id);
      });
      await bury(r.body.drop, r.body.put.map((x) => x.id));
      return { status: 200, body: r.body.counts };
    }
    await tx("charts", "readwrite", (s) => req(s.put({ id: r.body.id, seq: Date.now(), data: r.body })));
    return r;
  } catch (e) {
    if (dead) throw e;
    return { status: 500, body: { detail: `这台设备的本地存储读写失败：${e?.message ?? e}` } };
  }
}

async function launch(files) {
  say("正在启动排盘程序…");
  const core = [], wheels = [];
  for (const [name, bytes] of files) {
    if (name.startsWith("wheels/")) wheels.push([name.slice(7), bytes]);
    else if (name.startsWith("app/")) core.push(["/" + name, bytes]);
  }
  await ask("boot", [wheels, core], [...wheels, ...core].map(([, b]) => b.buffer));
  globalThis.horizonDevice = {
    call,
    version: VERSION,
    checkUpdate,
    ...(shell ? {
      app: true,
      async save(name, mime, data) {
        const r = await toShell("save", name, mime, data);
        if (r.startsWith("!")) throw new Error(r.slice(1));
        return r === "ok" ? "已保存" : "已取消";
      },
      copy(text) { shell.copy(text); },
    } : { forceUpdate() { location.href = "update.html"; } }),
    async lock() { await tx("keys", "readwrite", (s) => req(s.delete("key"))); location.reload(); },
  };
  const style = document.createElement("style");
  style.textContent = new TextDecoder().decode(files.get("ui/app.css"));
  const url = URL.createObjectURL(new Blob([files.get("ui/app.js")], { type: "text/javascript" }));
  const ready = new Promise((ok) => addEventListener("horizon-ready", ok, { once: true }));
  $("gate-base").remove();
  document.head.append(style);
  await import(url);
  if (shell) { shell.ok(); setTimeout(bars, 300); }
  // 界面在载入页底下铺好、字体就绪，载入页再淡去
  await Promise.race([ready, pause(6000)]);
  await Promise.race([document.fonts.load("20px WenKai", "月").catch(() => {}), pause(1500)]);
  $("gate").classList.add("leave");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) await pause(620);
  $("gate").remove();
  $("gate-style").remove();
  URL.revokeObjectURL(url);
}

async function main() {
  if (!globalThis.DecompressionStream || !crypto.subtle) { say("浏览器版本太旧，请升级系统或换用新版 Safari / Chrome / Edge"); return; }
  watch();
  const r = await fetch("payload-849b35ca9f1d.bin");
  if (!r.ok) throw new Error(`载入失败（${r.status}）`);
  const b = new Uint8Array(await r.arrayBuffer());
  const box = { salt: b.slice(4, 20), iterations: new DataView(b.buffer).getUint32(20), iv: b.slice(24, HEAD), head: b.slice(0, HEAD), body: b.slice(HEAD) };

  // 本地数据库被占住时不干等，直接让输密码
  const key = await Promise.race([tx("keys", "readonly", (s) => req(s.get("key"))).catch(() => null), new Promise((ok) => setTimeout(ok, 3000, null))]);
  if (key) {
    let files;
    try { files = await decrypt(key, box); } catch { /* 密码已换，重新输入 */ }
    if (files) return launch(files);
  }
  say("");
  shell?.ok();
  $("form").hidden = false;
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    $("go").disabled = true;
    say("正在核对密码…");
    let k, files;
    try {
      k = await derive($("pass").value, box.salt, box.iterations);
      files = await decrypt(k, box);
    } catch {
      say("密码不对");
      $("go").disabled = false;
      $("pass").select();
      return;
    }
    $("pass").value = "";
    $("form").hidden = true;
    if ($("keep").checked) void tx("keys", "readwrite", (s) => req(s.put(k, "key"))).catch(() => {});
    launch(files).catch(oops);
  };
}
function oops(e) {
  if ($("gate")) { $("gate").hidden = false; say(e?.message || "出错了，请刷新页面"); }
}
main().catch(oops);
