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
        Plugin: class {}, Modal: class {}, ItemView: class {}, PluginSettingTab: class {},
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
  vm.runInNewContext(source + "\nthis.rows = launcherRows; this.api = { DesktopLayout, openTabs, useLanguage, tr, TEXT, groupWindows, WindowDockerView, layoutSlots, matchWorkspaceWindows };", context);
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
  return { storage: context.localStorage, api: context.api, rows: context.rows, plugin, notices, launches, docked, leaves, revealed, local };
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

test("a pending reconnect cannot pull a released sidebar app back into its old pane", async () => {
  const {api,plugin}=setup();
  const v=new api.WindowDockerView({},plugin);
  let found;
  plugin.findAvailableWindowByProcess=()=>new Promise(resolve=>{found=resolve;});
  plugin.scheduleOverlaySync=()=>{};
  plugin.app.workspace.requestSaveLayout=()=>{};
  const attempts=[];
  Object.assign(v,{app:plugin.app,leaf:{updateHeader(){}},dockedProcess:"WINWORD",dockedTitle:"Doc",
    dockWindow:hwnd=>attempts.push(hwnd),renderViewportContent(){}});
  const pending=v.tryAutoReconnect("WINWORD","Doc");
  v.dockedHwnd="42";
  v.handleBridgeEvent({event:"drag_released",hwnd:"42"});
  found(win);
  await pending;
  assert.deepEqual(attempts,[]);
  assert.equal(v.dockedHwnd,null);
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

function layoutFixture() {
  const env = setup();
  const {plugin,leaves,api}=env;
  const note={id:"note",type:"leaf",state:{type:"markdown",state:{file:"Office.md"}}};
  const pane=(id,title)=>({id,type:"leaf",state:{type:"window-docker-view",state:{
    dockedProcess:"WINWORD",dockedTitle:title,mode:"overlay",borderless:true,opacity:85}}});
  const office={main:{type:"split",direction:"vertical",children:[
    {type:"tabs",dimension:60,children:[note]},
    {type:"tabs",dimension:40,children:[pane("word","Report")]}]},
    right:{type:"split",collapsed:true,children:[{type:"tabs",children:[pane("side","Budget")]}]},
    lastOpenFiles:["Private.md"],"left-ribbon":{hiddenItems:{"test":true}}};
  const study={main:{type:"split",direction:"vertical",children:[
    {type:"tabs",children:[{...note,state:{type:"markdown",state:{file:"Study.md"}}}]}]},
    lastOpenFiles:["Study.md"],"left-ribbon":{hiddenItems:{}}};
  const calls=[];
  let layout=office;
  const useLayout=(next)=>{
    layout=next;
    leaves.length=0;
    for(const {id,state} of api.layoutSlots(layout)){
      const leaf={id,updateHeader(){},isDeferred:true,async loadIfDeferred(){this.isDeferred=false;}};
      leaf.view={leaf,...state,renderViewportContent:async()=>{},async dockWindow(hwnd,title,proc,restoring){
        assert.ok(restoring);
        calls.push("dock "+id+" "+hwnd);
        this.dockedHwnd=hwnd;
        this.dockedTitle=title;
        this.dockedProcess=proc;
      }};
      leaves.push(leaf);
    }
  };
  useLayout(office);
  const ws=plugin.app.workspace;
  Object.assign(ws,{getLayout:()=>layout,changeLayout:async next=>{calls.push("change");useLayout(next);},
    requestSaveLayout(){calls.push("save");}});
  plugin.workspaceKey="test:layouts";
  plugin.layoutEpoch=0;
  plugin.syncAllViews=()=>{};
  plugin.readWorkspaces();
  const windows=[{...win,title:"Budget"},{...win,hwnd:"43",title:"Report"}];
  plugin.bridge.send=async(cmd,params)=>{
    calls.push(cmd);
    if(cmd==="window_path")return {ok:true,path:exe,title:windows.find(w=>w.hwnd===params.hwnd)?.title};
    if(cmd==="list_windows")return {ok:true,windows};
    return {ok:true};
  };
  return {...env,calls,office,study,windows,ws,useLayout};
}

test("layout round trip preserves notes, proportions, sidebar and view settings",async()=>{
  const {plugin,ws,leaves,office,study,useLayout,calls,local,launches}=layoutFixture();
  leaves[0].view.dockedHwnd="43";
  leaves[1].view.dockedHwnd="42";
  await plugin.saveWorkspace(" Office ");
  const saved=plugin.workspaceBook.items[0];
  assert.equal(saved.name,"Office");
  assert.equal(saved.programs[0].path,exe);
  assert.equal(saved.layout.lastOpenFiles,undefined);
  assert.ok(!local.get(plugin.workspaceKey).includes("dockedHwnd"));
  office.main.children[0].dimension=15;
  useLayout(study);
  plugin.readWorkspaces();
  await plugin.restoreWorkspace(plugin.workspaceBook.items[0]);
  assert.equal(ws.getLayout().main.children[0].dimension,60);
  assert.equal(ws.getLayout().right.collapsed,true);
  assert.equal(leaves[0].view.opacity,85);
  assert.ok(leaves.every(leaf=>!leaf.isDeferred));
  assert.deepEqual(calls.filter(c=>c.startsWith("dock")),["dock word 43","dock side 42"]);
  assert.deepEqual(ws.getLayout().lastOpenFiles,["Study.md"]);
  assert.equal(launches.length,0);
  await plugin.restoreWorkspace(plugin.workspaceBook.backup);
  assert.equal(ws.getLayout().main.children[0].children[0].state.state.file,"Study.md");
  assert.ok(calls.indexOf("undock_all") < calls.lastIndexOf("change"));
  assert.equal(leaves.length,0);
});

test("reserve exact document titles first, never reuse handles or guess between ambiguous windows",()=>{
  const {api}=setup();
  const slots=["Old","Doc"].map(title=>({processName:"WINWORD",title}));
  const matches=api.matchWorkspaceWindows(slots,[win,{...win,hwnd:"44",title:"New title"}]);
  assert.equal(matches.get(slots[1]).hwnd,"42");
  assert.equal(matches.get(slots[0]).hwnd,"44");
  assert.equal(api.matchWorkspaceWindows(slots,[win,win]).size,1);
  assert.equal(api.matchWorkspaceWindows([slots[0]],[win,{...win,hwnd:"44"}]).size,0);
  assert.equal(api.matchWorkspaceWindows(slots,[{...win,title:"Other"}]).size,0);
  assert.equal(api.matchWorkspaceWindows(slots,[{...win,className:"SplashScreen"}]).size,0);
});

test("missing app stays in its slot until explicit launch and never steals an existing document",async()=>{
  const {plugin,leaves,windows,launches,useLayout,study}=layoutFixture();
  leaves[0].view.dockedHwnd="43";
  await plugin.saveWorkspace("Office");
  useLayout(study);
  windows.pop();
  await plugin.restoreWorkspace(plugin.workspaceBook.items[0]);
  const view=leaves[0].view;
  assert.equal(view.missingApp.path,exe);
  assert.equal(launches.length,0);
  assert.equal(leaves[1].view.dockedHwnd,"42");
  windows.length=0;
  let selected, polls=0;
  view.dockWindow=async hwnd=>{selected=hwnd;};
  plugin.workspaceWindows=async()=>polls++ ? [{...win,hwnd:"88",title:"New document"}] : [];
  await plugin.activateOrTogglePinnedApp({...view.missingApp,workspaceSlot:true},null,view);
  assert.equal(launches.length,1);
  assert.equal(selected,"88");
});

test("failed release and full storage leave the current layout and docked HWND intact",async()=>{
  const {plugin,leaves,storage,calls}=layoutFixture();
  await plugin.saveWorkspace("Office");
  const snapshot=plugin.workspaceBook.items[0];
  leaves[0].view.dockedHwnd="43";
  plugin.bridge.send=async()=>({ok:false});
  await assert.rejects(plugin.restoreWorkspace(snapshot),/释放/);
  assert.equal(plugin.workspaceBook.backup,null);
  storage.setItem=()=>{throw Error("Quota exceeded");};
  await assert.rejects(plugin.restoreWorkspace(snapshot),/存储/);
  assert.equal(leaves[0].view.dockedHwnd,"43");
  assert.ok(!calls.includes("change"));
  assert.equal(plugin.restoringWorkspace,false);
});

test("layout application failure rolls back the prior note and disables startup retry",async()=>{
  const {plugin,ws,study,useLayout}=layoutFixture();
  await plugin.saveWorkspace("Office");
  plugin.workspaceBook.startup=true;
  useLayout(study);
  const change=ws.changeLayout;
  let attempts=0;
  ws.changeLayout=async layout=>{if(!attempts++)throw Error("layout unavailable");await change(layout);};
  await assert.rejects(plugin.restoreWorkspace(plugin.workspaceBook.items[0]),/已返回/);
  assert.equal(attempts,2);
  assert.equal(plugin.workspaceBook.startup,false);
  assert.equal(ws.getLayout().main.children[0].children[0].state.state.file,"Study.md");
});

test("startup restoration is opt-in, layout-ready only and never repeats on plugin reload",async()=>{
  const {plugin,ws}=layoutFixture();
  let ready,restored;
  ws.onLayoutReady=fn=>{ready=fn;};
  plugin.registerWorkspaceStartup(true);
  assert.equal(ready,undefined);
  await plugin.saveWorkspace("Office");
  plugin.workspaceBook.startup=true;
  plugin.registerWorkspaceStartup(false);
  assert.equal(ready,undefined);
  plugin.restoreWorkspace=async item=>{restored=item.name;};
  plugin.registerWorkspaceStartup(true);
  assert.equal(restored,undefined);
  ready();
  assert.equal(restored,"Office");
});

test("workspace names, updates and deletion preserve the current default",async()=>{
  const {plugin,useLayout,study}=layoutFixture();
  await plugin.saveWorkspace("Office");
  useLayout(study);
  await plugin.saveWorkspace("Study");
  plugin.workspaceBook.startup=true;
  assert.throws(()=>plugin.editWorkspace(plugin.workspaceBook.items[0],"Office"),/已存在/);
  plugin.editWorkspace(plugin.workspaceBook.items[0],"Research");
  assert.equal(plugin.workspaceBook.last,"Research");
  await plugin.saveWorkspace("Research");
  assert.equal(plugin.workspaceBook.items.length,2);
  plugin.editWorkspace(plugin.workspaceBook.items[0],null);
  plugin.readWorkspaces();
  assert.equal(plugin.workspaceBook.startup,false);
  assert.equal(plugin.workspaceBook.items[0].name,"Office");
});

test("corrupt snapshots and concurrent operations cannot replace a layout",async()=>{
  const {plugin,local,calls}=layoutFixture();
  await plugin.saveWorkspace("Office");
  const item=plugin.workspaceBook.items[0];
  plugin.activating.add("winword");
  await assert.rejects(plugin.restoreWorkspace(item),/当前操作/);
  plugin.activating.clear();
  await assert.rejects(plugin.restoreWorkspace({layout:{}}),/读取/);
  local.set(plugin.workspaceKey,"invalid JSON");
  plugin.readWorkspaces();
  await assert.rejects(plugin.saveWorkspace("Attempt"),/读取/);
  assert.equal(local.get(plugin.workspaceKey),"invalid JSON");
  assert.equal(calls.length,0);
});

function desktopFixture() {
  const env = setup();
  const {plugin,api} = env;
  const ws = plugin.app.workspace;
  const panes = [];
  const calls = [];
  const classes = new Set();
  const root = { containerEl: {classList: {
    toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
    remove(name) { classes.delete(name); }
  }}};
  const left = {collapsed:true, expand(){this.collapsed=false;}, collapse(){this.collapsed=true;}};
  Object.assign(ws, { rootSplit:root, leftSplit:left, rightSplit:{},
    getLeavesOfType:type=>type==="window-docker-tabs"?panes:[],
    async revealLeaf(leaf){assert.ok(panes.includes(leaf));left.expand();},
    getLeftLeaf(split) {
      assert.equal(split,true);
      calls.push("split");
      const leaf={getRoot:()=>left,detach(){calls.push("detach");panes.splice(panes.indexOf(leaf),1);},
        async setViewState({type,active}){
          assert.equal(active,false);
          this.view={getViewType:()=>type,list:{isConnected:true,getClientRects:()=>[{}]},render(){}};
        }};
      panes.push(leaf);
      return leaf;
    }
  });
  const desktop=plugin.desktop=new api.DesktopLayout(plugin);
  return {...env,ws,panes,calls,classes,left,desktop};
}

test("upgrade keeps legacy settings and does not change the default layout", async () => {
  const {plugin,desktop,calls,classes,left}=desktopFixture();
  plugin.loadData=async()=>({pinnedApps:[word],defaultMode:"child",enableDragOut:false,verticalTabs:"false"});
  await plugin.loadSettings();
  await desktop.apply();
  assert.equal(plugin.settings.pinnedApps[0].label,"Word");
  assert.equal(plugin.settings.defaultMode,"child");
  assert.equal(plugin.settings.enableDragOut,false);
  for (const key of ["verticalTabs","autoHide","focusRibbon"]) assert.equal(plugin.settings[key],false);
  assert.deepEqual(calls,[]);
  assert.equal(classes.size,0);
  assert.equal(left.collapsed,true);
});

test("focus mode is temporary, reuses a pane and restores the prior sidebar", async () => {
  const {plugin,desktop,calls,classes,left,panes}=desktopFixture();
  const before=JSON.stringify(plugin.settings);
  await desktop.toggleFocus();
  assert.equal(left.collapsed,false);
  assert.ok(classes.has("wd-hide-tabs"));
  await desktop.apply();
  assert.equal(panes.length,1);
  await desktop.togglePin();
  assert.equal(desktop.autoHide,false);
  await desktop.toggleFocus();
  assert.equal(left.collapsed,true);
  assert.equal(classes.size,0);
  assert.equal(JSON.stringify(plugin.settings),before);
  assert.deepEqual(calls,["split","detach"]);
});

test("focus respects independent vertical tab preferences and cleans up after manual closure", async()=>{
  const {desktop,panes,calls,classes,left}=desktopFixture();
  await desktop.configure("verticalTabs",true);
  await desktop.configure("hideHorizontal",false);
  assert.equal(classes.size,0);
  await desktop.toggleFocus();
  assert.ok(classes.has("wd-hide-tabs"));
  await desktop.toggleFocus();
  assert.equal(classes.size,0);
  assert.deepEqual(calls,["split"]);
  await desktop.configure("hideHorizontal",true);
  assert.ok(classes.has("wd-hide-tabs"));
  panes[0].detach();
  desktop.update();
  assert.equal(desktop.enabled,false);
  assert.equal(classes.size,0);
  assert.equal(left.collapsed,true);
});

test("an unavailable sidebar leaves horizontal tabs usable and layout restoration is guarded",async()=>{
  const {plugin,desktop,ws,notices,classes}=desktopFixture();
  ws.getLeftLeaf=()=>null;
  plugin.restoringWorkspace=true;
  await desktop.toggleFocus();
  assert.equal(desktop.focus,false);
  plugin.restoringWorkspace=false;
  await desktop.toggleFocus();
  assert.equal(desktop.focus,false);
  assert.equal(classes.size,0);
  assert.equal(notices.length,1);
});

test("vertical list preserves duplicate leaves and excludes sidebar tools and popouts",()=>{
  const {ws,api}=desktopFixture();
  const leaf=(root,type,title)=>({getRoot:()=>root,getDisplayText:()=>title,
    view:{getViewType:()=>type},getViewState:()=>({state:{file:"Folder/Doc.md"},pinned:true})});
  const a=leaf(ws.rootSplit,"markdown","Doc");
  const b=leaf(ws.rootSplit,"markdown","Doc");
  b.isDeferred=true;
  const c=leaf(ws.rightSplit,"window-docker-view","Budget");
  c.view.isMinimizedByUser=true;
  const all=[leaf(ws.leftSplit,"file-explorer","Files"),a,b,c,leaf({},"markdown","Popout"),
    leaf(ws.leftSplit,"window-docker-tabs","Tabs"),leaf(ws.rootSplit,"webviewer","Web")];
  ws.iterateAllLeaves=fn=>all.forEach(fn);
  const tabs=api.openTabs(ws);
  assert.deepEqual(Array.from(tabs,t=>t.leaf),[a,b,c,all[6]]);
  assert.equal(tabs[1].detail,"Folder/Doc.md");
  assert.equal(tabs[1].pinned,true);
  assert.equal(tabs[2].minimized,true);
});

test("a collapsed sidebar never advertises a Windows drop target, even during animation",()=>{
  const {api,plugin,ws,left}=desktopFixture();
  const v=new api.WindowDockerView({},plugin);
  Object.assign(v,{app:plugin.app,leaf:{getRoot:()=>left},viewportEl:{
    isConnected:true,getBoundingClientRect:()=>({width:300,height:500})}});
  assert.equal(v.isViewportVisible(),false);
  left.expand();
  assert.equal(v.isViewportVisible(),true);
  v.leaf.getRoot=()=>ws.rootSplit;
  left.collapse();
  assert.equal(v.isViewportVisible(),true);
});

test("plugin unload during focus removes only the navigation pane and restores the split", async()=>{
  const {desktop,plugin,left,panes,classes,calls}=desktopFixture();
  left.expand();
  await desktop.toggleFocus();
  left.collapse();
  plugin.bridge=null;
  plugin.overlayRafId=null;
  await plugin.onunload();
  assert.equal(panes.length,0);
  assert.equal(classes.size,0);
  assert.equal(left.collapsed,false);
  assert.deepEqual(calls,["split","detach"]);
});

test("a workspace saved in focus mode retains the original sidebar preference", async()=>{
  const {plugin,ws,desktop}=desktopFixture();
  const layout={main:{type:"split",children:[{type:"leaf",state:{type:"empty"}}]},left:{type:"split",collapsed:true,children:[]}};
  ws.getLayout=()=>layout;
  desktop.focus=true;
  desktop.beforeFocus=false;
  const saved=await plugin.captureWorkspace("Test");
  assert.equal(saved.layout.left.collapsed,false);
  assert.equal(layout.left.collapsed,true);
});

test("pinned app reuse waits for a collapsed sidebar before resyncing its window", async()=>{
  const {plugin,leaves}=setup();
  const calls=[];
  plugin.app.workspace.revealLeaf=async()=>{await Promise.resolve();calls.push("reveal");};
  leaves.push({view:{dockedHwnd:"42",dockedProcess:"WINWORD",leaf:{},
    syncWindowRect:async force=>calls.push(force?"refresh":"cached")}});
  await plugin.activateOrTogglePinnedApp(word);
  assert.deepEqual(calls,["reveal","refresh"]);
});

test("rename, sort and remove dispose registered ribbon actions, including focus", async()=>{
  const {plugin}=setup();
  delete plugin.refreshRibbonIcons;
  const registry=new Map();
  plugin.addChild=child=>{
    registry.set(child,[]);
    child.addRibbonIcon=(icon,title)=>{
      registry.get(child).push(title);
      return {addEventListener(){},setAttribute(){}};
    };
    return child;
  };
  plugin.removeChild=child=>assert.ok(registry.delete(child));
  plugin.desktop={focus:false};
  plugin.settings.focusRibbon=true;
  plugin.refreshFocusRibbon();
  plugin.settings.pinnedApps=[{...word},{appKey:"excel",label:"Excel",processName:"EXCEL"}];
  plugin.refreshRibbonIcons();
  plugin.settings.pinnedApps[0].label="Revised";
  await plugin.reorderPin("winword","excel");
  const names=()=>[...registry.values()].flat();
  assert.equal(names().length,3);
  assert.equal(names().filter(s=>s.includes("Revised")).length,1);
  assert.ok(!names().some(s=>s.includes("Word")));
  await plugin.removePinnedApp("winword");
  assert.equal(names().length,2);
  assert.ok(!names().some(s=>s.includes("Revised")));
  plugin.settings.focusRibbon=false;
  plugin.refreshFocusRibbon();
  assert.equal(names().length,1);
  assert.ok(names()[0].includes("Excel"));
});
