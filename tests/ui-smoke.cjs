const {chromium}=require("playwright-core");
const fs=require("node:fs"), assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
 const page=await browser.newPage({viewport:{width:680,height:720}});
 page.setDefaultTimeout(3500);
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.setContent(`<style>body{margin:0;font:14px "Microsoft YaHei";--background-primary:#fff;--background-secondary:#f4f5f7;--background-modifier-border:#dedfe1;--text-normal:#202020;--text-muted:#606060;--interactive-accent:#6950c9;--text-on-accent:white;--font-ui-small:13px}*{box-sizing:border-box}button{border:none}</style><div class="window-docker-view" style="height:100vh"><div class="window-docker-viewport"></div></div>`);
 await page.addStyleTag({path:"styles.css"});
 await page.evaluate(()=>{
   window.module={};
   const storage=new Map();
   Object.defineProperty(window,"localStorage",{value:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
   class TestModal {
     open() {
       this.el=document.body.createDiv({cls:"test-modal"});
       this.titleEl=this.el.createEl("h2");
       this.contentEl=this.el.createDiv();
       this.onOpen();
     }
     close(){this.onClose();this.el.remove();}
   }
   class TestSetting {
     constructor(root) {
       this.row=root.createDiv({cls:"setting-item"});
       this.nameEl=this.row.createDiv({cls:"setting-item-name"});
     }
     setName(text){this.nameEl.textContent=text;return this;}
     setDesc(text){this.row.createDiv({text});return this;}
     addButton(fn){
       const b=this.row.createEl("button");
       const api={setButtonText(t){b.textContent=t;return api;},setIcon(i){b.dataset.icon=i;return api;},
         setTooltip(t){b.title=t;return api;},onClick(f){b.addEventListener("click",f);return api;}};
       fn(api);return this;
     }
     addExtraButton(fn){return this.addButton(fn);}
     addToggle(fn){
       const el=this.row.createEl("input",{attr:{type:"checkbox"}});
       const api={setValue(v){el.checked=v;return api;},setDisabled(v){el.disabled=v;return api;},
         onChange(f){el.addEventListener("change",()=>f(el.checked));return api;}};
       fn(api);return this;
     }
   }
   window.require=id=>id==="obsidian"?{Plugin:class{},Modal:TestModal,Setting:TestSetting,ItemView:class{},PluginSettingTab:class{},Notice:class{},setIcon:(e,i)=>e.textContent=i==="pin"?"☆":"◈"}:{basename:s=>s.split("\\").pop()};
   Object.assign(HTMLElement.prototype,{
     empty(){this.replaceChildren()},setText(t){this.textContent=t},setAttr(k,v){this.setAttribute(k,v)},
     createEl(tag,o={}){const el=document.createElement(tag);el.className=o.cls||"";el.textContent=o.text||"";if(o.placeholder)el.placeholder=o.placeholder;for(const [k,v] of Object.entries(o.attr||{}))el.setAttribute(k,v);this.appendChild(el);return el},
     createDiv(o){return this.createEl("div",o)},createSpan(o){return this.createEl("span",o)},
     toggleClass(c,v){this.classList.toggle(c,v)},removeClass(c){this.classList.remove(c)},addClass(c){this.classList.add(c)}
   });
 });
 await page.addScriptTag({content:fs.readFileSync("main.js","utf8")+"\nwindow.TestView=WindowDockerView; window.lang=useLanguage;"});
 await page.evaluate(async()=>{
  window.events=[];
  const plugin=window.plugin=new module.exports();
  const leaves=[{view:{dockedHwnd:"55",dockedProcess:"EXCEL",dockedTitle:"工作簿",leaf:1}}];
  Object.assign(plugin,{pathPrefix:"test",settings:{pinnedApps:[]},saveSettings(){},refreshRibbonIcons(){},
    app:{workspace:{getLeavesOfType:()=>leaves,revealLeaf:()=>events.push("switch")}},
    bridge:{resolveObsidianHwnd:async()=>1,send:async cmd=>cmd==="installed_apps"?{ok:true,apps:Array.from({length:60},(_,i)=>({path:"C:\\Apps\\app"+i+".exe",label:"应用 "+i,processName:"App"+i}))}:{ok:true,windows:[{hwnd:"33",title:"Word 文档",processName:"WINWORD"}]}},
    activateOrTogglePinnedApp:app=>events.push("launch "+app.appKey)});
  const v=window.view=new TestView({},plugin);
  Object.assign(v,{viewportEl:document.querySelector(".window-docker-viewport"),app:plugin.app,
    syncDragZoneRect:()=>events.push("drag"),isInSidebar:()=>false,dockWindow:hwnd=>events.push("dock "+hwnd)});
  await v.renderViewportContent();
 });
 const buttons=page.locator(".window-docker-filter");
 assert.deepEqual(await buttons.allTextContents(),["全部 62","已嵌入 1","运行中 1","已安装 60"]);
 await page.getByText("切换",{exact:true}).click();
 await page.getByText("嵌入",{exact:true}).click();
 await buttons.nth(3).click();
 await page.getByText("显示更多").click();
 assert.equal(await page.locator(".window-docker-window-item").count(),60);
 await page.locator("input").fill("app25");
 await page.locator(".window-docker-window-item-actions button").first().click();
 assert.equal(await page.evaluate(()=>plugin.settings.pinnedApps[0].appKey),"app25");
 await page.getByText("启动",{exact:true}).click();
 assert.deepEqual(await page.evaluate(()=>window.events),["drag","switch","dock 33","launch app25"]);
 await page.locator("input").fill("not-found");
 assert.ok(await page.locator(".window-docker-empty-hint").isVisible());
 await page.locator("input").fill("");
 await buttons.first().click();
 for(const width of [680,320]){
  await page.setViewportSize({width,height:width===320?510:720});
  const widths=await page.locator(".window-docker-container,.window-docker-window-items,.window-docker-window-item").evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1));
  assert.ok(widths,"horizontal overflow at "+width);

 }
 for (const [language,heading] of [["en","Apps and windows"],["ja","アプリとウィンドウ"],["de","Apps und Fenster"],["zh","应用与窗口"]]) {
  await page.evaluate(async code=>{
   window.lang(code);
   plugin.bridge.send=async()=>({ok:true,windows:[{hwnd:"33",processName:"WINWORD",title:"Budget"},{hwnd:"34",processName:"WINWORD",title:"Budget"}]});
   await view.renderViewportContent();
  },language);
  assert.equal(await page.locator(".window-docker-header-title").textContent(),heading);
  const group=page.locator(".window-docker-group");
  assert.equal(await group.getAttribute("aria-expanded"),"false");
  await group.click();
  assert.equal(await page.locator(".is-grouped").count(),2);
  await page.locator(".is-grouped .window-docker-window-item-main").nth(1).click();
  assert.equal(await page.evaluate(()=>events.at(-1)),"dock 34");
  assert.ok(await page.locator(".window-docker-container,.window-docker-window-items,.window-docker-window-item").evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1)),language);
 }
 await page.evaluate(()=>{
   plugin.workspaceKey="fixture";plugin.readWorkspaces();
   plugin.activating=new Set();
   plugin.app.workspace.getLayout=()=>({main:{type:"split",children:[
     {type:"leaf",state:{type:"markdown",state:{file:"Report.md"}}}
   ]}});
   plugin.restoreWorkspace=async snapshot=>events.push("restore "+snapshot.name);
 });
 await page.locator(".window-docker-manage").click();
 const workspaceName=page.locator(".window-docker-save-form input");
 const save=page.locator(".window-docker-save-form button");
 await workspaceName.fill("Office");
 await save.click();
 assert.equal(await page.locator(".setting-item-name").first().textContent(),"Office");
 await workspaceName.fill("Office");
 await save.click();
 assert.ok(await page.locator(".window-docker-confirm").isVisible());
 await page.locator(".window-docker-confirm button").first().click();
 await page.locator('.test-modal [data-icon="pencil"]').click();
 const rename=page.locator(".setting-item-name input");
 await rename.fill("Research");
 await rename.press("Enter");
 assert.equal(await page.locator(".setting-item-name").first().textContent(),"Research");
 await page.locator(".test-modal input[type=checkbox]").check();
 assert.equal(await page.evaluate(()=>plugin.workspaceBook.startup),true);
 await page.locator(".test-modal .setting-item button").first().click();
 assert.equal(await page.evaluate(()=>events.at(-1)),"restore Research");
 await page.locator(".window-docker-manage").click();
 await page.locator('.test-modal [data-icon="trash"]').click();
 await page.locator(".window-docker-confirm button").last().click();
 assert.equal(await page.evaluate(()=>plugin.workspaceBook.items.length),1);
 await page.locator('.test-modal [data-icon="trash"]').click();
 await page.locator(".window-docker-confirm button").first().click();
 assert.equal(await page.evaluate(()=>plugin.workspaceBook.items.length),0);
 assert.equal(await page.evaluate(()=>plugin.workspaceBook.startup),false);
 console.log("PASS workspace UI: save, overwrite, rename, startup toggle, restore, cancel and delete");
 await page.evaluate(()=>{
  document.body.replaceChildren();
  plugin.settings.pinnedApps=[{appKey:"a"},{appKey:"b"},{appKey:"c"}];
  for(const {appKey} of plugin.settings.pinnedApps){
   const item=document.body.createEl("button",{text:appKey});
   plugin.bindPinSort(item,item,appKey);
  }
 });
 await page.getByText("a",{exact:true}).dragTo(page.getByText("c",{exact:true}));
 assert.deepEqual(await page.evaluate(()=>plugin.settings.pinnedApps.map(p=>p.appKey)),["b","c","a"]);
 console.log("PASS four languages, equal-title group selection, drag sorting");
 await page.setViewportSize({width:800,height:520});
 await page.evaluate(async()=>{
   document.body.replaceChildren();
   const aside=document.body.createDiv();
   aside.style.cssText="width:245px;height:380px";
   const explorer=aside.createDiv({text:"File explorer"});
   explorer.style.height="100px";
   const content=aside.createDiv({cls:"view-content"});
   content.style.height="280px";
   const root=document.body.createDiv();
   root.innerHTML='<div class="workspace-tabs"><div class="workspace-tab-header-container"><div class="workspace-tab-header-container-inner">main</div><button>+</button></div></div><div class="workspace-tabs mod-stacked"><div class="workspace-tab-header-container"><div class="workspace-tab-header-container-inner">stacked</div></div></div>';
   const ws=plugin.app.workspace;
   ws.rootSplit={containerEl:root};
   ws.leftSplit={containerEl:aside,collapsed:false,collapse(){this.collapsed=true;aside.hidden=true;plugin.desktop.schedule();},
     expand(){this.collapsed=false;aside.hidden=false;plugin.desktop.schedule();}};
   ws.rightSplit={};
   const leaves=[];
   function add(id,type,title,side=ws.rootSplit){
     const leaf={id,getRoot:()=>side,pinned:id==="one",getViewState:()=>({pinned:leaf.pinned}),
       on(event,fn){this.pinHandler=fn;return fn;},offref(){this.pinHandler=null;},
       view:{getViewType:()=>type,getDisplayText:()=>title},
       detach(){leaf.view.onClose?.();leaves.splice(leaves.indexOf(leaf),1);plugin.desktop.schedule();}};
     leaves.push(leaf);
     return leaf;
   }
   const file=window.testFile=add("one","markdown","Notes");
   file.view.file={path:"Reports/Notes.md"};
   add("two","markdown","Notes").view.file={path:"Planning/Notes.md"};
   add("web","webviewer","A very long web viewer tab with a long name");
   const app=add("doc","window-docker-view","Budget",ws.rightSplit);
   Object.assign(app.view,{isMinimizedByUser:true,dockedProcess:"EXCEL",
     restoreFromMinimized(){this.isMinimizedByUser=false;events.push("restore minimized");plugin.desktop.schedule();}});
   ws.getLeavesOfType=t=>leaves.filter(l=>l.view.getViewType()===t);
   ws.iterateAllLeaves=f=>leaves.forEach(f);
   ws.activeLeaf=file;
   ws.revealLeaf=async leaf=>{if(leaf.isDeferred)throw Error("unexpected load");};
   ws.setActiveLeaf=leaf=>{ws.activeLeaf=leaf;plugin.desktop.schedule();};
   ws.getLeftLeaf=split=>{
     if(!split) throw Error("must preserve file explorer");
     const leaf=add("pane","empty","",ws.leftSplit);
     leaf.setViewState=async state=>{
       leaf.view=new WindowTabsView(leaf,plugin);
       Object.assign(leaf.view,{leaf,contentEl:content});
       await leaf.view.onOpen();
     };
     return leaf;
   };
   plugin.desktop=new DesktopLayout(plugin);
   plugin.settings.hideHorizontal=true;
   await plugin.desktop.configure("verticalTabs",true);
 });
 const rail=page.locator(".wd-tabs");
 const rows=rail.locator(".wd-tab-row");
 assert.equal(await rows.count(),4);
 assert.equal(await rows.first().locator(".wd-tab-close").count(),0);
 await page.evaluate(()=>{testFile.pinned=false;testFile.pinHandler();});
 await rows.first().locator(".wd-tab-close").waitFor({state:"attached"});
 await page.evaluate(()=>{testFile.pinned=true;testFile.pinHandler();});
 await rows.first().locator(".wd-tab-pin").waitFor({state:"attached"});
 assert.equal(await page.getByText("main",{exact:true}).isVisible(),false);
 assert.ok(await page.getByText("stacked",{exact:true}).isVisible());
 assert.ok(await page.getByText("+",{exact:true}).isVisible());
 const filter=rail.locator("input");
 for(const [lang,placeholder] of [["en","Search tabs"],["de","Tabs suchen"],["ja","タブを検索"],["zh","搜索标签页"]]){
   await page.evaluate(async code=>{
     window.lang(code);
     await plugin.desktop.panes[0].view.onClose();
     await plugin.desktop.panes[0].view.onOpen();
   },lang);
   assert.equal(await filter.getAttribute("placeholder"),placeholder);
   assert.ok(await rail.evaluate(el=>[el,...el.querySelectorAll(".wd-tab-row,.wd-tab-tools,.wd-tab-list")].every(e=>e.scrollWidth<=e.clientWidth+1)));
 }
 await filter.fill("planning");
 assert.equal(await rows.count(),1);
 await filter.press("Enter");
 assert.equal(await page.evaluate(()=>plugin.app.workspace.activeLeaf.id),"two");
 await filter.fill("excel");
 await rail.locator(".wd-tab-link").click();
 assert.equal(await page.evaluate(()=>events.at(-1)),"restore minimized");
 await filter.fill("");
 await rows.nth(2).hover();
 await rows.nth(2).locator(".wd-tab-close").click();
 await page.waitForFunction(()=>document.querySelectorAll(".wd-tab-row").length===3);
 const pin=rail.locator(".wd-tab-tools button").first();
 await pin.click();
 await page.mouse.move(640,200);
 await rail.waitFor({state:"hidden"});
 await page.mouse.move(4,120);
 await rail.waitFor({state:"visible"});
 await filter.focus();
 await page.mouse.move(580,200);
 await page.waitForTimeout(520);
 assert.ok(await rail.isVisible(),"typing keeps the panel open");
 await filter.blur();
 await page.mouse.move(35,100);
 await page.mouse.down();
 await page.mouse.move(610,200);
 await page.waitForTimeout(520);
 assert.ok(await rail.isVisible(),"dragging keeps the panel open");
 await page.mouse.up();
 await pin.click();
 await page.mouse.move(680,240);
 await page.waitForTimeout(520);
 assert.ok(await rail.isVisible(),"pin keeps the panel open");
 await rail.locator(".wd-tab-tools button").nth(1).click();
 await page.mouse.move(720,225);
 await rail.waitFor({state:"hidden"});
 await page.evaluate(()=>plugin.desktop.toggleFocus());
 await rail.waitFor({state:"visible"});
 assert.equal(await page.evaluate(()=>plugin.desktop.panes.length),1);
 await page.evaluate(()=>plugin.desktop.configure("verticalTabs",false));
 assert.ok(await page.getByText("main",{exact:true}).isVisible());
 assert.ok(await page.getByText("File explorer",{exact:true}).isVisible());
 assert.equal(await page.evaluate(()=>plugin.desktop.doc),null);
 assert.equal(await page.evaluate(()=>testFile.pinHandler),null);
 console.log("PASS vertical tabs: four locales, narrow panel, duplicate notes, search, minimize, close, keyboard, hover, typing, drag, pin and focus restoration");
 await page.evaluate(async()=>{
   document.body.replaceChildren();
   const vp=document.body.createDiv({cls:"window-docker-viewport"});
   vp.style.cssText="position:absolute;top:40px;right:0;width:250px;height:420px";
   plugin.settings.enableDragOut=true;
   window.releases=[];
   plugin.bridge.send=async(cmd,args)=>{if(cmd==="release_grip")releases.push(args);return {ok:true};};
   Object.assign(view,{viewportEl:vp,dockedHwnd:"42",isMinimizedByUser:false,closed:false,
     leaf:{getRoot:()=>plugin.app.workspace.rightSplit}});
   await view.renderViewportContent();
 });
 const grip=page.locator(".window-docker-grip");
 const grab=async()=>{await page.mouse.move(650,51);await page.mouse.down();};
 await grab();
 await page.mouse.move(640,300);
 await page.mouse.up();
 await grab();
 await page.mouse.move(400,120);
 assert.ok(await grip.evaluate(e=>e.classList.contains("is-ready")));
 await page.keyboard.press("Escape");
 await page.mouse.up();
 await grab();
 await page.mouse.move(430,140);
 await page.mouse.move(601,58);
 await page.mouse.up();
 await grab();
 await page.mouse.move(410,121);
 await page.evaluate(()=>view.renderViewportContent());
 await page.mouse.up();
 assert.equal(await page.evaluate(()=>releases.length),0);
 await grab();
 await page.mouse.move(370,150);
 await page.mouse.up();
 assert.deepEqual(await page.evaluate(()=>releases),[{hwnd:"42",x:370,y:150,gripHeight:24}]);
 assert.equal(await page.evaluate(()=>view.cancelGrip),null);
 await page.evaluate(()=>{
   plugin.bridge.send=(cmd,args)=>new Promise(resolve=>{
     releases.push(args);
     window.replyToDrop=resolve;
   });
 });
 for(let i=0;i<2;i++){
   await grab();
   await page.mouse.move(395,140);
   await page.mouse.up();
 }
 assert.equal(await page.evaluate(()=>releases.length),2,"only one outstanding release");
 await page.evaluate(()=>replyToDrop({ok:false}));
 assert.equal(await page.evaluate(()=>view.dockedHwnd),"42");
 assert.equal(await page.evaluate(()=>view.releasingHwnd),null);
 await grab();
 await page.mouse.move(375,110);
 await page.mouse.up();
 assert.equal(await page.evaluate(()=>releases.length),3,"retry after busy response");
 await page.evaluate(()=>replyToDrop({ok:true}));
 console.log("PASS pending grip release, busy response and retry");
 console.log("PASS right sidebar grip: inside, Escape, return, cancelled render, single outside release");
 assert.deepEqual(errors,[]);
 console.log("PASS Chromium launcher: state counts, switch, dock, pagination, filter, pin, launch, empty state, wide + sidebar widths");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
