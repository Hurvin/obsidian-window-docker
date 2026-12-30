# Changelog

## [2.0.3](https://github.com/Hurvin/obsidian-window-docker/releases/tag/2.0.3) · Vertical tabs, workspaces and window visibility

This release includes all changes since 1.3.0. Versions 1.4.0 through 2.0.2 were development milestones.

### Window visibility and ribbon cleanup

- Repair the stacking order of overlay apps such as Windows Calculator when the Obsidian window covers them. Recheck after canceling a drag, restoring a minimized app, reopening a sidebar or reusing a tab.
- Request foreground activation once on a user drop. Windows may leave keyboard focus in Obsidian. The visibility check does not force focus or use always-on-top.
- Unregister old ribbon actions when renaming, reordering or removing shortcuts. Widen the native resize handle directly above the vertical tabs panel.

修复计算器仍在面板中却被主窗口遮住、删除快捷方式后旧图标残留的问题。加宽垂直标签上方的分隔线。拖出后请求前台激活，键盘焦点仍由 Windows 决定。

### 2.0.2 · Keep windows visible after a drop

- Release overlay windows without reparenting them. This avoids an unnecessary hide notification that can affect apps with tray behavior.
- Move the window straight to the drop point. Closing the tab or using the undock action still restores the saved placement.
- Check responsiveness before changing ownership on a grip drop. Keep the app docked if it is busy and allow another attempt.
- Add native WinForms and optional Qt 5 coverage for invisible transitions, plus a test for retrying a busy app.

针对微信右侧栏拖出后卡顿、窗口消失的反馈，修复了贴合模式释放时多余的隐藏操作。拖出直接定位到落点，应用暂时无响应时保留挂载供重试。手动释放和关闭标签仍恢复原窗口状态。

### 2.0.1 · Grip drag fix

- Track the drag handle through pointer capture and release at the actual drop point. This also works when an app starts directly in the right sidebar and the drop lands in the editor.
- Cancel on Escape, pointer loss or a return inside the pane. Keep the native title bar gesture unchanged.
- Ignore delayed reconnects after a deliberate release. Use a new native helper filename so upgrades compile the fix.

修复从右侧栏用 ⠿ 手柄拖出时可能没有响应的问题。将手柄拖到笔记区即可释放，按 Esc 或拖回原处可取消。[逐项测试清单](tests/manual-zh.md)

### 2.0.0 · Vertical tabs and focus mode

- Add an optional, resizable left sidebar pane for notes, web pages and external windows. Search by title, path or process. Switch to a minimized window or close a tab to return its app to Windows.
- Add a temporary focus mode with a command and optional ribbon button. Reveal the sidebar at the left edge, pin it open, or keep the original horizontal tabs visible outside focus mode.
- Preserve pinned tabs, standard window controls and saved sidebar preferences. Restore the original layout on exit and remove the navigation pane when disabled.
- Keep existing settings, native docking, drag controls and local workspaces. Add Chinese, English, Japanese and German labels and regression checks.

新增可选的垂直标签页和专注模式，支持搜索、切换、关闭标签、悬停展开与固定侧栏。升级默认保留原布局，退出专注模式后恢复此前的侧栏状态。包含 1.4.0 的本地工作区功能。

### 1.4.0 · Local workspaces

- Save, rename, replace and delete named layouts with notes, tabs, split sizes, sidebars and external window preferences.
- Restore matching windows without launching applications automatically. Missing apps get a reconnect or launch action in the original pane.
- Keep one recovery layout and optionally restore the last named workspace at startup. Workspace data stays on this device.
- Fix a Windows placement issue that could leave a released window hidden during a switch.
- Add workspace management, recovery prompts and waiting states in Simplified Chinese, English, Japanese and German.

工作区支持保存、恢复、改名、覆盖和删除。切换时保留应用进程，并备份上一个布局。可选启动时恢复，缺失程序需手动启动。修复了部分窗口释放后仍隐藏的问题。

