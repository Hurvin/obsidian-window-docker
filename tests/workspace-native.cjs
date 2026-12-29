// Exercise production workspace logic and the embedded native bridge with the two test HWNDs.
// The adapter only models Obsidian layout I/O. Never attach to a user's existing windows.
const vm = require("node:vm");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const [host, target, dir] = process.argv.slice(2);
const storage = new Map();
const sandbox = {
  process, console, setTimeout, clearTimeout, module: {}, document: {title:"Window Docker test host"},
  localStorage: { getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v) },
  require: id=>id==="obsidian" ? {
    Plugin:class {}, ItemView:class {}, Modal:class {}, PluginSettingTab:class {}, Notice:class {}
  } : require(id)
};
vm.runInNewContext(fs.readFileSync(__dirname+"/../main.js","utf8") +
  "\nthis.Bridge=Win32Bridge; this.View=WindowDockerView;",sandbox);

(async()=>{
  const bridge = new sandbox.Bridge(dir);
  const plugin = new sandbox.module.exports();
  const blank = {main:{type:"split",children:[{type:"tabs",children:[{type:"leaf",state:{type:"empty"}}]}]}};
  let leaves=[];
  let layout=blank;
  function createLeaf(state) {
    const leaf={id:"pane", updateHeader(){}};
    const view=new sandbox.View(leaf,plugin);
    Object.assign(view,state,{leaf,app:plugin.app,renderViewportContent:async()=>{},
      computePhysicalViewportRect:()=>({x:15,y:45,width:330,height:200,visible:true})});
    leaf.view=view;
    leaves=[leaf];
    return view;
  }
  const workspace={
    getLayout:()=>layout,
    getLeavesOfType:()=>leaves,
    requestSaveLayout(){},
    async changeLayout(next){
      for(const leaf of leaves) await leaf.view.onClose();
      leaves=[];
      layout=next;
      const state=next.main.children[0].children[0].state;
      if(state.type==="window-docker-view")createLeaf(state.state);
    }
  };
  Object.assign(plugin,{app:{workspace},bridge,workspaceKey:"lab",layoutEpoch:0,activating:new Set(),
    settings:{defaultMode:"overlay",defaultBorderless:false,defaultOpacity:100},
    syncAllViews(){},scheduleOverlaySync(){}});
  plugin.readWorkspaces();
  async function visibleAgain() {
    for (let i=0;i<15;i++) {
      const [w]=await plugin.workspaceWindows();
      if(w)return w.hwnd;
      await new Promise(r=>setTimeout(r,80));
    }
    throw new Error("Target did not return to desktop enumeration");
  }
  try {
    await bridge.start();
    bridge.resolveObsidianHwnd=async()=>host;
    bridge.obsidianHwnd=host;
    const send=bridge.send.bind(bridge);
    bridge.send=async(cmd,args)=>{
      if(cmd==="dock") {
        assert.equal(args.hwnd,target);
        assert.equal(args.obsidianHwnd,host);
      }
      const result=await send(cmd,args);
      if(cmd==="list_windows")result.windows=result.windows.filter(w=>w.hwnd===target);
      return result;
    };
    const [win]=await plugin.workspaceWindows();
    assert.equal(win.title,"Window Docker test target");
    assert.equal((await send("window_path",{hwnd:host})).title,"Window Docker test host");
    await plugin.saveWorkspace("Notes");
    const view=createLeaf({});
    await view.dockWindow(target,win.title,win.processName);
    assert.equal(view.dockedHwnd,target);
    layout=structuredClone(blank);
    layout.main.children[0].children[0]={id:"pane",type:"leaf",state:{type:"window-docker-view",state:view.getState()}};
    await plugin.saveWorkspace("Office");
    const [office,notes]=plugin.workspaceBook.items;
    assert.match(office.programs[0].path,/python.*\.exe$/i);
    assert.equal((await plugin.workspaceWindows()).length,0);
    await plugin.restoreWorkspace(notes);
    assert.equal(await visibleAgain(),target);
    await plugin.restoreWorkspace(office);
    assert.equal(leaves[0].view.dockedHwnd,target);
    assert.equal((await plugin.workspaceWindows()).length,0);
    await plugin.restoreWorkspace(plugin.workspaceBook.backup);
    assert.equal(await visibleAgain(),target);
    console.log("PASS package compilation, layout switch, real native release, same HWND reuse and undo");
  } finally {
    const exit=bridge.proc ? new Promise(r=>bridge.proc.once("exit",r)) : Promise.resolve();
    await bridge.stop();
    await exit;
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
