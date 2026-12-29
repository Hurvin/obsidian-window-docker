const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");
const source = fs.readFileSync(__dirname + "/../main.js", "utf8");
const exe = "C:\\Office Apps\\WINWORD.EXE";
const word = { processName: "WINWORD", label: "Word", appKey: "winword" };
const win = { hwnd: "42", processName: "WINWORD", title: "Doc" };

function setup() {
  const local = new Map(), notices = [], launches = [], docked = [], leaves = [], revealed = [];
  const context = {
    module: {}, console,
    localStorage: {
      getItem: key => local.get(key), setItem: (key, value) => local.set(key, value),
      removeItem: key => local.delete(key)
    },
    setTimeout: fn => setImmediate(fn),
    require(name) {
      if (name === "obsidian") return {
        Plugin: class {}, ItemView: class {}, PluginSettingTab: class {},
        Notice: class { constructor(text) { notices.push(text); } }
      };
      if (name === "child_process") return { spawn(...args) {
        launches.push(args);
        const child = new EventEmitter();
        child.unref = () => {};
        setImmediate(() => child.emit("spawn"));
        return child;
      }};
      if (name === "fs") return { existsSync: file => file === exe };
      return require(name);
    }
  };
  vm.runInNewContext(source, context);
  const plugin = new context.module.exports();
  Object.assign(plugin, {
    pathPrefix: "test:", activating: new Set(), pinnedRibbonEls: new Map(),
    settings: { pinnedApps: [word] },
    app: { workspace: { getLeavesOfType: () => leaves, revealLeaf: leaf => revealed.push(leaf) } },
    bridge: { resolveObsidianHwnd: async () => {}, send: async cmd =>
      cmd === "window_path" ? {path: exe} : {ok: true, windows: [win]} },
    saveSettings() {}, refreshRibbonIcons() {},
    openNewWindowDockerLeaf: async right => ({view:{dockWindow: hwnd => docked.push([hwnd, right])}})
  });
  return { plugin, notices, launches, docked, leaves, revealed, local };
}

test("release contains current C# helper", () => {
  const embedded = JSON.parse(source.split("const EMBEDDED_WIN32_HELPER_CS = ")[1].trim().slice(0,-1));
  assert.equal(embedded, fs.readFileSync(__dirname + "/../Win32Helper.cs", "utf8").replaceAll("\r\n","\n"));
});

test("reuse docked and restore minimized", async () => {
  const {plugin, leaves, revealed, launches} = setup();
  let restored = false;
  leaves.push({view:{dockedHwnd:"42", dockedProcess:"WINWORD", leaf:1,
    isMinimizedByUser:true, restoreFromMinimized: () => {restored=true;}}});
  await plugin.activateOrTogglePinnedApp(word);
  assert.deepEqual(revealed,[1]);
  assert.ok(restored);
  assert.equal(launches.length,0);
});

test("reuse desktop window and learn device-local path", async () => {
  const {plugin, docked, launches} = setup();
  await plugin.activateOrTogglePinnedApp(word,"right");
  assert.deepEqual(docked,[["42",true]]);
  assert.equal(plugin.launchPath(word.appKey),exe);
  assert.equal(launches.length,0);
});

test("launch once, skip splash, wait for stable HWND", async () => {
  const {plugin, local, launches, docked} = setup();
  local.set("test:winword",exe);
  const splash = {...win, hwnd:"8", className:"SplashScreen"};
  const matches = [null,splash,splash,win,win];
  plugin.findAvailableWindowByProcess = async () => matches.shift();
  await Promise.all([plugin.activateOrTogglePinnedApp(word),plugin.activateOrTogglePinnedApp(word)]);
  assert.equal(launches.length,1);
  assert.equal(launches[0][0],exe);
  assert.equal(launches[0][1].length,0);
  assert.equal(launches[0][2].shell,false);
  assert.deepEqual(docked,[["42",false]]);
});

test("missing or non-local paths require a picker, no shell fallback", async () => {
  const {plugin, local, launches} = setup();
  let picks = 0;
  plugin.chooseExecutable = () => picks++;
  plugin.findAvailableWindowByProcess = async () => null;
  for(const path of ["C:\\gone.exe", "cmd /c calc", "\\\\host\\share\\program.exe"]) {
    local.set("test:winword", path);
    await plugin.activateOrTogglePinnedApp(word);
  }
  assert.equal(picks,3);
  assert.equal(launches.length,0);
});

test("removing shortcut during startup cancels pending dock", async () => {
  const {plugin, local, docked} = setup();
  local.set("test:winword",exe);
  let calls = 0;
  plugin.findAvailableWindowByProcess = async () => {
    if (!calls++) return null;
    await plugin.removePinnedApp("winword");
    return win;
  };
  await plugin.activateOrTogglePinnedApp(word);
  assert.equal(docked.length,0);
  assert.equal(local.size,0);
  assert.equal(plugin.activating.size,0);
});

test("legacy settings tolerate missing labels and remove only selected app key", async () => {
  const {plugin} = setup();
  plugin.loadData = async () => ({ pinnedApps:[null,{processName:"msedge"},
    {appKey:"chatgpt", processName:"msedge", label:"ChatGPT"}, {processName:"Weixin"}] });
  await plugin.loadSettings();
  await plugin.removePinnedApp("edge");
  assert.deepEqual(Array.from(plugin.settings.pinnedApps, p => p.appKey),["chatgpt","wechat"]);
});

test("window enumeration failure never triggers launch", async () => {
  const {plugin, local, launches, notices} = setup();
  local.set("test:winword",exe);
  plugin.bridge.send = async () => ({ok:false});
  await plugin.activateOrTogglePinnedApp(word);
  assert.equal(launches.length,0);
  assert.match(notices[0],/窗口列表/);
});
