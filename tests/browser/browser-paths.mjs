/* 浏览器路径解析（v3.5.143）
   —— 背景：Playwright 会按自己 package.json 里锁的 revision 去找浏览器；这台机器上装的是
      chromium-1169，而 playwright 1.64 期望更新的 revision，于是 `chromium.launch()` 直接报
      “Executable not found”。此前每个 e2e 各写一份 `/opt/vm/preinstall/.../chromium-1169/...`
      或只读 CHROME_PATH，版本一换就全红。
   —— 规则：显式 GAYME_CHROMIUM / CHROME_PATH / PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH 优先，
      其次扫描 PLAYWRIGHT_BROWSERS_PATH（默认 /opt/vm/preinstall/ms-playwright）下所有
      chromium-<数字>，按版本号从新到旧找真实存在的 chrome 二进制；最后回退系统 Chrome。
      找不到就返回空串，交回 Playwright 默认逻辑，绝不伪造路径。 */
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

const ENV_KEYS = ["GAYME_CHROMIUM", "CHROME_PATH", "PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH"];
let cachedPath;

function browserRoots() {
  const roots = [];
  for (const key of ["PLAYWRIGHT_BROWSERS_PATH", "PLAYWRIGHT_BROWSERS_PATH0"]) {
    if (process.env[key]) roots.push(process.env[key]);
  }
  roots.push("/opt/vm/preinstall/ms-playwright");
  return [...new Set(roots)];
}

function candidatesIn(dir) {
  return [
    join(dir, "chrome-linux64", "chrome"),
    join(dir, "chrome-linux", "chrome"),
    join(dir, "chrome-mac", "Chromium.app", "Contents", "MacOS", "Chromium"),
    join(dir, "chrome-win", "chrome.exe"),
  ];
}

function scanPlaywrightRoot(root) {
  let entries;
  try {
    entries = readdirSync(root, { withFileTypes: true });
  } catch {
    return "";
  }
  const dirs = entries
    .filter((e) => e.isDirectory() && /^chromium-\d+$/.test(e.name))
    .sort((a, b) => Number(b.name.split("-")[1]) - Number(a.name.split("-")[1]));
  for (const entry of dirs) {
    const hit = candidatesIn(join(root, entry.name)).find((p) => existsSync(p));
    if (hit) return hit;
  }
  return "";
}

export function findChromiumPath() {
  if (cachedPath !== undefined) return cachedPath;
  for (const key of ENV_KEYS) {
    const value = process.env[key];
    if (value && existsSync(value)) { cachedPath = value; return cachedPath; }
  }
  for (const root of browserRoots()) {
    const hit = scanPlaywrightRoot(root);
    if (hit) { cachedPath = hit; return cachedPath; }
  }
  const system = [
    "/opt/browser/chrome",
    "/usr/local/bin/chromium",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ].find((p) => existsSync(p));
  cachedPath = system || "";
  return cachedPath;
}

export function resetChromiumPathCache() {
  cachedPath = undefined;
}

export function chromiumLaunchOptions() {
  const executablePath = findChromiumPath();
  return executablePath ? { executablePath } : {};
}

/* Firefox 路径解析（v3.5.149 从 engine/graph/lazy-csp/title-prefetch 四处副本收口）
   —— 背景：PLAYWRIGHT_BROWSERS_PATH 常常只预装 Chromium，Firefox 落在 ~/.cache/ms-playwright；
      Playwright 按自己锁的 revision 找不到就报「Executable not found」。四处各抄一份后，
      playtest 一直没抄，`BROWSER=firefox npm run test:play` 这条写进用法注释的入口实际跑不起来。
   —— 规则：GAYME_FIREFOX 优先 → Playwright 期望路径 → 按 revision 拼两个常见缓存根 →
      扫任意已安装的 firefox-*（取版本最大）。找不到返回空串，交回 Playwright 默认逻辑。
      需要传 playwright 的 firefox 模块进来（要用它的 executablePath() 拿 revision）。 */
let cachedFirefoxPath;

export function findFirefoxPath(ff) {
  if (cachedFirefoxPath !== undefined) return cachedFirefoxPath;
  const resolve = () => {
    const expected = ff.executablePath();
    const revision = basename(dirname(dirname(expected)));
    const direct = [
      process.env.GAYME_FIREFOX,
      expected,
      join(homedir(), ".cache", "ms-playwright", revision, "firefox", "firefox"),
      join("/opt/vm/preinstall/ms-playwright", revision, "firefox", "firefox"),
    ].find((p) => p && existsSync(p));
    if (direct) return direct;

    const roots = [
      process.env.PLAYWRIGHT_BROWSERS_PATH,
      join(homedir(), ".cache", "ms-playwright"),
      "/opt/vm/preinstall/ms-playwright",
    ].filter(Boolean);
    const found = [];
    for (const root of roots) {
      if (!existsSync(root)) continue;
      for (const name of readdirSync(root)) {
        if (!name.startsWith("firefox-")) continue;
        const candidate = join(root, name, "firefox", "firefox");
        if (existsSync(candidate)) found.push(candidate);
      }
    }
    return found.sort().at(-1) || "";
  };
  cachedFirefoxPath = resolve();
  return cachedFirefoxPath;
}

/* 统一的 launch 参数：Chromium 专用的 --no-sandbox / --disable-dev-shm-usage 绝不传给 Firefox。
   modules 传 { firefox } 即可（firefox 模块用于取 revision）。 */
export function browserLaunchOptions(engineName, modules = {}) {
  if (engineName === "firefox") {
    const executablePath = modules.firefox ? findFirefoxPath(modules.firefox) : "";
    return { headless: true, ...(executablePath ? { executablePath } : {}) };
  }
  return {
    headless: true,
    ...chromiumLaunchOptions(),
    /* v3.5.238：PLAY_INSECURE=1 时放行自签证书。只设 newContext({ignoreHTTPSErrors}) 不够——
       Service Worker 的脚本下载不走 context 的那层，仍会报
       「An SSL certificate error occurred when fetching the script」，冒烟会因此判失败。
       这是 Instabox 免费箱（自签证书链）的测试环境问题，默认不开，必须显式启用。 */
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      ...(process.env.PLAY_INSECURE === "1" ? ["--ignore-certificate-errors"] : []),
    ],
  };
}
