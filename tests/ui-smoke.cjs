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
   window.require=id=>id==="obsidian"?{Plugin:class{},ItemView:class{},PluginSettingTab:class{},Notice:class{},setIcon:(e,i)=>e.textContent=i==="pin"?"☆":"◈"}:{basename:s=>s.split("\\").pop()};
   Object.assign(HTMLElement.prototype,{
     empty(){this.replaceChildren()},setText(t){this.textContent=t},setAttr(k,v){this.setAttribute(k,v)},
     createEl(tag,o={}){const el=document.createElement(tag);el.className=o.cls||"";el.textContent=o.text||"";if(o.placeholder)el.placeholder=o.placeholder;for(const [k,v] of Object.entries(o.attr||{}))el.setAttribute(k,v);this.appendChild(el);return el},
     createDiv(o){return this.createEl("div",o)},createSpan(o){return this.createEl("span",o)},
     removeClass(c){this.classList.remove(c)},addClass(c){this.classList.add(c)}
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
 assert.deepEqual(errors,[]);
 console.log("PASS Chromium launcher: state counts, switch, dock, pagination, filter, pin, launch, empty state, wide + sidebar widths");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
