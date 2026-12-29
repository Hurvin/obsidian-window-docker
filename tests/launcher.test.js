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
  vm.runInNewContext(source + "\nthis.rows = launcherRows; this.api = { useLanguage, tr, TEXT, groupWindows, WindowDockerView };", context);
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
  return { api: context.api, rows: context.rows, plugin, notices, launches, docked, leaves, revealed, local };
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

const installed = { ...word, label: "Microsoft Word", path: exe };
const excel = { label:"Excel", processName:"EXCEL", path:"C:\\Apps\\Excel.exe" };

test("catalog keeps individual windows but suppresses duplicate launches", () => {
  const {rows} = setup();
  const leaves = [{view:{dockedHwnd:"42", dockedProcess:"WINWORD", dockedTitle:"Doc"}}];
  const desktop = [win, {...win, hwnd:"43", title:"Budget"}, {...win, hwnd:"44", title:"Memo"}];
  const result = rows(leaves,desktop,[installed,excel],[],"");
  assert.deepEqual(Array.from(result,r => r.state),["docked","running","running","installed"]);
  assert.deepEqual(Array.from(result,r => r.hwnd),["42","43","44",undefined]);
  assert.equal(rows(leaves,desktop,[installed],[],"microsoft memo")[0].hwnd,"44");
  assert.equal(rows(leaves,desktop,[installed],[{...word,label:"写作"}],"写作").length,3);
  assert.equal(rows([],[],[installed],[],"winword.exe").length,1);
  assert.equal(rows([],[],[installed],[],"missing").length,0);
});

test("separate browser profile windows retain their own keys", () => {
  const {rows} = setup();
  const browser = {processName:"msedge",hwnd:"32",title:"ChatGPT - Microsoft Edge"};
  const edge = {processName:"msedge",label:"Microsoft Edge",path:"C:\\Apps\\msedge.exe"};
  assert.deepEqual(Array.from(rows([],[browser],[edge],[],""),r=>r.appKey),["chatgpt","edge"]);
});

test("concurrent scans share a request, validate paths and support forced refresh", async () => {
  const {plugin} = setup();
  let scans = 0;
  plugin.bridge.send = async cmd => {
    assert.equal(cmd,"installed_apps");
    scans++;
    return {ok:true,apps:[installed,{...installed,path:exe.toUpperCase()}, {...excel,path:"\\\\server\\x.exe"},excel]};
  };
  const [a,b] = await Promise.all([plugin.installedApps(),plugin.installedApps()]);
  assert.equal(a,b);
  assert.equal(a.length,2);
  assert.equal(await plugin.installedApps(),a);
  assert.equal(scans,1);
  await plugin.installedApps(true);
  assert.equal(scans,2);
});

test("failed scan is retryable and does not disable window enumeration", async () => {
  const {plugin} = setup();
  plugin.bridge.send = async cmd => cmd === "installed_apps" ? {ok:false} : {ok:true,windows:[win]};
  await assert.rejects(plugin.installedApps());
  assert.equal(await plugin.findAvailableWindowByProcess("WINWORD"),win);
  plugin.bridge.send = async () => ({ok:true, apps:[installed]});
  assert.equal((await plugin.installedApps()).length,1);
});

test("pin and unpin an installed program without starting or syncing its path", async () => {
  const {plugin,launches,local} = setup();
  plugin.settings.pinnedApps=[];
  const pin = {...word,executable:exe,location:"right"};
  await plugin.togglePinAppToRibbon(pin);
  assert.equal(plugin.launchPath("winword"),exe);
  assert.equal(plugin.settings.pinnedApps[0].location,"right");
  assert.equal(JSON.stringify(plugin.settings).includes("Office Apps"),false);
  await plugin.togglePinAppToRibbon(pin);
  assert.equal(local.size,0);
  assert.equal(plugin.settings.pinnedApps.length,0);
  assert.equal(launches.length,0);
});

test("unpinning is unnecessary for a one-off launch into the selected view", async () => {
  const {plugin,launches,local,docked} = setup();
  plugin.settings.pinnedApps=[];
  const matches=[null,win,win];
  plugin.findAvailableWindowByProcess=async()=>matches.shift();
  const received=[];
  const view={dockWindow:hwnd=>received.push(hwnd)};
  await plugin.activateOrTogglePinnedApp(installed,null,view);
  assert.deepEqual(received,["42"]);
  assert.equal(launches.length,1);
  assert.equal(local.size,0);
  assert.equal(plugin.settings.pinnedApps.length,0);
  assert.equal(docked.length,0);
  assert.equal(view.launchPending,false);
});

test("closing or filling source view during startup cancels docking", async () => {
  for (const change of [{closed:true},{dockedHwnd:"77"},{isPicking:true}]) {
    const {plugin,docked} = setup();
    const view={dockWindow:()=>docked.push("unexpected")};
    let calls=0;
    plugin.findAvailableWindowByProcess=async()=>{
      if (!calls++) return null;
      Object.assign(view,change);
      return win;
    };
    await plugin.activateOrTogglePinnedApp(installed,null,view);
    assert.equal(docked.length,0);
    assert.equal(view.launchPending,false);
  }
});

