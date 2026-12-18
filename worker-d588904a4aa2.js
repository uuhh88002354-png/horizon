// 后台线程：载入 Pyodide（先载着，等密码），收到解密后的程序再启动。
import { loadPyodide } from "./rt-8545dca6c58d/pyodide.mjs";

const SITE = "/lib/python3.14/site-packages";
const loading = loadPyodide({
  indexURL: new URL("./rt-8545dca6c58d/", import.meta.url).href,
  env: { TZ: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Shanghai", HOME: "/home/pyodide" },
});
loading.catch(() => {});
let handle = null;

const ops = {
  async boot(wheels, core) {
    const py = await loading;
    for (const [, b] of wheels) py.unpackArchive(b, "wheel", { extractDir: SITE });
    for (const [path, b] of core) {
      py.FS.mkdirTree(path.slice(0, path.lastIndexOf("/")));
      py.FS.writeFile(path, b);
    }
    py.runPython("import importlib, sys; importlib.invalidate_caches(); sys.path.insert(0, '/app/core/src')");
    handle = py.pyimport("horizon.webapp").handle;
    return true;
  },
  // 星历库有全局状态；这里天然一次只算一件
  call: (...a) => handle(...a.map((x) => x ?? undefined)),
};
self.onmessage = async ({ data: { id, op, args } }) => {
  try {
    self.postMessage({ id, out: await ops[op](...args) });
  } catch (e) {
    console.error(e);
    self.postMessage({ id, error: op === "boot" ? "排盘程序没能启动，请刷新页面再试" : "计算出错，请检查输入" });
  }
};
