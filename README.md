# Window Docker for Obsidian

Keep a Word document beside your notes, dock a terminal in the sidebar, or bring a browser back to the desktop with a drag. The application keeps running in Windows when you close its Obsidian tab.

**Windows desktop only** · [Latest release](https://github.com/Hurvin/obsidian-window-docker/releases/latest) · [Changelog](CHANGELOG.md) · [Report a problem](https://github.com/Hurvin/obsidian-window-docker/issues/new)

[English](#english) · [简体中文](#简体中文) · [日本語](#日本語) · [Deutsch](#deutsch)

## English

### What’s new since 1.3.0

- Search open notes, web pages and Windows apps in **vertical tabs**. Turn on **focus mode** to hide the top tab bar and reveal the sidebar from the left edge.
- Save named **workspaces** on this device. Restore your splits and sidebars, then reconnect running apps. Startup restore is optional.
- Drag the **⠿** grip out of the sidebar to release a window. Press **Esc** or drag back inside to cancel. This update keeps apps such as Calculator visible after cancellation or reopening the sidebar, and removes obsolete ribbon icons when you delete shortcuts.

Windows may keep keyboard focus in Obsidian after a drop. Click the released window once if you need to type in it.

### Install or upgrade

In **Settings → Community plugins**, search for [Window Docker](https://obsidian.md/plugins?id=window-docker) to install it. If already installed, release docked windows and check for updates there.

**Manual installation**

1. Download [window-docker-2.0.3.zip](https://github.com/Hurvin/obsidian-window-docker/releases/download/2.0.3/window-docker-2.0.3.zip).
2. For a new install, extract the included `window-docker` folder into your vault’s `.obsidian/plugins/` directory. For an upgrade, release docked windows, disable the plugin and replace only `main.js`, `manifest.json` and `styles.css`. Keep your existing `data.json`.
3. Reload Obsidian and enable **Window Docker** under **Settings → Community plugins**. The first launch compiles the native helper locally.

Already using BRAT? Add `Hurvin/obsidian-window-docker` as the beta plugin repository. The [release page](https://github.com/Hurvin/obsidian-window-docker/releases/latest) also provides the three individual plugin files.

### Vertical tabs and focus mode

The existing layout stays in place until you opt in. Run **Window Docker → Toggle vertical tabs** or turn on **Vertical tabs** in settings. A separate panel opens below the file explorer. Drag the short line directly above the vertical tabs panel to resize it. Search by title, file path or process, then press Enter to open the first match. Closing an app tab releases its window to the desktop. Pinned tabs have no close button.

- **Auto-hide left sidebar** reveals the sidebar at the left edge of the window. Move away to collapse it, or click the pin to keep it open.
- **Toggle focus mode** temporarily shows vertical tabs, hides the main horizontal tab labels and enables auto-hide. Run the command again to return. For one-click access, enable **Show focus mode in the ribbon**.
- To keep both tab lists, turn off **Hide main tab headers with vertical tabs**. Stacked tabs, pop-out windows, title bar controls and the new-tab button remain available. If another plugin controls tab visibility or sidebar collapse, enable that behavior in only one place.

### Save a workspace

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
| Drag back to the desktop | Drag the ⠿ strip outside its pane. From the right sidebar, dropping over a note is enough. With a standard title bar, drag outside the entire Obsidian window. |
| Cancel a drag | Press Esc, or move back inside the original boundary before releasing. |
| Restore the original placement | Use **Return window to desktop** or close the container tab. To release every window, run **Undock and restore all windows**. |

If the app is busy when you drop the grip, wait for it to respond and try again. Dragging out places a normal window near the pointer within the destination monitor’s work area. If Windows keeps keyboard focus in Obsidian, click the released window once. The release button and tab close instead try to restore the previous size, position and minimized or maximized state. You can turn drag-in and drag-out off independently.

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
- **Native helper** is embedded in `main.js`. On first use, the plugin writes `Win32Helper-2.0.3.cs` and compiles `Win32Helper-2.0.3.exe` with the Windows .NET Framework C# compiler. If startup fails, check that the compiler is available and the plugin folder is writable. [Review the helper source](Win32Helper.cs).

## 简体中文

### 从 1.3.0 升级到 2.0.3

- 用**垂直标签页**搜索并切换笔记、网页和 Windows 应用。开启**专注模式**后会隐藏顶部标签栏，鼠标移到左边缘即可展开侧栏。
- 在本机保存多个**工作区**，恢复分栏和侧栏布局，并重新连接正在运行的应用。可按需开启启动时恢复。
- 按住 **⠿** 手柄拖出侧栏即可释放窗口，按 **Esc** 或拖回面板可取消。修复取消拖动、恢复最小化窗口或重新展开侧栏后计算器被遮挡的问题，也修复了删除快捷方式后图标残留的问题。

拖出后，Windows 可能仍将键盘焦点留在 Obsidian。需要输入时，点击一次已释放的窗口即可。

### 安装与升级

在「设置 → 第三方插件」中搜索 [Window Docker](https://obsidian.md/plugins?id=window-docker) 并安装。已安装的用户请先释放停靠窗口，再在第三方插件页面检查更新。

**手动安装**

1. 下载 [window-docker-2.0.3.zip](https://github.com/Hurvin/obsidian-window-docker/releases/download/2.0.3/window-docker-2.0.3.zip)。
2. 首次安装时，将 ZIP 内的 `window-docker` 文件夹解压到笔记库的 `.obsidian/plugins/`。升级时先释放窗口并禁用插件，只替换 `main.js`、`manifest.json` 和 `styles.css`，**保留原有的 `data.json`**。
3. 重新加载 Obsidian，在「设置 → 第三方插件」启用 Window Docker。首次启用会在本机编译 Windows 辅助程序。使用 BRAT 时可填写仓库名 `Hurvin/obsidian-window-docker`。

### 垂直标签页与专注模式

升级后默认保留原布局。在命令面板运行「Window Docker 切换垂直标签页」，或在插件设置中打开「垂直标签页」。文件树下方会新增独立面板，将鼠标移到垂直标签上方的短横线，出现上下调整光标后即可拖动分栏。按标题、文件路径或进程名搜索，按回车跳到第一项。关闭外部窗口标签时，应用会回到桌面继续运行。已固定的标签不显示关闭按钮。

- 开启「自动收起左侧栏」后，将鼠标移到窗口左边缘即可展开，移开后收起。点击图钉可保持展开。
- 运行「切换专注模式」会临时启用垂直标签、隐藏主区域横向标签并自动收起左侧栏。再次运行即可恢复。也可在设置里开启「在功能区显示专注模式按钮」，一键切换。
- 想同时保留两种标签，可关闭「使用垂直标签时隐藏主区域横向标签」。堆叠标签、弹出窗口、窗口控制按钮和新建标签按钮不受影响。若其他插件也能隐藏标签或收起侧栏，建议只在一个插件中开启相应功能。

### 保存和恢复工作区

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
| 拖回桌面 | 按住应用上方的 ⠿ 手柄，拖出当前面板即可松手。从右侧栏拖到笔记正文就能释放。若使用应用的系统标题栏，需拖到整个 Obsidian 窗口外。 |
| 取消拖拽 | 按 Esc，或在松手前拖回原区域。 |
| 恢复原位置 | 点击释放按钮或关闭容器标签页。也可在命令面板执行「释放并还原所有已固定的外部窗口」。 |

松开手柄时如果应用暂时无响应，插件会保留挂载，等应用恢复后可重试。拖出时窗口会以普通状态显示在落点所在屏幕的可用区域内。如果键盘焦点仍在 Obsidian，单击已释放的应用即可输入。点击释放按钮或关闭容器标签页时，插件会尝试恢复原来的位置、大小及最大化或最小化状态，应用继续运行。拖入和拖出可分别关闭。

### 搜索与快捷方式

- 在空容器中输入应用名、进程名、窗口标题或快捷方式别名。只有一条匹配结果时可按回车。同一应用的多个窗口按状态分组，展开后可分别选择。
- 「已嵌入」切换到原标签页，「运行中」嵌入选定窗口，「已安装」启动本机程序并等待主窗口，最长约 20 秒。点击图钉可直接固定应用，无需启动。
- 点击左侧图标优先复用现有窗口，右键可选择打开位置。将一个图标拖到另一个图标上即可排序，也可使用设置中的手柄。程序卸载后仍可修改或移除快捷方式。
- 默认跟随 Obsidian 的语言。可手动选择简体中文、英语、日语或德语，重新加载插件生效。浏览器和自绘窗口建议使用贴合模式，传统窗口可尝试父子内嵌模式。
- 应用列表来自当前用户和公共开始菜单，以及 Windows 的 App Paths 注册项。缓存 5 分钟，点击刷新可重新扫描。带参数的快捷方式会跳过，商店应用、托盘程序或特殊启动器可能需要手动打开后捕获。
- 启动路径仅保存在本机。旧快捷方式缺少路径时，先打开应用再点击固定图标，或在设置中选择 EXE。首次启动失败时，请检查 .NET Framework 的 C# 编译器及插件目录的写入权限。

## 日本語

[Window Docker](https://obsidian.md/plugins?id=window-docker) はコミュニティプラグインからインストールできます。2.0.3 では、ドラッグをキャンセルした後に電卓が隠れる問題と、削除したショートカットのアイコンが残る問題を修正しました。

**縦型タブと集中モード** は初期状態ではオフです。「縦型タブの切り替え」でファイル一覧の下にパネルを追加し、境界線をドラッグして高さを調整できます。ノートやアプリを検索して Enter で開きます。「集中モードの切り替え」で上部のタブを隠し、左端にポインターを移動してサイドバーを表示できます。ピンで固定し、もう一度コマンドを実行すると元の配置に戻ります。

**ワークスペース** では、ノート、分割、サイドバー、外部ウィンドウをまとめてこの端末に保存できます。復元時に実行中のアプリを再接続します。起動時の復元は任意で、未起動のアプリは自動で起動しません。

[インストール用 ZIP](https://github.com/Hurvin/obsidian-window-docker/releases/latest) の `window-docker` フォルダーを保管庫の `.obsidian/plugins/` に展開し、Obsidian で有効にします。更新時は `data.json` を残してください。

デスクトップのウィンドウを空のペインにドラッグするとドッキングできます。解除するにはタイトルバーを Obsidian の外へ、または上部のハンドルをペインの外へドラッグします。Esc でキャンセルできます。設定で表示言語を選択し、プラグインを再読み込みしてください。

## Deutsch

[Window Docker](https://obsidian.md/plugins?id=window-docker) lässt sich über die Community-Plugins installieren. In 2.0.3 bleibt der Rechner nach dem Abbrechen eines Ziehvorgangs sichtbar. Beim Löschen einer Verknüpfung verschwindet auch ihr Symbol.

**Vertikale Tabs und Fokusmodus** sind standardmäßig aus. „Vertikale Tabs umschalten“ öffnet eine Liste unter dem Datei-Explorer. Die Höhe lässt sich an der Trennlinie ändern. Suche nach einer Notiz oder App und drücke die Eingabetaste. „Fokusmodus umschalten“ blendet horizontale Tabs und die linke Seitenleiste aus. Bewege den Mauszeiger an den linken Rand oder hefte die Seitenleiste an. Derselbe Befehl stellt die Ansicht wieder her.

**Arbeitsbereiche** speichern Notizen, Aufteilungen, Seitenleisten und externe Fenster auf diesem Gerät. Beim Laden werden laufende Apps wieder verbunden. Die Wiederherstellung beim Start ist optional und startet keine fehlenden Programme.

Den Ordner `window-docker` aus dem [Installationspaket](https://github.com/Hurvin/obsidian-window-docker/releases/latest) nach `.obsidian/plugins/` im Vault entpacken und das Plugin aktivieren. Beim Aktualisieren die vorhandene `data.json` behalten.

Ein Fenster zum Andocken auf einen leeren Bereich ziehen. Zum Abdocken die Titelleiste aus Obsidian oder den Griff oben aus dem Bereich ziehen. Esc bricht den Vorgang ab. Nach der Sprachauswahl in den Einstellungen das Plugin neu laden.

## Support and development

[Open an issue](https://github.com/Hurvin/obsidian-window-docker/issues/new) with the Windows, Obsidian and plugin versions, affected app, docking mode and steps to reproduce. For drag problems, include monitor scaling and whether you used the title bar or the grip. Remove private window titles and paths from screenshots.

[Regression checks](tests/README.md) · [MIT license](LICENSE)
