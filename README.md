# Window Docker for Obsidian (Windows)

> **Platform Notice:** This plugin is **Windows Desktop only** (`isDesktopOnly: true`). It relies on native Win32 & DWM APIs to dock external desktop windows into Obsidian workspaces.

**Window Docker** lets you dock any external Windows desktop application—such as **WeChat (微信)**, **Microsoft Edge**, **ChatGPT**, **FlClash**, **Antigravity**, **QQ**, terminals, or media players—directly into **Obsidian tabs and sidebars**.

|[English](#-features) | [中文说明](#-核心功能中文说明)|

---

## ✨ Features

### Two-way dragging in 1.3.0

- **Dock** by dragging a desktop window onto an empty Window Docker pane. Release over the highlighted pane or its header. The location at release determines which split receives the window.
- **Undock** by dragging a standard title bar outside Obsidian. For frameless apps, custom title bars or a maximized workspace, drag the strip above the window outside its pane. Return to the pane before releasing, or press Esc, to cancel.
- A drop restores a visible window at the pointer, bounded by the destination monitor’s work area. The undock button and normal tab close retain the original placement behavior. Dragging in and out have separate switches in settings.
- Expand a group to choose an individual window. Search expands matching groups. Drag one pinned icon onto another, or use the grips in settings to reorder shortcuts.
- The interface follows Obsidian. Choose English, Simplified Chinese, Japanese or German in settings and reload the plugin to override it. Other languages default to English.

### 日本語

デスクトップのウィンドウを空のペインにドラッグするとドッキングできます。解除するにはタイトルバーを Obsidian の外へ、または上部のハンドルをペインの外へドラッグします。Esc でキャンセルできます。設定で表示言語を選択し、プラグインを再読み込みしてください。

### Deutsch

Ein Fenster zum Andocken auf einen leeren Bereich ziehen. Zum Abdocken die Titelleiste aus Obsidian oder den Griff oben aus dem Bereich ziehen. Esc bricht den Vorgang ab. Nach der Sprachauswahl in den Einstellungen das Plugin neu laden.

### Window management

- **Native Tab & Sidebar Integration**:
  - Dock external desktop windows into main workspace tabs, split panes, or the left/right sidebars.
  - Automatically hides docked windows when switching to another tab or minimizing Obsidian, and seamlessly restores and resizes them when switching back.
- **Three Ways to Dock Windows**:
  - **Drag & Drop to Dock**: Drag any desktop window by its title bar into an empty Window Docker tab and release to snap it in.
  - **Crosshair Picker**: Click the crosshair button and click any visible window on your screen to capture it (`ESC` to cancel).
  - **Running Windows List & Preset Bar**: One-click dock or pin your favorite apps (**WeChat**, **FlClash**, **Edge**, **ChatGPT**, **Antigravity**) from the quick preset bar or searchable window list.
- **Pin Any App to Left Ribbon**:
  - Pin specific applications as dedicated icons in Obsidian's left ribbon. Click the ribbon icon to open or toggle the app in a tab or right sidebar.
- **Dual Docking Modes & DWM Popup Overlay Protection**:
  - **Overlay Mode (`GWLP_HWNDPARENT`, Recommended)**: Designed for hardware-accelerated / custom-drawn windows (WeChat, Electron, Chromium/Edge, Flutter/FlClash). Preserves IME candidate windows, context menus, and smooth rendering.
  - **DWM Thumbnail Popup Passthrough**: Automatically projects Obsidian menus, command palettes,modals, and tooltips above the docked external window using hardware-accelerated DWM thumbnails so Obsidian UI is never occluded.
  - **Child Mode (`SetParent`)**: Classic Win32 parent-child embedding for standard Win32 applications.
- **Safe Restoration**:
  - Closing the tab, clicking "Undock", or exiting Obsidian automatically restores all docked windows back to the Windows desktop with their original window styles and positions.

### Application search in 1.2.0

Open an empty Window Docker tab and search by app name, process, ribbon nickname or window title. Filter by **Docked** to switch tabs, **Running** to dock a specific desktop window, or **Installed** to launch in the current container. Press Enter for a single match. The pin button adds or removes a ribbon shortcut without launching the app.

The background scan reads local EXEs from user and shared Start menus and Windows App Paths. It skips links requiring arguments and does not crawl disks. Store-only apps, portable tools without registered entries and programs with custom launchers may require manual capture. Installed means no matching dockable window is currently listed. Refresh rescans the catalog, otherwise it is cached in memory for five minutes.

### Pinned apps

Click a ribbon shortcut to switch to an existing tab, dock a running window, or launch the saved executable. Window Docker waits up to 20 seconds for a stable window. Repeated clicks during startup share the same attempt.

Pin a running window to learn its executable and display its Windows icon. For older shortcuts, click once while the app is running or choose the EXE in settings. Paths stay on this device, separate from vault settings. You can rename or remove a shortcut even after uninstalling the app.

Only local EXE files are launched, without arguments. Browser tabs, Store apps and programs that start in the system tray may need to be opened manually. Closing a docked tab releases the window and restores its previous placement.

### How the Native Win32 Helper Works (Zero External Dependencies)

Upon first launch, the plugin extracts its embedded helper as `Win32Helper-1.3.0.cs` and compiles `Win32Helper-1.3.0.exe` locally using the standard Windows built-in .NET Framework C# compiler (`C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`). All C# source code is 100% open-source and included in [`Win32Helper.cs`](./Win32Helper.cs).

---

## ✨ 核心功能（中文说明）

将 Windows 电脑上的**任意外部桌面窗口**（如 **微信 WeChat**、**FlClash**、**Edge 浏览器**、**ChatGPT**、**Antigravity**、**QQ**、终端、播放器等）直接拖拽或固定到 **Obsidian 的标签页（Tab）与左右侧边栏**中，像原生 Obsidian 标签页一样支持分屏、标签页切换、侧边栏折叠与自动尺寸同步。

### 1.3.0 双向拖拽

- **拖入**。拖动桌面窗口到空容器或其标题区，看到高亮后松手。分屏时以松手位置为准。
- **拖出**。将系统标题栏拖到 Obsidian 外再松手。自绘标题栏、无边框应用和最大化工作区可用上方手柄，拖出当前面板即可。松手前拖回原区域或按 Esc 可取消。
- 拖出时窗口在落点所在显示器的可用区域内展开。点击释放按钮或关闭标签页仍恢复原位置和状态。拖入、拖出可分别在设置里关闭。
- 同一应用的多个窗口按状态分组，点击展开，搜索时自动展开。将固定图标拖到另一个图标上，或使用设置中各行的手柄排序。
- 默认跟随 Obsidian 的语言，支持简体中文、英语、日语和德语，其他语言回退至英语。也可在设置中手动选择，重新加载插件生效。

### 1.2.0 应用搜索

在空白容器中输入应用名、进程名、功能区别名或窗口标题。只有一条匹配结果时，可按回车执行操作。

| 筛选 | 操作 |
| --- | --- |
| 已嵌入 | 切换到对应标签页，必要时恢复最小化窗口 |
| 运行中 | 选中具体的桌面窗口，嵌入当前容器 |
| 已安装 | 启动程序并等待主窗口，或只点击图钉添加到功能区 |

“已安装”表示当前列表中没有匹配的可嵌入窗口。后台扫描当前用户和公共开始菜单，以及 Windows 的 App Paths 注册项。结果在内存中缓存 5 分钟，点击刷新可重新扫描。仅收录可直接启动的本机 EXE，跳过带参数的快捷方式。商店应用、未注册的便携程序和特殊启动器可能需要先手动打开再捕获。

### 窗口管理

1. **像原生标签页一样管理外部窗口**：
   - **支持分屏与多标签页并发固定**：切换到其他笔记标签页时，被固定的外部窗口会自动隐藏；切回该标签页时自动显示并对齐尺寸。
   - **支持固定到右侧边栏**：可将窗口容器移至右侧边栏，一边写笔记一边刷微信、查 ChatGPT 或看网页。
   - **DWM 硬件级防遮挡**：基于 Windows DWM Thumbnail 硬件合成技术，Obsidian 的右键菜单、`Ctrl + P` 命令面板、设置弹窗、悬浮提示（Tooltip）均会自动浮现在外部窗口上方，不会被外部窗口遮挡。

2. **专属常用软件适配与独立功能区图标（Ribbon）**：
   - 内置 **微信、FlClash、Edge、ChatGPT、Antigravity、QQ** 专属自适应矢量图标与快捷入口栏。
   - 支持将任意应用**单独固定到 Obsidian 左侧功能区（Ribbon）**：左键点击直接打开/定位到该应用窗口，右键可选择在「主标签页」或「右侧边栏」中打开。
   - **1.1.0 快捷启动**。点击固定图标会依次尝试切换到已嵌入的标签页、接入正在运行的窗口、启动本机程序。启动后等待约 20 秒，期间重复点击不会重复启动。
   - 固定正在运行的窗口时，插件会尝试记录程序路径并提取彩色图标。旧快捷方式可先打开应用再点击图标，或在插件设置中选择 EXE。路径仅保存在本机。应用卸载后仍可改名、重新选择路径或删除快捷方式。
   - 仅支持无参数启动本机 EXE。浏览器中的特定网页、商店应用和只在托盘运行的应用可能需要手动打开。关闭标签页时会尝试还原原来的位置、大小及最大化或最小化状态。
   - 智能区分 **Edge 普通浏览器窗口**与 **ChatGPT 网页/应用窗口**，可同时将两者作为独立图标固定到左侧功能区。

3. **三种捕获外部窗口的方式**：
   - **直接拖入吸附**：打开空白容器标签页后，用鼠标按住桌面窗口拖入该区域松开即可自动吸附固定。
   - **准星点击捕获**：点击 `准星点击捕获` 按钮，再单击桌面上的目标窗口即可捕获（按 `ESC` 取消）。
   - **快捷栏 / 列表点选**：在容器面板直接点击常用软件芯片或搜索运行中的窗口。

4. **安全防丢失机制**：
   - 点击右上角的释放按钮、关闭标签页或直接关闭 Obsidian 时，所有被固定的外部窗口都会自动还原回桌面原本的位置与尺寸。

---

## 📦 Installation / 安装方法

### From Obsidian Community Plugins (Recommended)
1. Open **Settings -> Community plugins** in Obsidian.
2. Click **Browse** and search for **Window Docker**.
3. Click **Install**, then **Enable**.

### Using BRAT
1. Install the **BRAT** plugin in Obsidian.
2. Add beta plugin repository: `Hurvin/obsidian-window-docker`.
3. Enable **Window Docker** in **Settings -> Community plugins**.

### Manual Installation / 手动安装
1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](../../releases).
2. Create a folder `.obsidian/plugins/window-docker/` in your Obsidian vault and place the downloaded files inside.
3. Reload Obsidian and enable **Window Docker** in **Settings -> Community plugins**.

---

## 📄 License

[MIT License](./LICENSE)