test("stale catalog rechecks running windows and never starts a missing target",async()=>{
  const {plugin,launches,notices}=setup();
  let selected;
  const view={dockWindow:hwnd=>{selected=hwnd;}};
  await plugin.activateOrTogglePinnedApp(installed,null,view);
  assert.equal(selected,"42");
  await plugin.activateOrTogglePinnedApp({...excel,appKey:"excel"},null,view);
  assert.equal(launches.length,0);
  assert.match(notices[0],/失效/);
});

test("all translations preserve parameters and unsupported languages fall back to English", () => {
  const {api} = setup();
  for (const [name, translations] of Object.entries(api.TEXT)) {
    assert.equal(translations.length, 4, name);
    for (const text of translations) {
      assert.ok(text.trim(), name);
      assert.deepEqual(text.match(/\{\d+\}/g)?.sort(), translations[0].match(/\{\d+\}/g)?.sort(), name);
    }
  }
  for (const [code, label] of [["de-DE","Andocken"],["ja","埋込"],["zh-CN","嵌入"],["fr","Dock"]]) {
    api.useLanguage(code);
    assert.equal(api.tr("dock"), label);
    assert.ok(api.tr("openError", "a{1}", "b").includes("a{1}"));
  }
});

test("same-title HWNDs stay selectable and states stay separate", () => {
  const {api, rows} = setup();
  const leaves = [{view:{dockedHwnd:"40",dockedProcess:"WINWORD",dockedTitle:"Doc"}}];
  const groups = api.groupWindows(rows(leaves, [win,{...win,hwnd:"43"}], [installed], [], ""));
  assert.equal(groups.length,2);
  assert.deepEqual(Array.from(groups[1].entries,w=>w.hwnd), ["42","43"]);
  assert.equal(groups[0].entries[0].state,"docked");
});

test("reordering pins persists the target order and leaves launch paths intact", async () => {
  const {plugin,local} = setup();
  plugin.settings.pinnedApps=[word,{appKey:"b"},{appKey:"c"}];
  local.set("test:winword",exe);
  let saves=0;
  plugin.saveSettings=async()=>saves++;
  await plugin.reorderPin("winword","c");
  assert.deepEqual(plugin.settings.pinnedApps.map(p=>p.appKey),["b","c","winword"]);
  await plugin.reorderPin("winword","b");
  await plugin.reorderPin("winword","winword");
  await plugin.reorderPin("missing","b");
  assert.equal(saves,2);
  assert.equal(plugin.launchPath("winword"),exe);
  assert.equal(plugin.settings.pinnedApps[0],word);
});

test("drag release clears only the matching view and never sends a second undock", () => {
  const {api,plugin} = setup();
  const v = new api.WindowDockerView({updateHeader(){}},plugin);
  let saved=0, renders=0;
  plugin.scheduleOverlaySync=()=>{};
  plugin.app.workspace.requestSaveLayout=()=>saved++;
  Object.assign(v,{app:plugin.app,leaf:{updateHeader(){}},dockedHwnd:"42",dockedTitle:"Doc",
    dockedProcess:"WINWORD",renderViewportContent(){renders++;}});
  v.handleBridgeEvent({event:"drag_released",hwnd:"43"});
  assert.equal(v.dockedHwnd,"42");
  v.handleBridgeEvent({event:"drag_released",hwnd:"42"});
  v.handleBridgeEvent({event:"drag_released",hwnd:"42"});
  assert.equal(v.dockedHwnd,null);
  assert.equal(v.getState().dockedProcess,"");
  assert.equal(v.getState().dockedTitle,"");
  assert.equal(saved,1);
  assert.equal(renders,1);
});

test("only a visible matching container accepts a drop and disabled zones unregister", async () => {
  const {api,plugin,docked} = setup();
  const v = new api.WindowDockerView({},plugin);
  plugin.settings.enableDragToDock=true;
  v.dockWindow=hwnd=>docked.push(hwnd);
  v.isViewportVisible=()=>true;
  const drop={event:"drag_dropped",viewId:v.viewId,hwnd:"55"};
  v.handleBridgeEvent({...drop,viewId:"different"});
  v.isPicking=true;
  v.handleBridgeEvent(drop);
  v.isPicking=false;
  v.handleBridgeEvent(drop);
  plugin.settings.enableDragToDock=false;
  v.handleBridgeEvent(drop);
  assert.deepEqual(docked,["55"]);
  v.lastDragKey="registered";
  const sent=[];
  plugin.bridge.send=async(cmd,opts)=>sent.push([cmd,opts.enabled]);
  await v.syncDragZoneRect();
  assert.deepEqual(sent,[["set_drag_zone",false]]);
});

test("physical viewport accounts for grip and changes to monitor scaling", () => {
  const {api,plugin}=setup();
  const v=new api.WindowDockerView({},plugin);
  const screen={devicePixelRatio:1.5};
  v.viewportEl={isConnected:true,ownerDocument:{defaultView:screen},
    getBoundingClientRect:()=>({left:100,top:50,width:400,height:300})};
  v.gripEl={getBoundingClientRect:()=>({height:24})};
  v.dockedHwnd="42";
  assert.deepEqual({...v.computePhysicalViewportRect()},{x:150,y:111,width:600,height:414,visible:true});
  screen.devicePixelRatio=2;
  assert.equal(v.computePhysicalViewportRect().height,552);
  v.dockedHwnd=null;
  assert.equal(v.computePhysicalViewportRect().height,600);
});