## [1.3.0](https://github.com/Hurvin/obsidian-window-docker/releases/tag/1.3.0) · 2026-12-29

### Two-way dragging and an app launcher for Windows

Drag a window into Obsidian to work beside your notes. When you need it back on the desktop, drag its title bar outside Obsidian. For a frameless app or a maximized workspace, use the strip above the app and drag outside its pane. Press **Esc** to cancel.

**[Download the installable ZIP](https://github.com/Hurvin/obsidian-window-docker/releases/download/1.3.0/window-docker-1.3.0.zip)** · [English guide](https://github.com/Hurvin/obsidian-window-docker/blob/1.3.0/README.md#english) · [中文指南](https://github.com/Hurvin/obsidian-window-docker/blob/1.3.0/README.md#简体中文)

#### Changes since 1.0.0

- **Two-way dragging.** The highlighted pane accepts the drop, including its header. Dragging out places the window near the pointer on the destination monitor. Closing a tab or using the undock button tries to restore the previous placement and window state.
- **Search and launch.** Find docked, running and installed desktop apps in one place. Switch to a tab, dock a specific window or start an app. Matching windows are grouped by app and state.
- **Ribbon shortcuts.** Pin an app before launching it, use its Windows icon when available, drag to reorder, or rename and repair a shortcut in settings. Repeated clicks during startup share one launch attempt.
- **Four interface languages.** English, Simplified Chinese, Japanese and German. The default follows Obsidian. Reload the plugin after changing the language.

#### Installation and upgrade

Extract the ZIP into your vault’s `.obsidian/plugins/` directory. The resulting folder should be `.obsidian/plugins/window-docker/`. For an upgrade, release docked windows and disable the plugin first. Replace only `main.js`, `manifest.json` and `styles.css`. **Keep `data.json`**, then reload Obsidian and enable Window Docker. The three individual assets are also available for BRAT and manual updates.

**Windows desktop only.** First launch compiles the embedded helper using the .NET Framework C# compiler. Discovery covers local EXEs from the Start menus and App Paths. Shortcuts requiring arguments are skipped. Store apps and tray-only tools may need manual capture. For an older pin, open the app once and click its icon, or choose an EXE in settings.

### 中文更新说明

**双向拖拽**。把窗口拖入高亮的空容器即可嵌入。拖动标题栏离开 Obsidian 可释放到桌面。无边框窗口或最大化工作区可用顶部手柄，拖出当前面板即可。按 **Esc** 取消。普通释放和关闭标签页仍会尝试恢复窗口原来的位置、尺寸和状态。

本次发布包含自 1.0.0 以来的全部更新。可以搜索已嵌入、运行中和已安装的应用，展开分组选择具体窗口，也可以在启动前固定应用。快捷方式支持原生图标、拖拽排序、改名和修复路径。界面支持简体中文、英语、日语和德语。

**升级时请保留 `data.json`**。先释放窗口并禁用插件，只替换 `main.js`、`manifest.json` 和 `styles.css`，再重新加载并启用。启动路径仅保存在本机。旧图标缺少路径时，打开应用后点击一次图标，或在设置中选择 EXE。

---

Thanks to [@lasseeidenh-blip](https://github.com/lasseeidenh-blip) for the detailed workflow suggestions in [issue #1](https://github.com/Hurvin/obsidian-window-docker/issues/1).

[Compare 1.0.0 with 1.3.0](https://github.com/Hurvin/obsidian-window-docker/compare/1.0.0...1.3.0) · [Report a problem](https://github.com/Hurvin/obsidian-window-docker/issues/new)

## [1.0.0](https://github.com/Hurvin/obsidian-window-docker/releases/tag/1.0.0) · 2026-10-23

Initial Windows release with tab and sidebar docking, drag-in, window picking, overlay and child modes, and ribbon shortcuts.
