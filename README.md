# Window Docker for Obsidian

Keep a Word document beside your notes, dock a terminal in the sidebar, or bring a browser back to the desktop with a drag. The application keeps running in Windows when you close its Obsidian tab.

**Windows desktop only** · [Latest release](https://github.com/Hurvin/obsidian-window-docker/releases/latest) · [Changelog](CHANGELOG.md) · [Report a problem](https://github.com/Hurvin/obsidian-window-docker/issues/new)

[English](#english) · [简体中文](#简体中文) · [日本語](#日本語) · [Deutsch](#deutsch)

## English

### Install or upgrade

1. Download [the plugin ZIP](https://github.com/Hurvin/obsidian-window-docker/releases/latest). Choose the `window-docker-*.zip` file under **Assets**.
2. For a new install, extract the included `window-docker` folder into your vault’s `.obsidian/plugins/` directory. For an upgrade, release docked windows, disable the plugin and replace only `main.js`, `manifest.json` and `styles.css`. Keep your existing `data.json`.
3. Reload Obsidian and enable **Window Docker** under **Settings → Community plugins**. The first launch compiles the native helper locally.

Already using BRAT? Add `Hurvin/obsidian-window-docker` as the beta plugin repository. The [release page](https://github.com/Hurvin/obsidian-window-docker/releases/latest) also provides the three individual plugin files.

### Save a workspace (1.4.0)

Arrange notes, splits and sidebars, then dock the apps you need. Open **Window Docker → Workspaces** in the command palette, click **Workspaces** in an empty pane, or open the plugin settings. Enter a name such as **Office** and choose **Save current layout**. Saving the same name asks before replacing the layout.

- **Restore** releases the current windows to the desktop, switches the Obsidian layout and reconnects running apps. It matches process and title first. If a match is ambiguous, select a window in the waiting pane.
- **Missing apps** stay in their assigned panes. Click **Reconnect** after opening the app, or use the launch button when its EXE is available. Launching starts the program without arguments. It does not reopen a particular file, folder or browser tab.
- **Previous layout** holds one recovery snapshot from before the last switch. Restoring it swaps the two layouts. Renaming or deleting a saved workspace does not close apps or delete notes.
- **Restore last workspace on startup** is off by default. When enabled, it restores the last named layout you saved or loaded after Obsidian is ready. It never starts missing apps automatically.
- Snapshots include note paths, window titles, pane sizes, docking options and local executable paths. They are kept in local storage for this vault on this device. Moving the vault or clearing local storage can make them unavailable. These snapshots are independent of the core Workspaces plugin.

### Dock and release a window

Open **Window Docker → Open a new window container tab** from the command palette. You can also open a container in the right sidebar.

| To | Do this |
| --- | --- |
| Dock a desktop window | Drag its title bar over an empty container or its header. Release when the pane highlights. In a split, the release point selects the pane. |
| Pick a window | Click **Pick window**, then click the target. Press Esc to cancel. |
| Drag back to the desktop | Drag a standard title bar outside Obsidian. For a frameless app or a maximized workspace, drag the strip above the app outside its pane. |
| Cancel a drag | Press Esc, or move back inside the original boundary before releasing. |
| Restore the original placement | Use **Return window to desktop** or close the container tab. To release every window, run **Undock and restore all windows**. |

Dragging out places a normal window near the pointer within the destination monitor’s work area. The release button and tab close instead try to restore the previous size, position and minimized or maximized state. You can turn drag-in and drag-out off independently.

### Find and pin apps

Search an empty container by app name, process, window title or shortcut name. Press Enter for a single match. Expand a group to choose a specific window, even when two documents share a title.

| Filter | Action |
| --- | --- |
| **Docked** | Switch to the existing tab and restore a minimized window. |
| **Running** | Dock the selected desktop window in this container. |
| **Installed** | Launch a local executable and wait up to 20 seconds for a stable window. You can also pin it without starting it. |

Click the pin beside a result to add or remove a ribbon shortcut. A pinned app reuses an existing tab or window before launching. Right-click its icon to choose the main workspace or right sidebar. Drag one icon onto another to reorder, or use the grips in settings. You can rename a shortcut, change its EXE or remove it even after uninstalling the app.

### Settings and compatibility

- **Language** follows Obsidian. Choose English, Simplified Chinese, Japanese or German in the plugin settings and reload the plugin to override it. Unsupported languages fall back to English.
- **Overlay** is the default for browsers and custom frames. **Child window** uses Win32 `SetParent` for traditional desktop windows. The window menu also offers frame visibility, opacity and realignment.
- **Discovery** reads user and shared Start menus and Windows App Paths. It skips shortcuts requiring arguments. Refresh to rescan, or wait for the five-minute cache to expire. An installed result means no matching dockable window was found.
- **Launch paths** stay on the device. For older shortcuts, open the app once and click its ribbon icon, or select an EXE in settings. Store apps, tray-only tools, individual browser tabs and custom launchers may require manual capture.
- **Native helper** is embedded in `main.js`. On first use, the plugin writes `Win32Helper-1.4.0.cs` and compiles `Win32Helper-1.4.0.exe` with the Windows .NET Framework C# compiler. If startup fails, check that the compiler is available and the plugin folder is writable. [Review the helper source](Win32Helper.cs).

## 简体中文

### 安装与升级

1. 下载 [Window Docker 安装包](https://github.com/Hurvin/obsidian-window-docker/releases/latest)，选择发布页附件中的插件 ZIP。
2. 首次安装时，将 ZIP 内的 `window-docker` 文件夹解压到笔记库的 `.obsidian/plugins/`。升级时先释放窗口并禁用插件，只替换 `main.js`、`manifest.json` 和 `styles.css`，**保留原有的 `data.json`**。
3. 重新加载 Obsidian，在「设置 → 第三方插件」启用 Window Docker。首次启用会在本机编译 Windows 辅助程序。使用 BRAT 时可填写仓库名 `Hurvin/obsidian-window-docker`。

### 保存和恢复工作区（1.4.0）

先排好笔记、分屏、侧栏和外部窗口，在命令面板中搜索「Window Docker 工作区」，也可点击空白容器右上角或插件设置中的「工作区」。输入「办公」等名称，点击「保存当前布局」。同名保存会先询问是否覆盖。

- **恢复**会先把当前应用释放到桌面，再切换布局，优先按进程和窗口标题重新连接。多个候选无法区分时，可在原面板中选择窗口。
- **待连接**的面板会保留位置。手动打开应用后可点击「重新连接」，有可用 EXE 路径时也可以点击启动。启动只打开程序，不会自动重开指定的文档、文件夹或网页。
- **切换前的布局**保留最近一次切换前的快照。恢复后可以再切回。改名和删除仅影响保存的布局，不关闭应用或删除笔记。
- **启动时恢复上次工作区**默认关闭。开启后，Obsidian 就绪时会恢复最近保存或加载的命名工作区，不自动启动缺失程序。
- 布局包含笔记路径、窗口标题、面板比例、挂载选项和本机程序路径。数据按笔记库保存在当前设备的本地存储中，与 Obsidian 核心工作区插件分开管理。移动笔记库或清理本地存储后可能无法访问。

### 双向拖拽

在命令面板中搜索「新建外部窗口容器标签页」，或在右侧边栏新建容器。

| 操作 | 方法 |
| --- | --- |
| 拖入 | 拖动桌面窗口的标题栏到空容器或标题区，看到高亮后松手。分屏时以松手位置为准。 |
| 准星捕获 | 点击「准星点击捕获」，再单击目标窗口。按 Esc 取消。 |
| 拖回桌面 | 把系统标题栏拖到 Obsidian 外再松手。无边框应用或最大化工作区可用窗口上方的手柄，只需拖出当前面板。 |
| 取消拖拽 | 按 Esc，或在松手前拖回原区域。 |
| 恢复原位置 | 点击释放按钮或关闭容器标签页。也可在命令面板执行「释放并还原所有已固定的外部窗口」。 |

拖出时窗口会以普通状态显示在落点所在屏幕的可用区域内。点击释放按钮或关闭容器标签页时，插件会尝试恢复原来的位置、大小及最大化或最小化状态，应用继续运行。拖入和拖出可分别关闭。

### 搜索与快捷方式

- 在空容器中输入应用名、进程名、窗口标题或快捷方式别名。只有一条匹配结果时可按回车。同一应用的多个窗口按状态分组，展开后可分别选择。
- 「已嵌入」切换到原标签页，「运行中」嵌入选定窗口，「已安装」启动本机程序并等待主窗口，最长约 20 秒。点击图钉可直接固定应用，无需启动。
- 点击左侧图标优先复用现有窗口，右键可选择打开位置。将一个图标拖到另一个图标上即可排序，也可使用设置中的手柄。程序卸载后仍可修改或移除快捷方式。
- 默认跟随 Obsidian 的语言。可手动选择简体中文、英语、日语或德语，重新加载插件生效。浏览器和自绘窗口建议使用贴合模式，传统窗口可尝试父子内嵌模式。
- 应用列表来自当前用户和公共开始菜单，以及 Windows 的 App Paths 注册项。缓存 5 分钟，点击刷新可重新扫描。带参数的快捷方式会跳过，商店应用、托盘程序或特殊启动器可能需要手动打开后捕获。
- 启动路径仅保存在本机。旧快捷方式缺少路径时，先打开应用再点击固定图标，或在设置中选择 EXE。首次启动失败时，请检查 .NET Framework 的 C# 编译器及插件目录的写入权限。

## 日本語

**ワークスペース（1.4.0）** では、ノート、分割、サイドバー、外部ウィンドウをまとめてこの端末に保存できます。復元時に実行中のアプリを再接続します。起動時の復元は任意で、未起動のアプリは自動で起動しません。

[インストール用 ZIP](https://github.com/Hurvin/obsidian-window-docker/releases/latest) の `window-docker` フォルダーを保管庫の `.obsidian/plugins/` に展開し、Obsidian で有効にします。更新時は `data.json` を残してください。

デスクトップのウィンドウを空のペインにドラッグするとドッキングできます。解除するにはタイトルバーを Obsidian の外へ、または上部のハンドルをペインの外へドラッグします。Esc でキャンセルできます。設定で表示言語を選択し、プラグインを再読み込みしてください。

## Deutsch

**Arbeitsbereiche (1.4.0)** speichern Notizen, Aufteilungen, Seitenleisten und externe Fenster auf diesem Gerät. Beim Laden werden laufende Apps wieder verbunden. Die Wiederherstellung beim Start ist optional und startet keine fehlenden Programme.

Den Ordner `window-docker` aus dem [Installationspaket](https://github.com/Hurvin/obsidian-window-docker/releases/latest) nach `.obsidian/plugins/` im Vault entpacken und das Plugin aktivieren. Beim Aktualisieren die vorhandene `data.json` behalten.

Ein Fenster zum Andocken auf einen leeren Bereich ziehen. Zum Abdocken die Titelleiste aus Obsidian oder den Griff oben aus dem Bereich ziehen. Esc bricht den Vorgang ab. Nach der Sprachauswahl in den Einstellungen das Plugin neu laden.

## Support and development

[Open an issue](https://github.com/Hurvin/obsidian-window-docker/issues/new) with the Windows, Obsidian and plugin versions, affected app, docking mode and steps to reproduce. For drag problems, include monitor scaling and whether you used the title bar or the grip. Remove private window titles and paths from screenshots.

[Regression checks](tests/README.md) · [MIT license](LICENSE)
