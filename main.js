/*
 * Obsidian Window Docker Plugin (main.js)
 * 极简主题适配版：无多余工具栏、无 Emoji、支持多窗口并发固定、支持将任意应用独立添加到左侧功能区、基于 DWM Thumbnail 硬件合成顶层浮层防遮挡
 */

const {
  Plugin,
  ItemView,
  Modal,
  Notice,
  Setting,
  Menu,
  setIcon,
  addIcon
} = require("obsidian");
const { spawn, execFileSync } = require("child_process");
const path = require("path");
const fs = require("fs");

const VIEW_TYPE_WINDOW_DOCKER = "window-docker-view";
const LOCAL_EXE = /^[a-z]:\\[^:*?"<>|]+\.exe$/i;

// Each row is Simplified Chinese, English, Japanese, German. Never translate identifiers.
const TEXT = {
  verticalTabs: ["垂直标签页", "Vertical tabs", "縦型タブ", "Vertikale Tabs"],
  tabsHelp: ["在左侧新建可调高度的分栏，集中切换笔记、网页和外部窗口。", "Open a resizable section in the left sidebar for notes, web pages and apps.", "左サイドバーに高さを調整できるノート、ウェブ、アプリの一覧を表示します。", "Notizen, Webseiten und Apps in einem verstellbaren Bereich links anzeigen."],
  toggleTabs: ["切换垂直标签页", "Toggle vertical tabs", "縦型タブの切り替え", "Vertikale Tabs umschalten"],
  toggleFocus: ["切换专注模式", "Toggle focus mode", "集中モードの切り替え", "Fokusmodus umschalten"],
  focusRibbon: ["在功能区显示专注模式按钮", "Show focus mode in the ribbon", "リボンに集中モードを表示", "Fokusmodus in der Symbolleiste anzeigen"],
  focusHelp: ["临时开启垂直标签、隐藏顶部标签并自动收起左侧栏。再次点击可还原。", "Temporarily enable vertical tabs, hide horizontal tabs and auto-hide the sidebar. Click again to restore.", "一時的に縦型タブに切り替え、上部タブと左サイドバーを隠します。再度押すと元に戻ります。", "Vorübergehend vertikale Tabs und automatisches Ausblenden aktivieren. Erneut klicken, um die Ansicht wiederherzustellen."],
  hideHorizontal: ["使用垂直标签时隐藏主区域横向标签", "Hide main tab headers with vertical tabs", "縦型タブ使用時にメイン領域の横タブを隠す", "Horizontale Tabs im Hauptbereich ausblenden"],
  autoHide: ["自动收起左侧栏", "Auto-hide left sidebar", "左サイドバーを自動的に隠す", "Linke Seitenleiste automatisch ausblenden"],
  hoverHelp: ["使用垂直标签时，将鼠标移到窗口左边缘展开侧栏，移出后自动收起。", "With vertical tabs, move to the left edge to reveal the sidebar. Move away to collapse it.", "縦型タブ使用時に左端にポインターを移動すると開き、離れると閉じます。", "Bei vertikalen Tabs öffnet der linke Fensterrand die Seitenleiste. Beim Verlassen schließt sie sich wieder."],
  keepOpen: ["固定左侧栏", "Keep sidebar open", "左サイドバーを固定", "Seitenleiste offen halten"],
  filterTabs: ["搜索标签页", "Search tabs", "タブを検索", "Tabs suchen"],
  mainTabs: ["笔记与页面", "Notes and pages", "ノートとページ", "Notizen und Seiten"],
  appTabs: ["外部窗口", "App windows", "外部ウィンドウ", "App-Fenster"],
  closeTab: ["关闭标签页「{0}」", "Close tab “{0}”", "「{0}」タブを閉じる", "Tab „{0}“ schließen"],
  tabError: ["无法打开垂直标签页，已保留原有标签栏。", "Could not open vertical tabs. The tab bar is still available.", "縦型タブを開けません。元のタブバーを引き続き使用できます。", "Vertikale Tabs konnten nicht geöffnet werden. Die Tab-Leiste bleibt verfügbar."],
  workspaces: ["工作区", "Workspaces", "ワークスペース", "Arbeitsbereiche"],
  workspaceHelp: ["保存当前笔记、分屏、侧栏和外部窗口布局。仅保存在本机。切换时应用继续运行。", "Save notes, splits, sidebars and app windows on this device. Switching layouts keeps apps running.", "ノート、分割、サイドバーとウィンドウの配置をこの端末に保存します。切り替えてもアプリは終了しません。", "Notizen, Aufteilung, Seitenleisten und Fenster lokal speichern. Apps laufen beim Wechsel weiter."],
  workspaceName: ["工作区名称", "Workspace name", "ワークスペース名", "Name des Arbeitsbereichs"],
  saveWorkspace: ["保存当前布局", "Save current layout", "現在の配置を保存", "Layout speichern"],
  loadWorkspace: ["恢复", "Restore", "復元", "Laden"],
  replaceQuestion: ["覆盖「{0}」的布局？", "Replace the layout for “{0}”?", "「{0}」の配置を上書きしますか？", "Layout von „{0}“ ersetzen?"],
  replaceAction: ["覆盖", "Replace", "上書き", "Ersetzen"],
  cancelAction: ["取消", "Cancel", "キャンセル", "Abbrechen"],
  renameAction: ["重命名", "Rename", "名前を変更", "Umbenennen"],
  deleteAction: ["删除", "Delete", "削除", "Löschen"],
  deleteQuestion: ["删除「{0}」？此操作不会关闭应用。", "Delete “{0}”? Apps will stay open.", "「{0}」を削除しますか？アプリは終了しません。", "„{0}“ löschen? Apps bleiben geöffnet."],
  noWorkspaces: ["还没有保存布局。可先打开笔记并嵌入应用，再保存工作区。", "Open your notes and dock apps, then save your first layout.", "ノートやアプリを開いて最初の配置を保存してください。", "Notizen öffnen, Apps andocken und das erste Layout speichern."],
  previousLayout: ["切换前的布局", "Previous layout", "切り替え前の配置", "Vorheriges Layout"],
  restoreStartup: ["启动时恢复上次工作区", "Restore last workspace on startup", "起動時に前回の配置を復元", "Letzten Arbeitsbereich beim Start laden"],
  startupHelp: ["最近保存或恢复的是「{0}」。仅连接正在运行的窗口，不会自动启动程序。", "Last saved or restored: {0}. Only running windows reconnect. Apps never launch automatically.", "最後に保存または復元した配置は「{0}」です。アプリは自動起動しません。", "Zuletzt gespeichert oder geladen: {0}. Nur laufende Apps werden verbunden."],
  workspaceSaved: ["已保存「{0}」", "Saved “{0}”", "「{0}」を保存しました", "„{0}“ gespeichert"],
  workspaceLoaded: ["已恢复「{0}」，待连接窗口 {1} 个", "Restored “{0}” · {1} windows awaiting connection", "「{0}」を復元しました · 未接続 {1} 件", "„{0}“ geladen · {1} Fenster ausstehend"],
  workspaceBusy: ["请等待当前操作完成后重试", "Finish the current operation and try again.", "処理が終わってから再試行してください。", "Bitte den aktuellen Vorgang abwarten."],
  badLayout: ["无法读取工作区，原数据已保留", "Cannot read the workspace. Existing data was kept.", "配置を読み取れません。データは保持されます。", "Layout nicht lesbar. Daten bleiben erhalten."],
  storageFull: ["本机存储空间不足或不可用，未保存工作区", "Local storage unavailable or full. Workspace was not saved.", "ローカルストレージを使用できません。保存できませんでした。", "Lokaler Speicher voll oder nicht verfügbar. Layout nicht gespeichert."],
  duplicateName: ["此工作区名称已存在", "Workspace name already in use", "この名前は既に使われています", "Name bereits vergeben"],
  rolledBack: ["恢复失败，已返回切换前的布局", "Restore failed. The previous layout was reloaded.", "復元に失敗したため元の配置に戻しました。", "Laden fehlgeschlagen. Vorheriges Layout wiederhergestellt."],
  waitingApp: ["待连接 · {0}", "Waiting for {0}", "接続待ち · {0}", "Warten auf {0}"],
  missingHint: ["选择下方窗口，或手动启动应用。不会自动打开原文档。", "Choose a window below or start the app. Documents are not reopened automatically.", "下からウィンドウを選ぶかアプリを起動してください。文書は自動で開きません。", "Fenster auswählen oder App starten. Dokumente öffnen sich nicht automatisch."],
  clearSlot: ["清空此面板", "Clear this pane", "このペインをクリア", "Bereich leeren"],
  retryApp: ["重新连接", "Reconnect", "再接続", "Erneut verbinden"],
  untitled: ["未命名窗口", "Untitled window", "無題のウィンドウ", "Unbenanntes Fenster"],
  wechat: ["微信", "WeChat", "WeChat", "WeChat"],
  docked: ["已嵌入", "Docked", "ドッキング中", "Angedockt"],
  running: ["运行中", "Running", "実行中", "Aktiv"],
  installed: ["已安装", "Installed", "インストール済み", "Installiert"],
  external: ["外部窗口", "External window", "外部ウィンドウ", "Externes Fenster"],
  compile: ["无法编译 Win32Helper.exe，请检查系统 .NET Framework。", "Could not compile Win32Helper.exe. Check .NET Framework.", "Win32Helper.exe をコンパイルできません。.NET Framework を確認してください。", "Win32Helper.exe konnte nicht kompiliert werden. Bitte .NET Framework prüfen."],
  missing: ["找不到 Win32Helper.exe 文件，请确认插件目录完整。", "Win32Helper.exe is missing. Check the plugin folder.", "Win32Helper.exe がありません。プラグインフォルダーを確認してください。", "Win32Helper.exe fehlt. Bitte Plugin-Ordner prüfen."],
  offline: ["Win32Helper 未运行", "Win32Helper is not running", "Win32Helper が実行されていません", "Win32Helper läuft nicht"],
  timeout: ["Win32Helper 命令超时: {0}", "Win32Helper timed out ({0})", "Win32Helper がタイムアウトしました（{0}）", "Zeitüberschreitung bei Win32Helper ({0})"],
  pin: ["添加到左侧功能区", "Pin to ribbon", "リボンに固定", "An Symbolleiste anheften"],
  dockFirst: ["请先在此标签页固定一个外部窗口", "Dock a window in this tab first.", "先にこのタブにウィンドウをドッキングしてください。", "Zuerst ein Fenster in diesem Tab andocken."],
  options: ["窗口挂载选项", "Docking options", "ドッキング設定", "Andockoptionen"],
  undock: ["释放还原窗口至桌面", "Return window to desktop", "デスクトップに戻す", "Auf den Desktop zurückholen"],
  pinned: ["已固定在左侧功能区（点击取消）", "Pinned to ribbon. Click to unpin.", "固定済み。クリックで解除します。", "Angeheftet. Zum Lösen klicken."],
  pinApp: ["将该应用添加到左侧功能区", "Pin this app to the ribbon", "アプリをリボンに固定", "App an die Symbolleiste anheften"],
  removeIcon: ["从左侧功能区移除「{0}」图标", "Remove the {0} icon", "{0} のアイコンを削除", "Symbol für {0} entfernen"],
  pinName: ["将「{0}」添加到左侧功能区", "Pin {0} to ribbon", "{0} をリボンに固定", "{0} anheften"],
  overlayMode: ["贴合模式 (推荐：兼容微信/自绘窗口)", "Overlay (recommended for custom windows)", "オーバーレイ（独自描画のウィンドウに推奨）", "Überlagerung (empfohlen für eigene Fensterrahmen)"],
  childMode: ["父子内嵌模式 (SetParent 传统窗口)", "Child window (Win32 SetParent)", "子ウィンドウ（Win32 SetParent）", "Unterfenster (Win32 SetParent)"],
  borderless: ["隐藏外部窗口自带边框", "Hide the window frame", "ウィンドウ枠を隠す", "Fensterrahmen ausblenden"],
  opacity: ["窗口透明度: {0}%", "Opacity {0}%", "不透明度 {0}%", "Deckkraft {0} %"],
  realign: ["重新对齐窗口尺寸", "Fit window to pane", "ペインに合わせる", "Fenster an Bereich anpassen"],
  moveRight: ["移至右侧边栏", "Move to right sidebar", "右サイドバーに移動", "In die rechte Seitenleiste verschieben"],
  pickWindow: ["准星点击捕获外部窗口", "Pick an external window", "外部ウィンドウを選択", "Externes Fenster auswählen"],
  releaseHint: ["松开以释放到桌面 · Esc 取消", "Release to undock · Esc to cancel", "離して解除 · Esc でキャンセル", "Loslassen zum Abdocken · Esc zum Abbrechen"],
  grip: ["拖出面板以释放窗口", "Drag outside this pane to undock", "ペインの外へドラッグして解除", "Zum Abdocken aus dem Bereich ziehen"],
  picking: ["当前指向: {0} ({1}) — 单击左键固定，按 ESC 取消", "{0} ({1}) · Click to dock or press Esc to cancel", "{0}（{1}）· クリックでドッキング、Esc でキャンセル", "{0} ({1}) · Zum Andocken klicken, Esc zum Abbrechen"],
  dropHint: ["松开鼠标即可固定「{0}」", "Release to dock {0}", "離して {0} をドッキング", "Loslassen, um {0} anzudocken"],
  dropHelp: ["可直接将桌面窗口拖入此区域松开，或从下方列表选择", "Drag a desktop window here or choose one below.", "ここにウィンドウをドラッグするか、下の一覧から選択してください。", "Fenster hierher ziehen oder unten auswählen."],
  minimized: ["{0} 已最小化收起", "{0} is minimized", "{0} は最小化されています", "{0} ist minimiert"],
  restoreHelp: ["点击此处或左侧功能区图标即可恢复显示", "Click here or use the ribbon icon to restore.", "ここかリボンのアイコンをクリックして復元します。", "Hier oder auf das Symbol in der Leiste klicken, um das Fenster wiederherzustellen."],
  restore: ["恢复窗口显示", "Restore window", "ウィンドウを復元", "Fenster wiederherstellen"],
  gripHint: ["拖出面板后松开，按 Esc 取消", "Release outside the pane. Press Esc to cancel.", "ペインの外で離してください。Esc でキャンセルします。", "Außerhalb loslassen. Esc zum Abbrechen."],
  dragError: ["拖出失败，请等应用响应后重试或使用释放按钮", "Could not undock. Wait for the app to respond, then retry or use the undock button.", "解除できません。アプリの応答を待ち、再試行するか解除ボタンを使ってください。", "Abdocken fehlgeschlagen. Auf die App warten und erneut versuchen oder die Schaltfläche zum Abdocken verwenden."],
  launcher: ["应用与窗口", "Apps and windows", "アプリとウィンドウ", "Apps und Fenster"],
  cancel: ["取消捕获 (ESC)", "Cancel (Esc)", "キャンセル（Esc）", "Abbrechen (Esc)"],
  pick: ["准星点击捕获", "Pick window", "ウィンドウを選択", "Fenster auswählen"],
  favorites: ["常用应用 · 点击图钉添加到左侧功能区", "Quick access · Use the pin to add to the ribbon", "クイックアクセス · ピンでリボンに追加", "Schnellzugriff · Mit der Stecknadel anheften"],
  search: ["搜索应用、进程或窗口标题…", "Search apps, processes or window titles…", "アプリ、プロセス、タイトルを検索…", "Apps, Prozesse oder Fenstertitel suchen…"],
  refresh: ["刷新窗口和已安装应用", "Refresh windows and installed apps", "ウィンドウとアプリを更新", "Fenster und Apps aktualisieren"],
  all: ["全部", "All", "すべて", "Alle"],
  switchName: ["切换到「{0}」", "Switch to {0}", "{0} に切り替え", "Zu {0} wechseln"],
  dockName: ["嵌入「{0}」", "Dock {0}", "{0} をドッキング", "{0} andocken"],
  launchName: ["启动「{0}」", "Launch {0}", "{0} を起動", "{0} starten"],
  notFound: ["未找到「{0}」，可先固定后选择 EXE", "{0} not found. Pin it and select an EXE.", "{0} が見つかりません。固定して EXE を選択してください。", "{0} nicht gefunden. Anheften und EXE auswählen."],
  unpinName: ["从左侧功能区移除「{0}」", "Unpin {0}", "{0} の固定を解除", "{0} lösen"],
  openFirst: ["未检测到正在运行的「{0}」窗口，请先打开该软件后重试", "Open {0} first, then try again.", "{0} を開いてから再試行してください。", "Zuerst {0} öffnen, dann erneut versuchen."],
  listError: ["窗口列表获取失败，请刷新", "Could not list windows. Refresh to retry.", "ウィンドウ一覧を取得できません。更新してください。", "Fensterliste nicht verfügbar. Bitte aktualisieren."],
  scanning: ["正在查找本机应用…", "Looking for local apps…", "アプリを検索中…", "Lokale Apps werden gesucht…"],
  scanError: ["应用列表更新失败，请刷新重试", "Could not update apps. Refresh to retry.", "アプリ一覧を更新できません。再試行してください。", "App-Liste konnte nicht geladen werden. Bitte aktualisieren."],
  empty: ["没有匹配项，试试其他关键词或筛选条件", "No matches. Try another search or filter.", "該当なし。検索語やフィルターを変更してください。", "Keine Treffer. Suche oder Filter ändern."],
  unpinPrefix: ["从功能区移除 ", "Unpin ", "固定を解除 ", "Lösen · "],
  pinPrefix: ["固定到功能区 ", "Pin ", "固定 ", "Anheften · "],
  switch: ["切换", "Switch", "切替", "Wechseln"],
  dock: ["嵌入", "Dock", "埋込", "Andocken"],
  launch: ["启动", "Launch", "起動", "Starten"],
  more: ["显示更多", "Show more", "さらに表示", "Mehr anzeigen"],
  readError: ["无法读取窗口列表", "Could not read the window list", "ウィンドウ一覧を読み取れません", "Fensterliste nicht lesbar"],
  releaseError: ["无法确认窗口已释放，请尝试执行“释放并还原所有已固定的外部窗口”", "Could not confirm release. Try the Undock all command.", "解除を確認できません。すべてのウィンドウを解除してください。", "Abdocken nicht bestätigt. Bitte „Alle Fenster abdocken“ versuchen."],
  released: ["已释放窗口: {0}", "Undocked {0}", "{0} を解除しました", "{0} abgedockt"],
  language: ["界面语言", "Interface language", "表示言語", "Sprache"],
  reload: ["重新加载插件后应用语言设置。", "Reload the plugin to apply the language change.", "言語変更はプラグインの再読み込み後に反映されます。", "Plugin neu laden, um die Sprache zu ändern."],
  auto: ["跟随 Obsidian", "Follow Obsidian", "Obsidian に合わせる", "Wie Obsidian"],
  showRibbon: ["在左侧功能区显示通用「新建窗口容器」图标", "Show the new container icon in the ribbon", "新規コンテナのアイコンをリボンに表示", "Symbol für neue Container anzeigen"],
  showHint: ["若你已将常用应用（如微信等）单独固定到了左侧功能区，可关闭此通用入口图标以保持功能区整洁。", "Hide this icon if you prefer using pinned apps.", "固定アプリのみ使う場合は非表示にできます。", "Ausblenden, wenn nur angeheftete Apps verwendet werden."],
  defaultMode: ["默认挂载模式", "Default docking mode", "既定のドッキング方式", "Standardmodus"],
  modeHint: ["贴合模式兼容微信、浏览器等自绘无边框窗口；父子内嵌模式使用 Win32 SetParent。", "Use overlay for browsers and custom frames. Child mode uses Win32 SetParent.", "ブラウザーにはオーバーレイを推奨します。子ウィンドウには Win32 SetParent を使用します。", "Überlagerung für Browser und eigene Rahmen. Unterfenster verwenden Win32 SetParent."],
  overlay: ["贴合模式 (推荐，兼容微信)", "Overlay (recommended)", "オーバーレイ（推奨）", "Überlagerung (empfohlen)"],
  child: ["父子内嵌模式 (SetParent)", "Child window (SetParent)", "子ウィンドウ（SetParent）", "Unterfenster (SetParent)"],
  dragIn: ["支持直接拖拽外部窗口进入空白标签页吸附", "Drag windows in to dock", "ドラッグでドッキング", "Fenster durch Ziehen andocken"],
  dragInHelp: ["打开空白容器标签页时，用鼠标拖动外部窗口进入该区域松开即可自动固定。", "Drop a desktop window onto an empty container.", "空のコンテナにウィンドウをドロップします。", "Ein Fenster auf einem leeren Container ablegen."],
  dragOut: ["拖出以释放窗口", "Drag windows out to undock", "ドラッグでドッキング解除", "Fenster durch Ziehen abdocken"],
  dragOutHelp: ["拖动标题栏到 Obsidian 外，或拖动上方手柄到面板外。按 Esc 取消。", "Drag the title bar outside Obsidian or the grip outside the pane. Esc cancels.", "タイトルバーを Obsidian の外へ、またはハンドルをペインの外へドラッグします。Esc でキャンセル。", "Titelleiste aus Obsidian oder Griff aus dem Bereich ziehen. Esc bricht ab."],
  quick: ["常用软件快捷入口 (左侧功能区)", "Quick access", "クイックアクセス", "Schnellzugriff"],
  showName: ["在左侧功能区 (Ribbon) 显示独立的「{0}」专属图标", "Show {0} in the ribbon", "リボンに {0} を表示", "{0} in der Symbolleiste anzeigen"],
  pins: ["已添加到左侧功能区 (Ribbon) 的独立应用", "Pinned apps", "固定したアプリ", "Angeheftete Apps"],
  noPins: ["暂未添加独立应用。你可以在上方直接开启常用软件，或在窗口列表中点击「+ 功能区」将任意应用单独放到左侧功能区。", "Pin an app above or use the pin in search results.", "上の一覧か検索結果のピンからアプリを追加できます。", "Oben oder über die Stecknadel in den Suchergebnissen eine App anheften."],
  noPath: ["未设置启动路径。可选择本机程序，或在应用运行时点击功能区图标。", "Choose an EXE or click the ribbon icon while the app is running.", "EXE を選択するか、実行中にリボンのアイコンをクリックしてください。", "EXE auswählen oder bei laufender App auf das Symbol klicken."],
  shortcut: ["快捷方式名称", "Shortcut name", "ショートカット名", "Name der Verknüpfung"],
  choose: ["选择 EXE", "Select EXE", "EXE を選択", "EXE wählen"],
  tab: ["主工作区标签页", "Main tab", "メインタブ", "Haupttab"],
  sidebar: ["右侧边栏", "Right sidebar", "右サイドバー", "Rechte Seitenleiste"],
  remove: ["从左侧功能区移除", "Unpin from ribbon", "リボンから削除", "Von der Symbolleiste lösen"],
  sort: ["拖动排序", "Drag to reorder", "ドラッグで並べ替え", "Zum Sortieren ziehen"],
  startError: ["Window Docker 启动失败: {0}", "Window Docker failed to start. {0}", "Window Docker を起動できません。{0}", "Window Docker konnte nicht starten. {0}"],
  newTab: ["新建外部窗口容器标签页", "Open a new window container tab", "新しいコンテナタブを開く", "Neuen Fenstercontainer als Tab öffnen"],
  newRight: ["在右侧边栏新建外部窗口容器", "Open a container in the right sidebar", "右サイドバーにコンテナを開く", "Container in der rechten Seitenleiste öffnen"],
  undockAll: ["释放并还原所有已固定的外部窗口", "Undock and restore all windows", "すべてのウィンドウを解除して復元", "Alle Fenster abdocken und wiederherstellen"],
  allDone: ["已释放并还原所有固定的外部窗口", "All docked windows restored", "すべてのウィンドウを復元しました", "Alle Fenster wiederhergestellt"],
  newContainer: ["新建外部窗口容器", "New window container", "新しいウィンドウコンテナ", "Neuer Fenstercontainer"],
  ribbonHint: ["{0} (左键打开/切换显示，右键选项)", "{0} · Click to open, right-click for options", "{0} · クリックで開く、右クリックで設定", "{0} · Klick zum Öffnen, Rechtsklick für Optionen"],
  openTab: ["在主标签页打开「{0}」", "Open {0} in a tab", "{0} をタブで開く", "{0} in einem Tab öffnen"],
  openRight: ["在右侧边栏打开「{0}」", "Open {0} in the right sidebar", "{0} を右サイドバーで開く", "{0} in der rechten Seitenleiste öffnen"],
  appsError: ["无法读取已安装应用", "Could not list installed apps", "アプリ一覧を取得できません", "App-Liste nicht verfügbar"],
  added: ["已将「{0}」添加到左侧功能区", "Pinned {0}", "{0} を固定しました", "{0} angeheftet"],
  removed: ["已从左侧功能区移除「{0}」", "Unpinned {0}", "{0} の固定を解除しました", "{0} gelöst"],
  localOnly: ["请选择本机磁盘上的 .exe 文件", "Select a local .exe file.", "ローカルの .exe ファイルを選択してください。", "Eine lokale EXE-Datei auswählen."],
  openError: ["无法打开「{0}」：{1}", "Could not open {0}. {1}", "{0} を開けません。{1}", "{0} konnte nicht geöffnet werden. {1}"],
  stale: ["启动程序已失效，请刷新应用列表", "The executable is missing. Refresh the app list.", "実行ファイルがありません。一覧を更新してください。", "Programm fehlt. Bitte die App-Liste aktualisieren."],
  pickExe: ["请为「{0}」选择本机启动程序，或先打开应用再点击图标", "Select an EXE for {0} or open it first and click its icon.", "{0} の EXE を選ぶか、先に起動してアイコンをクリックしてください。", "EXE für {0} auswählen oder die App öffnen und auf ihr Symbol klicken."],
  waiting: ["正在等待「{0}」的主窗口…", "Waiting for the main window of {0}…", "{0} のメインウィンドウを待っています…", "Warten auf das Hauptfenster von {0}…"],
  noWindow: ["未找到稳定的主窗口。请检查启动路径、登录提示或托盘，再点击图标。", "No stable window found. Check the path, sign-in prompt or system tray.", "ウィンドウが見つかりません。パス、ログイン画面、通知領域を確認してください。", "Kein stabiles Fenster gefunden. Pfad, Anmeldung oder Infobereich prüfen."]
};
let languageIndex = 0;

function useLanguage(setting) {
  const detected = setting && setting !== "auto" ? setting :
    require("obsidian").getLanguage?.() || document.documentElement.lang || localStorage.getItem("language") || "en";
  const lang = detected.toLowerCase().split(/[-_]/)[0];
  languageIndex = ({ zh: 0, en: 1, ja: 2, de: 3 })[lang] ?? 1;
}

function tr(key, ...args) {
  return TEXT[key][languageIndex].replace(/\{(\d+)\}/g, (_, n) => String(args[n] ?? ""));
}

const APP_PROFILES = [
  {
    key: "wechat",
    get label() { return tr("wechat"); },
    icon: "docker-wechat",
    priority: 100,
    preferOverlay: true,
    match(p, t) {
      return p.includes("wechat") || p.includes("weixin") || t.includes("\u5fae\u4fe1");
    }
  },
  {
    key: "flclash",
    label: "FlClash",
    icon: "docker-flclash",
    priority: 95,
    preferOverlay: true,
    match(p, t) {
      return p.includes("flclash") || t.includes("flclash") || (p.includes("clash") && !p.includes(" obsidian"));
    }
  },
  {
    key: "chatgpt",
    label: "ChatGPT",
    icon: "docker-chatgpt",
    priority: 90,
    preferOverlay: true,
    match(p, t) {
      return p.includes("chatgpt") || t.includes("chatgpt");
    }
  },
  {
    key: "antigravity",
    label: "Antigravity",
    icon: "docker-antigravity",
    priority: 85,
    preferOverlay: true,
    match(p, t) {
      return (
        p.includes("antigravity") ||
        p === "agy" ||
        t.includes("antigravity")
      );
    }
  },
  {
    key: "edge",
    label: "Edge",
    icon: "docker-edge",
    priority: 80,
    preferOverlay: true,
    match(p, t) {
      return (
        p.includes("msedge") ||
        p === "edge" ||
        t.includes("microsoft edge") ||
        t.includes("microsoft\u200b edge")
      );
    }
  },
  {
    key: "qq",
    label: "QQ",
    icon: "docker-qq",
    priority: 75,
    preferOverlay: true,
    match(p, t) {
      return p === "qq" || p === "tim" || t.includes("qq");
    }
  }
];

function matchAppProfile(processName = "", title = "") {
  const p = (processName || "").toLowerCase().trim();
  const t = (title || "").toLowerCase().trim();
  for (const prof of APP_PROFILES) {
    if (prof.match(p, t)) {
      return prof;
    }
  }
  return null;
}

function getAppKey(processName = "", title = "", explicitKey = "") {
  if (explicitKey) return explicitKey.toLowerCase();
  const prof = matchAppProfile(processName, title);
  if (prof) return prof.key;
  return (processName || title || "unknown").toLowerCase();
}

const SEARCH_STATES = { get docked() { return tr("docked"); }, get running() { return tr("running"); }, get installed() { return tr("installed"); } };

// Keep individual HWNDs selectable. Only suppress redundant launch entries.
function launcherRows(leaves, windows, apps, pins, query) {
  const entries = [];
  const handles = new Set();
  const openKeys = new Set();
  const names = new Map(pins.map((pin) => [pin.appKey, pin.label]));
  const aliases = new Map();
  for (const app of apps) {
    const key = getAppKey(app.processName);
    aliases.set(key, [aliases.get(key), app.label, app.processName].join(" "));
  }
  function addWindow(w, view) {
    if (!w.hwnd || handles.has(String(w.hwnd))) return;
    handles.add(String(w.hwnd));
    const appKey = getAppKey(w.processName, w.title);
    openKeys.add(appKey);
    entries.push({ ...w, appKey, view, state: view ? "docked" : "running" });
  }
  for (const { view } of leaves) {
    if (view?.dockedHwnd && !view.closed) {
      addWindow({ hwnd: view.dockedHwnd, title: view.dockedTitle, processName: view.dockedProcess }, view);
    }
  }
  for (const w of windows) addWindow(w);
  for (const app of apps) {
    const appKey = getAppKey(app.processName);
    if (!openKeys.has(appKey)) entries.push({ ...app, title: app.label, appKey, state: "installed" });
  }
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return entries;
  return entries.filter((entry) => {
    const profile = APP_PROFILES.find((p) => p.key === entry.appKey);
    const text = [entry.title, entry.processName, entry.appKey, profile?.label, profile?.key === "wechat" ? "微信 WeChat" : "", names.get(entry.appKey),
      aliases.get(entry.appKey), entry.path && path.basename(entry.path)].join(" ").toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}


function groupWindows(entries) {
  const groups = new Map();
  for (const entry of entries) {
    const key = entry.state + ":" + (entry.hwnd ? entry.appKey : entry.path);
    if (!groups.has(key)) groups.set(key, { key, entries: [] });
    groups.get(key).entries.push(entry);
  }
  return [...groups.values()];
}

function getFriendlyAppLabel(processName = "", title = "") {
  const prof = matchAppProfile(processName, title);
  if (prof) return prof.label;
  return title || processName || tr("external");
}

function getWindowPriority(processName = "", title = "") {
  const prof = matchAppProfile(processName, title);
  return prof ? prof.priority : 0;
}

function shouldPreferOverlayMode(processName = "", title = "") {
  const prof = matchAppProfile(processName, title);
  return prof ? !!prof.preferOverlay : false;
}

function registerCustomIcons() {
  addIcon(
    "docker-wechat",
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 4C5.36 4 2 6.91 2 10.5c0 1.98 1.03 3.75 2.65 4.94L4 18l2.74-1.37c.87.24 1.8.37 2.76.37.34 0 .68-.02 1.01-.06"/><path d="M15.5 9c3.59 0 6.5 2.46 6.5 5.5 0 1.66-.87 3.15-2.25 4.16L20.5 21l-2.32-1.16c-.82.23-1.72.36-2.68.36-3.59 0-6.5-2.46-6.5-5.5S11.91 9 15.5 9z"/><circle cx="7" cy="9.5" r="0.8" fill="currentColor"/><circle cx="11.5" cy="9.5" r="0.8" fill="currentColor"/><circle cx="13.5" cy="14" r="0.7" fill="currentColor"/><circle cx="17.5" cy="14" r="0.7" fill="currentColor"/></svg>`
  );

  addIcon(
    "docker-qq",
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c-3.8 0-6.5 2.9-6.5 6.8 0 1.2.3 2.3.7 3.2-.9.9-1.7 2.4-1.7 3.6 0 .8.6 1.2 1.3.9.5-.2 1-.6 1.4-1.1.9 1.6 2.7 2.6 4.8 2.6s3.9-1 4.8-2.6c.4.5.9.9 1.4 1.1.7.3 1.3-.1 1.3-.9 0-1.2-.8-2.7-1.7-3.6.4-.9.7-2 .7-3.2C18.5 5.9 15.8 3 12 3z"/><path d="M9 19.5c-1.2.3-2 1-2 1.7 0 .5.8.8 2.2.8h5.6c1.4 0 2.2-.3 2.2-.8 0-.7-.8-1.4-2-1.7"/></svg>`
  );

  addIcon(
    "docker-flclash",
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11V4l4.5 3.5h5L19 4v7c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10z"/><path d="M9.5 12l2-2.5 1 2 2-2.5"/><circle cx="9.2" cy="11.5" r="0.8" fill="currentColor"/><circle cx="14.8" cy="11.5" r="0.8" fill="currentColor"/></svg>`
  );

  addIcon(
    "docker-edge",
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.2 15.2A9 9 0 1 1 19 6.7c1.5 1.8 1.8 4.5-.2 6-1.6 1.2-4.2 1.1-5.8-.2-.9-.8-1.3-2-.9-3.2.4-1.3 1.8-2.1 3.3-1.8"/><path d="M8.5 14.5c-1.5-1.5-1.8-4-.5-5.8 1.4-2 4.3-2.7 6.8-1.8"/><path d="M12.2 12.7c-2.2.8-3.7 3-3.2 5.3.4 1.6 1.8 2.7 3.5 3"/></svg>`
  );

  addIcon(
    "docker-chatgpt",
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a4.5 4.5 0 0 0-4.2 3H7.5A4.5 4.5 0 0 0 3.6 12.8L3.8 13a4.5 4.5 0 0 0 4.2 6h.3a4.5 4.5 0 0 0 7.9.8l.1-.2a4.5 4.5 0 0 0 3.9-6.6l-.1-.2A4.5 4.5 0 0 0 16.2 6H16A4.5 4.5 0 0 0 12 3z"/><polygon points="12 8.2 15.3 10.1 15.3 13.9 12 15.8 8.7 13.9 8.7 10.1 12 8.2"/></svg>`
  );

  addIcon(
    "docker-antigravity",
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L4.5 19.5h3.2l1.6-3.8h5.4l1.6 3.8h3.2L12 3z"/><path d="M10.4 12.5L12 8.6l1.6 3.9h-3.2z"/><ellipse cx="12" cy="13.5" rx="9.5" ry="3.6" transform="rotate(-18 12 13.5)"/></svg>`
  );
}

function getAppIconName(processName = "", title = "", customIcon = "") {
  if (customIcon) return customIcon;
  const prof = matchAppProfile(processName, title);
  if (prof) return prof.icon;

  const p = (processName || "").toLowerCase();
  const t = (title || "").toLowerCase();

  if (p.includes("telegram") || p.includes("discord") || p.includes("slack")) {
    return "message-square";
  }
  if (p.includes("chrome") || p.includes("firefox") || p.includes("brave") || p.includes("arc")) {
    return "globe";
  }
  if (p.includes("terminal") || p.includes("powershell") || p.includes("cmd") || p.includes("wt") || p.includes("wezterm")) {
    return "terminal";
  }
  if (p.includes("code") || p.includes("cursor") || p.includes("devenv") || p.includes("idea")) {
    return "code";
  }
  if (p.includes("music") || p.includes("spotify") || p.includes("foobar") || p.includes("qqmusic") || p.includes("cloudmusic")) {
    return "music";
  }
  if (p.includes("potplayer") || p.includes("vlc") || p.includes("mpv")) {
    return "play-circle";
  }
  if (p.includes("explorer")) {
    return "folder";
  }
  return "app-window";
}

const DEFAULT_SETTINGS = {
  defaultMode: "overlay",
  defaultBorderless: false,
  defaultOpacity: 100,
  enableDragToDock: true,
  enableDragOut: true,
  language: "auto",
  verticalTabs: false,
  hideHorizontal: true,
  autoHide: false,
  focusRibbon: false,
  autoReconnectByProcess: true,
  showMainRibbonIcon: true,
  pinnedApps: []
};

class Win32Bridge {
  constructor(pluginDir) {
    this.pluginDir = pluginDir;
    this.proc = null;
    this.reqId = 0;
    this.pending = new Map();
    this.eventListeners = new Set();
    this.buffer = "";
    this.obsidianHwnd = "0";
  }

  async start() {
    const exePath = path.join(this.pluginDir, "Win32Helper-2.0.3.exe");
    const csPath = path.join(this.pluginDir, "Win32Helper-2.0.3.cs");

    if (!fs.existsSync(csPath) && typeof EMBEDDED_WIN32_HELPER_CS === "string" && EMBEDDED_WIN32_HELPER_CS.length > 0) {
      try {
        fs.mkdirSync(this.pluginDir, { recursive: true });
        fs.writeFileSync(csPath, EMBEDDED_WIN32_HELPER_CS, "utf8");
      } catch (e) {
        console.warn("[WindowDocker] Failed to write embedded Win32Helper.cs:", e);
      }
    }

    let needCompile = !fs.existsSync(exePath);
    if (!needCompile && fs.existsSync(csPath)) {
      try {
        const exeStat = fs.statSync(exePath);
        const csStat = fs.statSync(csPath);
        if (csStat.mtimeMs > exeStat.mtimeMs + 1000) {
          needCompile = true;
        }
      } catch (e) {}
    }

    if (needCompile) {
      const cscCandidates = [
        "C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe",
        "C:\\Windows\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe"
      ];
      const cscPath = cscCandidates.find((p) => fs.existsSync(p));
      if (cscPath && fs.existsSync(csPath)) {
        try {
          execFileSync(
            cscPath,
            [
              "/nologo",
              "/nowarn:1668",
              "/optimize+",
              "/target:exe",
              "/reference:System.Drawing.dll",
              `/out:${exePath}`,
              csPath
            ],
            { windowsHide: true }
          );
        } catch (err) {
          if (!fs.existsSync(exePath)) {
            console.error("[WindowDocker] Failed to compile Win32Helper.cs:", err);
            throw new Error(tr("compile"));
          }
        }
      } else if (!fs.existsSync(exePath)) {
        throw new Error(tr("missing"));
      }
    }

    this.proc = spawn(exePath, [], {
      cwd: this.pluginDir,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true
    });

    this.proc.stdout.setEncoding("utf8");
    this.proc.stdout.on("data", (chunk) => {
      this.buffer += chunk;
      let idx;
      while ((idx = this.buffer.indexOf("\n")) >= 0) {
        const line = this.buffer.slice(0, idx).trim();
        this.buffer = this.buffer.slice(idx + 1);
        if (line) {
          this.handleLine(line);
        }
      }
    });

    this.proc.stderr.setEncoding("utf8");
    this.proc.stderr.on("data", (errChunk) => {
      console.warn("[WindowDocker Helper]", errChunk);
    });

    this.proc.on("exit", () => {
      for (const [, p] of this.pending) {
        p.reject(new Error("Win32Helper exited"));
      }
      this.pending.clear();
    });

    await this.resolveObsidianHwnd();
  }

  handleLine(line) {
    try {
      const msg = JSON.parse(line);
      if (msg.event) {
        for (const cb of this.eventListeners) {
          try {
            cb(msg);
          } catch (e) {
            console.error(e);
          }
        }
      }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        resolve(msg);
      }
    } catch (e) {
      console.warn("[WindowDocker] Failed to parse line:", line);
    }
  }

  onEvent(cb) {
    this.eventListeners.add(cb);
    return () => this.eventListeners.delete(cb);
  }

  send(cmd, params = {}) {
    if (!this.proc || this.proc.killed) {
      return Promise.reject(new Error(tr("offline")));
    }
    const id = String(++this.reqId);
    const payload = JSON.stringify({ id, cmd, ...params }) + "\n";
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(tr("timeout", cmd)));
        }
      }, cmd === "pick_window" ? 120000 : cmd === "installed_apps" ? 30000 : 8000);

      this.pending.set(id, {
        resolve: (res) => {
          clearTimeout(timer);
          resolve(res);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        }
      });

      this.proc.stdin.write(payload, "utf8");
    });
  }

  async resolveObsidianHwnd() {
    try {
      const res = await this.send("find_obsidian", {
        pid: process.pid,
        ppid: process.ppid || 0,
        title: document.title || "Obsidian"
      });
      if (res && res.hwnd && res.hwnd !== "0") {
        this.obsidianHwnd = String(res.hwnd);
      }
    } catch (e) {
      console.warn("[WindowDocker] resolveObsidianHwnd error:", e);
    }
    return this.obsidianHwnd;
  }

  async stop() {
    if (!this.proc) return;
    try {
      await this.send("undock_all");
    } catch (e) {}
    try {
      this.proc.kill();
    } catch (e) {}
    this.proc = null;
  }
}

// Layout snapshots stay in the device-local store. Never put HWNDs or launch paths in view state.
function layoutSlots(layout) {
  const slots = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (node.type === "leaf" && node.state?.type === VIEW_TYPE_WINDOW_DOCKER) {
      const state = node.state.state;
      if (state && typeof state.dockedProcess === "string" && state.dockedProcess) {
        slots.push({ id: node.id, state });
      }
    }
    if (Array.isArray(node.children)) node.children.forEach(visit);
  }
  for (const key of ["main", "left", "right", "floating"]) visit(layout?.[key]);
  return slots;
}

function validLayout(layout) {
  return layout?.main?.type === "split" && Array.isArray(layout.main.children) &&
    layout.main.children.length > 0;
}

function cloneLayout(layout) {
  if (!validLayout(layout)) throw new Error(tr("badLayout"));
  return JSON.parse(JSON.stringify(layout));
}

// Reserve exact document titles before allowing unambiguous process-only matches.
function matchWorkspaceWindows(slots, windows) {
  const matches = new Map();
  const pool = new Map();
  for (const win of windows) {
    if (win.hwnd && String(win.hwnd) !== "0" && win.processName && !/splash/i.test(win.className || "")) {
      pool.set(String(win.hwnd), win);
    }
  }
  const candidates = (slot) => [...pool.values()].filter((win) =>
    win.processName.toLowerCase() === slot.processName.toLowerCase() &&
    getAppKey(win.processName, win.title) === getAppKey(slot.processName, slot.title));
  function assign(slot, win) {
    matches.set(slot, win);
    pool.delete(String(win.hwnd));
  }
  for (const slot of slots) {
    const exact = slot.title && candidates(slot).find((win) => win.title === slot.title);
    if (exact) assign(slot, exact);
  }
  for (const slot of slots) {
    if (matches.has(slot)) continue;
    const available = candidates(slot);
    if (available.length !== 1) continue;
    const competing = slots.some((other) => other !== slot && !matches.has(other) &&
      candidates(other).includes(available[0]));
    if (!competing) assign(slot, available[0]);
  }
  return matches;
}

class WorkspaceManager extends Modal {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
    this.busy = false;
  }

  onOpen() {
    this.titleEl.setText(tr("workspaces"));
    this.contentEl.addClass("window-docker-workspaces");
    this.draw();
  }

  onClose() {
    this.contentEl.empty();
    if (this.plugin.manager === this) this.plugin.manager = null;
  }

  async run(action) {
    if (this.busy) return;
    this.busy = true;
    this.contentEl.toggleClass("is-busy", true);
    try {
      await action();
    } catch (err) {
      new Notice(err.message);
    } finally {
      this.busy = false;
      this.contentEl.toggleClass("is-busy", false);
    }
  }

  draw() {
    const root = this.contentEl;
    const plugin = this.plugin;
    const book = plugin.workspaceBook;
    root.empty();
    root.createEl("p", { cls: "setting-item-description", text: tr("workspaceHelp") });
    const form = root.createEl("form", { cls: "window-docker-save-form" });
    const input = form.createEl("input", {
      type: "text", placeholder: tr("workspaceName"),
      attr: { maxlength: "80", "aria-label": tr("workspaceName") }
    });
    form.createEl("button", { text: tr("saveWorkspace"), cls: "mod-cta", attr: { type: "submit" } });
    const confirm = (question, label, action) => {
      const line = root.createDiv({ cls: "window-docker-confirm" });
      line.createSpan({ text: question });
      line.createEl("button", { text: label, cls: "mod-warning" })
        .addEventListener("click", () => this.run(action));
      line.createEl("button", { text: tr("cancelAction") }).addEventListener("click", () => line.remove());
      root.querySelectorAll(".window-docker-confirm").forEach((el) => { if (el !== line) el.remove(); });
      form.after(line);
    };
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = input.value.trim();
      if (!name) { input.focus(); return; }
      const save = async () => { await plugin.saveWorkspace(name); this.draw(); };
      if (book.items.some((item) => item.name === name)) {
        confirm(tr("replaceQuestion", name), tr("replaceAction"), save);
      } else this.run(save);
    });
    const restore = (item) => this.run(async () => {
      await plugin.restoreWorkspace(item);
      this.close();
    });
    if (!book.items.length) root.createEl("p", { text: tr("noWorkspaces"), cls: "setting-item-description" });
    for (const item of book.items) {
      const names = layoutSlots(item.layout).map(({ state }) => state.dockedProcess);
      const row = new Setting(root).setName(item.name)
        .setDesc([new Date(item.savedAt).toLocaleString(), ...new Set(names)].join(" · "));
      row.addButton((btn) => btn.setButtonText(tr("loadWorkspace")).onClick(() => restore(item)));
      row.addExtraButton((btn) => btn.setIcon("pencil").setTooltip(tr("renameAction")).onClick(() => {
        const field = row.nameEl.createEl("input", { type: "text", attr: { maxlength: "80" } });
        field.value = item.name;
        row.nameEl.replaceChildren(field);
        field.focus();
        field.select();
        field.addEventListener("keydown", (event) => {
          if (event.key === "Escape") { event.stopPropagation(); this.draw(); }
          if (event.key === "Enter" && !event.isComposing) this.run(async () => {
            plugin.editWorkspace(item, field.value);
            this.draw();
          });
        });
        field.addEventListener("change", () => {
          if (!field.isConnected || this.busy) return;
          this.run(async () => { plugin.editWorkspace(item, field.value); this.draw(); });
        });
      }));
      row.addExtraButton((btn) => btn.setIcon("trash").setTooltip(tr("deleteAction")).onClick(() =>
        confirm(tr("deleteQuestion", item.name), tr("deleteAction"), () => {
          plugin.editWorkspace(item, null);
          this.draw();
        })));
    }
    if (book.backup) {
      new Setting(root).setName(tr("previousLayout")).setDesc(new Date(book.backup.savedAt).toLocaleString())
        .addButton((btn) => btn.setButtonText(tr("loadWorkspace")).onClick(() => restore(book.backup)));
    }
    new Setting(root).setName(tr("restoreStartup")).setDesc(tr("startupHelp", book.last || "—"))
      .addToggle((toggle) => toggle.setValue(book.startup).setDisabled(!book.last).onChange((value) =>
        this.run(() => plugin.writeWorkspaces({ ...plugin.workspaceBook, startup: value }))));
  }
}


let viewInstanceCounter = 0;

class WindowDockerView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.viewId = `view_${++viewInstanceCounter}`;
    this.dockedHwnd = null;
    this.dockedTitle = "";
    this.dockedProcess = "";
    this.mode = plugin.settings.defaultMode;
    this.borderless = plugin.settings.defaultBorderless;
    this.opacity = plugin.settings.defaultOpacity;
    this.isPicking = false;
    this.isMinimizedByUser = false;
    this.resizeObserver = null;
    this.unsubscribeBridge = null;
    this.lastRectKey = "";
    this.lastDragKey = "";
  }

  getViewType() {
    return VIEW_TYPE_WINDOW_DOCKER;
  }

  getDisplayText() {
    if (this.dockedTitle) {
      return this.dockedTitle;
    }
    if (this.dockedProcess) {
      return this.dockedProcess;
    }
    return tr("external");
  }

  getIcon() {
    if (this.dockedProcess || this.dockedTitle) {
      return getAppIconName(this.dockedProcess, this.dockedTitle);
    }
    return "app-window";
  }

  async onOpen() {
    this.closed = false;
    const contentEl = this.contentEl;
    contentEl.empty();
    contentEl.addClass("window-docker-view");

    this.pinActionEl = this.addAction("pin", tr("pin"), async () => {
      if (!this.dockedProcess && !this.dockedTitle) {
        new Notice(tr("dockFirst"));
        return;
      }
      await this.plugin.togglePinAppToRibbon({
        hwnd: this.dockedHwnd,
        appKey: getAppKey(this.dockedProcess, this.dockedTitle),
        processName: this.dockedProcess,
        label: getFriendlyAppLabel(this.dockedProcess, this.dockedTitle),
        location: this.isInSidebar() ? "right" : "tab"
      });
      this.updateHeaderActionsState();
    });

    this.optionsActionEl = this.addAction("sliders-horizontal", tr("options"), (evt) => {
      const menu = new Menu();
      this.populateWindowOptionsMenu(menu);
      menu.showAtMouseEvent(evt);
    });

    this.undockActionEl = this.addAction("log-out", tr("undock"), () => {
      if (this.dockedHwnd) {
        this.undockCurrentWindow(true);
      }
    });

    this.viewportEl = contentEl.createDiv({ cls: "window-docker-viewport" });
    this.updateHeaderActionsState();
    await this.renderViewportContent();

    this.resizeObserver = new ResizeObserver(() => {
      this.syncWindowRect();
      this.syncDragZoneRect();
    });
    this.resizeObserver.observe(this.viewportEl);

    this.unsubscribeBridge = this.plugin.bridge.onEvent((evt) => {
      this.handleBridgeEvent(evt);
    });

    this.registerInterval(
      window.setInterval(() => {
        this.syncWindowRect();
        this.syncDragZoneRect();
      }, 150)
    );
  }

  isInSidebar() {
    const root = this.leaf.getRoot();
    return root === this.app.workspace.leftSplit || root === this.app.workspace.rightSplit;
  }

  updateHeaderActionsState() {
    const hasWindow = !!this.dockedHwnd;
    if (this.pinActionEl) {
      const isPinned =
        hasWindow && this.plugin.isAppPinned(this.dockedProcess, this.dockedTitle);
      this.pinActionEl.style.display = hasWindow ? "" : "none";
      this.pinActionEl.toggleClass("is-active", !!isPinned);
      this.pinActionEl.setAttr(
        "aria-label",
        isPinned ? tr("pinned") : tr("pinApp")
      );
    }
    if (this.undockActionEl) {
      this.undockActionEl.style.display = hasWindow ? "" : "none";
    }
  }

  onPaneMenu(menu, source) {
    super.onPaneMenu(menu, source);
    this.populateWindowOptionsMenu(menu);
  }

  populateWindowOptionsMenu(menu) {
    if (this.dockedHwnd) {
      const isPinned = this.plugin.isAppPinned(this.dockedProcess, this.dockedTitle);
      const friendlyName = getFriendlyAppLabel(this.dockedProcess, this.dockedTitle);
      menu.addItem((item) => {
        item
          .setTitle(
            isPinned
              ? tr("removeIcon", friendlyName)
              : tr("pinName", friendlyName)
          )
          .setIcon("pin")
          .onClick(async () => {
            await this.plugin.togglePinAppToRibbon({
              hwnd: this.dockedHwnd,
              appKey: getAppKey(this.dockedProcess, this.dockedTitle),
              processName: this.dockedProcess,
              label: friendlyName,
              location: this.isInSidebar() ? "right" : "tab"
            });
            this.updateHeaderActionsState();
          });
      });

      menu.addSeparator();

      menu.addItem((item) => {
        item
          .setTitle(tr("overlayMode"))
          .setChecked(this.mode === "overlay")
          .onClick(async () => {
            this.mode = "overlay";
            await this.applyStyleChanges();
          });
      });

      menu.addItem((item) => {
        item
          .setTitle(tr("childMode"))
          .setChecked(this.mode === "child")
          .onClick(async () => {
            this.mode = "child";
            await this.applyStyleChanges();
          });
      });

      menu.addItem((item) => {
        item
          .setTitle(tr("borderless"))
          .setChecked(this.borderless)
          .onClick(async () => {
            this.borderless = !this.borderless;
            await this.applyStyleChanges();
          });
      });

      menu.addSeparator();

      for (const lvl of [100, 90, 80, 65]) {
        menu.addItem((item) => {
          item
            .setTitle(tr("opacity", lvl))
            .setChecked(this.opacity === lvl)
            .onClick(async () => {
              this.opacity = lvl;
              await this.applyStyleChanges();
            });
        });
      }

      menu.addSeparator();

      menu.addItem((item) => {
        item
          .setTitle(tr("realign"))
          .setIcon("refresh-cw")
          .onClick(() => {
            this.lastRectKey = "";
            this.syncWindowRect(true);
          });
      });

      if (!this.isInSidebar()) {
        menu.addItem((item) => {
          item
            .setTitle(tr("moveRight"))
            .setIcon("panel-right")
            .onClick(() => {
              this.plugin.moveViewToRightSidebar(this);
            });
        });
      }

      menu.addItem((item) => {
        item
          .setTitle(tr("undock"))
          .setIcon("log-out")
          .onClick(() => {
            this.undockCurrentWindow(true);
          });
      });
    } else {
      menu.addItem((item) => {
        item
          .setTitle(tr("pickWindow"))
          .setIcon("crosshair")
          .onClick(() => {
            this.startCrosshairPick();
          });
      });
    }
  }

  async onClose() {
    this.cancelGrip?.();
    this.closed = true;
    this.refreshLauncher = null;
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.unsubscribeBridge) {
      this.unsubscribeBridge();
      this.unsubscribeBridge = null;
    }
    if (this.isPicking) {
      try {
        await this.plugin.bridge.send("cancel_pick");
      } catch (e) {}
      this.isPicking = false;
    }
    await this.disableDragZone();
    if (this.dockedHwnd) {
      await this.undockCurrentWindow(false);
    }
    this.plugin.scheduleOverlaySync();
  }

  getState() {
    return {
      dockedTitle: this.dockedTitle,
      dockedProcess: this.dockedProcess,
      mode: this.mode,
      borderless: this.borderless,
      opacity: this.opacity
    };
  }

  async setState(state, result) {
    if (state) {
      if (state.mode) this.mode = state.mode;
      if (typeof state.borderless === "boolean") this.borderless = state.borderless;
      if (typeof state.opacity === "number") this.opacity = state.opacity;
      if (!this.dockedHwnd && this.plugin.restoringWorkspace) {
        this.dockedProcess = state.dockedProcess || "";
        this.dockedTitle = state.dockedTitle || "";
        this.missingApp = null;
      } else if (state.dockedProcess && !this.dockedHwnd && this.plugin.settings.autoReconnectByProcess) {
        this.dockedProcess = state.dockedProcess;
        this.dockedTitle = state.dockedTitle || "";
        const epoch = this.plugin.layoutEpoch;
        setTimeout(() => {
          if (epoch === this.plugin.layoutEpoch && !this.plugin.restoringWorkspace && this.dockedProcess === state.dockedProcess)
            this.tryAutoReconnect(state.dockedProcess, state.dockedTitle);
        }, 350);
      }
    }
    this.updateHeaderActionsState();
    await super.setState(state, result);
  }

  async tryAutoReconnect(processName, titleHint) {
    if (this.closed || !processName || this.dockedHwnd || !this.plugin.bridge) return;
    const epoch = this.plugin.layoutEpoch;

    const targetAppKey = getAppKey(processName, titleHint);
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER);
    for (const leaf of leaves) {
      const v = leaf.view;
      if (
        v &&
        v !== this &&
        v.dockedHwnd &&
        getAppKey(v.dockedProcess, v.dockedTitle) === targetAppKey
      ) {
        this.dockedProcess = "";
        this.dockedTitle = "";
        this.leaf.updateHeader();
        return;
      }
    }

    try {
      const match = await this.plugin.findAvailableWindowByProcess(
        processName,
        titleHint,
        targetAppKey
      );
      if (match && epoch === this.plugin.layoutEpoch && !this.dockedHwnd && this.dockedProcess === processName) {
        await this.dockWindow(match.hwnd, match.title, match.processName);
      }
    } catch (e) {}
  }

  handleBridgeEvent(evt) {
    if (this.closed || this.plugin.unloading) return;
    if (evt.event === "drag_out_ready" && String(evt.hwnd) === String(this.dockedHwnd)) {
      if (this.gripEl) {
        this.gripEl.toggleClass("is-ready", evt.ready);
        this.gripEl.setText(evt.ready ? tr("releaseHint") : tr("grip"));
      }
      return;
    }
    if ((evt.event === "window_closed" || evt.event === "drag_released") && String(evt.hwnd) === String(this.dockedHwnd)) {
      this.dockedHwnd = null;
      if (evt.event === "drag_released") {
        this.dockedTitle = "";
        this.dockedProcess = "";
        this.app.workspace.requestSaveLayout();
      }
      this.isMinimizedByUser = false;
      this.lastRectKey = "";
      this.updateHeaderActionsState();
      this.renderViewportContent();
      this.leaf.updateHeader();
      this.plugin.scheduleOverlaySync();
    } else if (evt.event === "window_minimized" && String(evt.hwnd) === String(this.dockedHwnd)) {
      this.isMinimizedByUser = true;
      this.lastRectKey = "";
      this.renderViewportContent();
      this.plugin.scheduleOverlaySync();
    } else if (evt.event === "pick_hover" && this.isPicking) {
      if (this.subDescEl) {
        this.subDescEl.setText(
          tr("picking", evt.title || tr("untitled"), evt.processName)
        );
      }
    } else if (evt.event === "drag_hover" && !this.dockedHwnd) {
      const isMine = evt.viewId === this.viewId && evt.inside;
      if (this.containerCardEl) {
        this.containerCardEl.toggleClass("is-catching", !!isMine);
        this.viewportEl.toggleClass("is-drop-target", !!isMine);
      }
      if (this.subDescEl) {
        this.subDescEl.setText(
          isMine
            ? tr("dropHint", evt.title || tr("untitled"))
            : tr("dropHelp")
        );
      }
    } else if (evt.event === "drag_dropped" && evt.viewId === this.viewId && !this.dockedHwnd) {
      if (this.plugin.settings.enableDragToDock && !this.isPicking && this.isViewportVisible()) {
        this.dockWindow(evt.hwnd, evt.title, evt.processName);
      }
    }
  }

  startGripDrag(grip, event) {
    if (event.button !== 0 || !this.dockedHwnd || !this.plugin.settings.enableDragOut ||
        this.cancelGrip || this.releasingHwnd || this.plugin.restoringWorkspace || this.plugin.unloading) return;
    event.preventDefault();
    event.stopPropagation();
    const hwnd = this.dockedHwnd;
    const doc = grip.ownerDocument;
    const { pointerId, clientX, clientY } = event;
    try { grip.setPointerCapture(pointerId); }
    catch { new Notice(tr("dragError")); return; }

    // Use the original pointerdown and the actual pointerup. A delayed Win32
    // poll can miss a short drag or sample a point already outside the panel.
    const canRelease = e => {
      if (this.closed || this.plugin.unloading || this.plugin.restoringWorkspace ||
          !this.plugin.settings.enableDragOut || this.dockedHwnd !== hwnd ||
          this.gripEl !== grip || this.isMinimizedByUser || !this.isViewportVisible()) return false;
      const r = this.viewportEl.getBoundingClientRect();
      const moved = Math.max(Math.abs(e.clientX - clientX), Math.abs(e.clientY - clientY)) >= 5;
      return moved && (e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom);
    };
    const move = e => {
      if (e.pointerId !== pointerId) return;
      const ready = canRelease(e);
      if (ready !== grip.classList.contains("is-ready")) {
        grip.toggleClass("is-ready", ready);
        grip.setText(ready ? tr("releaseHint") : tr("grip"));
      }
    };
    const escape = e => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      cancel();
    };
    const cancel = e => {
      if (e && e.pointerId !== pointerId) return;
      this.cancelGrip = null;
      doc.defaultView.removeEventListener("keydown", escape, true);
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", finish);
      grip.removeEventListener("pointercancel", cancel);
      grip.removeEventListener("lostpointercapture", cancel);
      if (grip.hasPointerCapture(pointerId)) grip.releasePointerCapture(pointerId);
      grip.removeClass("is-ready");
      grip.setText(tr("grip"));
    };
    const finish = async e => {
      if (e.pointerId !== pointerId) return;
      const release = canRelease(e);
      cancel();
      if (!release) return;
      this.releasingHwnd = hwnd;
      const dpr = doc.defaultView.devicePixelRatio || 1;
      try {
        const result = await this.plugin.bridge.send("release_grip", {
          hwnd: String(hwnd), x: Math.round(e.clientX * dpr), y: Math.round(e.clientY * dpr),
          gripHeight: Math.round(grip.getBoundingClientRect().height * dpr)
        });
        if (!result?.ok && this.dockedHwnd === hwnd) new Notice(tr("dragError"));
      } catch {
        if (!this.closed && this.dockedHwnd === hwnd) new Notice(tr("dragError"));
      } finally {
        if (this.releasingHwnd === hwnd) this.releasingHwnd = null;
      }
    };
    this.cancelGrip = cancel;
    doc.defaultView.addEventListener("keydown", escape, true);
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", finish);
    grip.addEventListener("pointercancel", cancel);
    grip.addEventListener("lostpointercapture", cancel);
  }

  async renderViewportContent() {
    this.cancelGrip?.();
    this.plugin.desktop?.schedule();
    if (!this.viewportEl) return;
    this.refreshLauncher = null;
    this.viewportEl.removeClass("is-drop-target");
    this.viewportEl.empty();
    this.gripEl = null;

    if (this.dockedHwnd) {
      if (this.isMinimizedByUser) {
        this.viewportEl.removeClass("is-docked");
        const minCard = this.viewportEl.createDiv({ cls: "window-docker-minimized-card" });
        const iconWrap = minCard.createDiv({ cls: "window-docker-window-item-icon" });
        setIcon(iconWrap, getAppIconName(this.dockedProcess, this.dockedTitle));
        minCard.createDiv({
          cls: "window-docker-minimized-title",
          text: tr("minimized", this.dockedTitle || this.dockedProcess)
        });
        minCard.createDiv({
          cls: "window-docker-minimized-desc",
          text: tr("restoreHelp")
        });
        const restoreBtn = minCard.createEl("button", {
          cls: "window-docker-btn is-primary",
          text: tr("restore")
        });
        minCard.addEventListener("click", () => {
          this.restoreFromMinimized();
        });
        restoreBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.restoreFromMinimized();
        });
      } else {
        this.viewportEl.addClass("is-docked");
        if (this.plugin.settings.enableDragOut) {
          const grip = this.gripEl = this.viewportEl.createDiv({
            cls: "window-docker-grip", text: tr("grip"),
            attr: { title: tr("gripHint") }
          });
          grip.addEventListener("pointerdown", event => this.startGripDrag(grip, event));
        }
      }
      return;
    }

    this.viewportEl.removeClass("is-docked");

    const container = this.viewportEl.createDiv({ cls: "window-docker-container" });
    this.containerCardEl = container;

    const header = container.createDiv({ cls: "window-docker-header" });
    const headerText = header.createDiv();
    headerText.createEl("h4", {
      cls: "window-docker-header-title",
      text: tr("launcher")
    });
    this.subDescEl = headerText.createEl("p", {
      cls: "window-docker-header-desc",
      text: tr("dropHelp")
    });

    const manage = header.createEl("button", { cls: "window-docker-manage",
      attr: { "aria-label": tr("workspaces"), title: tr("workspaces") } });
    setIcon(manage.createSpan(), "panels-top-left");
    manage.createSpan({ text: tr("workspaces") });
    manage.addEventListener("click", () => this.plugin.openWorkspaces());
    if (this.missingApp) {
      const app = this.missingApp;
      const card = container.createDiv({ cls: "window-docker-missing" });
      card.createEl("strong", { text: tr("waitingApp", app.title || app.processName) });
      card.createDiv({ cls: "setting-item-description", text: tr("missingHint") });
      const actions = card.createDiv({ cls: "window-docker-actions-bar" });
      actions.createEl("button", { text: tr("retryApp") }).addEventListener("click", async () => {
        try {
          const wins = await this.plugin.workspaceWindows();
          const matched = matchWorkspaceWindows([app], wins).get(app);
          if (this.closed || this.missingApp !== app || this.dockedHwnd) return;
          if (matched) await this.dockWindow(matched.hwnd, matched.title, matched.processName);
          else { this.refreshLauncher?.(); new Notice(tr("missingHint")); }
        } catch { new Notice(tr("readError")); }
      });
      if (app.path && LOCAL_EXE.test(app.path)) {
        const launch = actions.createEl("button", { cls: "mod-cta", text: tr("launchName", app.processName),
          attr: { title: app.path } });
        launch.addEventListener("click", () => this.plugin.activateOrTogglePinnedApp({
          ...app, label: app.processName, workspaceSlot: true
        }, null, this));
      }
      actions.createEl("button", { text: tr("clearSlot") }).addEventListener("click", () => {
        this.missingApp = null;
        this.dockedProcess = "";
        this.dockedTitle = "";
        this.leaf.updateHeader();
        this.app.workspace.requestSaveLayout();
        this.renderViewportContent();
      });
    }

    const actionsBar = container.createDiv({ cls: "window-docker-actions-bar" });

    const pickBtn = actionsBar.createEl("button", {
      cls: "window-docker-btn is-primary"
    });
    const pickIcon = pickBtn.createSpan({ cls: "window-docker-btn-icon" });
    setIcon(pickIcon, "crosshair");
    pickBtn.createSpan({ text: this.isPicking ? tr("cancel") : tr("pick") });
    pickBtn.addEventListener("click", () => {
      if (this.isPicking) {
        this.cancelCrosshairPick();
      } else {
        this.startCrosshairPick();
      }
    });

    if (!this.isInSidebar()) {
      const sideBtn = actionsBar.createEl("button", {
        cls: "window-docker-btn"
      });
      const sideIcon = sideBtn.createSpan({ cls: "window-docker-btn-icon" });
      setIcon(sideIcon, "panel-right");
      sideBtn.createSpan({ text: tr("moveRight") });
      sideBtn.addEventListener("click", () => {
        this.plugin.moveViewToRightSidebar(this);
      });
    }

    const presetsSection = container.createDiv({ cls: "window-docker-presets-section" });
    presetsSection.createDiv({
      cls: "window-docker-presets-label",
      text: tr("favorites")
    });
    const presetsBar = presetsSection.createDiv({ cls: "window-docker-presets-bar" });

    const listSection = container.createDiv({ cls: "window-docker-list-section" });
    const listToolbar = listSection.createDiv({ cls: "window-docker-list-toolbar" });

    const searchInput = listToolbar.createEl("input", {
      cls: "window-docker-search-input",
      type: "text",
      placeholder: tr("search")
    });

    const refreshBtn = listToolbar.createEl("button", {
      cls: "window-docker-icon-btn",
      attr: { "aria-label": tr("refresh") }
    });
    setIcon(refreshBtn, "refresh-cw");

    const expanded = new Map();
    const filters = listSection.createDiv({ cls: "window-docker-filters" });
    const status = listSection.createDiv({ cls: "window-docker-scan-status", attr: { role: "status" } });
    const listContainer = listSection.createDiv({ cls: "window-docker-window-items" });
    let cachedWindows = [];
    let apps = [];
    let filter = "all";
    let limit = 40;
    let generation = 0;
    let scanning = true;
    let scanError = false;
    let windowError = false;
    const current = () => !this.closed && !this.plugin.unloading && !this.dockedHwnd && this.containerCardEl === container;
    const filterButtons = new Map();
    for (const [key, label] of Object.entries({ all: tr("all"), ...SEARCH_STATES })) {
      const button = filters.createEl("button", { cls: "window-docker-filter", text: label });
      filterButtons.set(key, button);
      button.addEventListener("click", () => {
        filter = key;
        limit = 40;
        listContainer.scrollTop = 0;
        renderFilteredWindows();
      });
    }
    const pinEntry = async (entry) => {
      await this.plugin.togglePinAppToRibbon({
        hwnd: entry.hwnd, appKey: entry.appKey, processName: entry.processName,
        label: entry.label || getFriendlyAppLabel(entry.processName, entry.title),
        executable: entry.path, location: this.isInSidebar() ? "right" : "tab"
      });
      if (current()) {
        renderPresetChips();
        renderFilteredWindows();
      }
    };
    const openEntry = async (entry) => {
      if (!current()) return;
      if (entry.view) {
        if (entry.view.closed || entry.view.dockedHwnd !== entry.hwnd) return loadWindowList();
        await this.app.workspace.revealLeaf(entry.view.leaf);
        if (entry.view.isMinimizedByUser) await entry.view.restoreFromMinimized();
        else await entry.view.syncWindowRect?.(true);
      } else if (entry.hwnd) {
        await this.dockWindow(entry.hwnd, entry.title, entry.processName);
      } else {
        await this.plugin.activateOrTogglePinnedApp(entry, null, this);
      }
    };

    const renderPresetChips = () => {
      presetsBar.empty();
      const featuredKeys = ["wechat", "flclash", "edge", "chatgpt", "antigravity"];
      for (const key of featuredKeys) {
        const prof = APP_PROFILES.find((p) => p.key === key);
        if (!prof) continue;

        const docked = this.plugin.findViewByApp({ appKey: key });
        const runningWin = cachedWindows.find((w) => getAppKey(w.processName, w.title) === key);
        const installed = apps.find((app) => getAppKey(app.processName) === key);
        const entry = docked ? { view: docked, hwnd: docked.dockedHwnd, processName: docked.dockedProcess }
          : runningWin || installed;
        const isPinned = this.plugin.isAppKeyPinned(prof.key);

        const chip = presetsBar.createDiv({
          cls: "window-docker-preset-chip" + (docked || runningWin ? " is-running" : "")
        });
        chip.setAttr(
          "aria-label",
          docked ? tr("switchName", prof.label) : runningWin ? tr("dockName", runningWin.title)
            : installed ? tr("launchName", prof.label) : tr("notFound", prof.label)
        );

        const chipIcon = chip.createSpan({ cls: "window-docker-preset-chip-icon" });
        setIcon(chipIcon, prof.icon);
        chip.createSpan({ text: prof.label });

        const pinSpan = chip.createSpan({
          cls: "window-docker-preset-pin" + (isPinned ? " is-pinned" : ""),
          attr: {
            "aria-label": isPinned
              ? tr("unpinName", prof.label)
              : tr("pinName", prof.label)
          }
        });
        setIcon(pinSpan, "pin");

        pinSpan.addEventListener("click", async (e) => {
          e.stopPropagation();
          await this.plugin.togglePinAppToRibbon({
            hwnd: entry?.hwnd,
            executable: entry?.path,
            appKey: prof.key,
            processName: entry?.processName || prof.key,
            label: prof.label,
            icon: prof.icon,
            location: this.isInSidebar() ? "right" : "tab"
          });
          renderPresetChips();
          renderFilteredWindows();
        });

        chip.addEventListener("click", () => {
          if (entry) {
            openEntry({ ...entry, appKey: key, label: prof.label });
          } else {
            new Notice(tr("openFirst", prof.label));
          }
        });
      }
    };

    const renderFilteredWindows = () => {
      if (!current()) return;
      const rows = launcherRows(this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER),
        cachedWindows, apps, this.plugin.settings.pinnedApps, searchInput.value);
      const visible = filter === "all" ? rows : rows.filter((row) => row.state === filter);
      for (const [key, button] of filterButtons) {
        const count = key === "all" ? rows.length : rows.filter((row) => row.state === key).length;
        button.setText((SEARCH_STATES[key] || tr("all")) + " " + count);
        button.setAttr("aria-pressed", String(key === filter));
      }
      status.setText([windowError && tr("listError"), scanning && tr("scanning"),
        scanError && tr("scanError")].filter(Boolean).join(" · "));
      const scroll = listContainer.scrollTop;
      listContainer.empty();
      if (!visible.length && !scanning) {
        listContainer.createDiv({ cls: "window-docker-empty-hint", text: tr("empty") });
      }
      const renderEntry = (entry, grouped) => {
        const row = listContainer.createDiv({ cls: "window-docker-window-item" + (grouped ? " is-grouped" : "") });
        const main = row.createDiv({ cls: "window-docker-window-item-main" });
        main.setAttr("title", entry.path || entry.title || entry.processName);
        setIcon(main.createDiv({ cls: "window-docker-window-item-icon" }),
          getAppIconName(entry.processName, entry.title));
        const info = main.createDiv({ cls: "window-docker-window-item-info" });
        info.createDiv({ cls: "window-docker-window-item-title", text: entry.title || entry.processName });
        info.createDiv({ cls: "window-docker-window-item-sub",
          text: SEARCH_STATES[entry.state] + " · " + (entry.path || entry.processName) });
        main.addEventListener("click", () => openEntry(entry));

        const actions = row.createDiv({ cls: "window-docker-window-item-actions" });
        const pinned = this.plugin.isAppKeyPinned(entry.appKey);
        const pin = actions.createEl("button", {
          cls: "window-docker-mini-btn" + (pinned ? " is-pinned" : ""),
          attr: { "aria-label": (pinned ? tr("unpinPrefix") : tr("pinPrefix")) + entry.title,
            "aria-pressed": String(pinned) }
        });
        setIcon(pin, "pin");
        pin.addEventListener("click", () => pinEntry(entry));
        const action = actions.createEl("button", { cls: "window-docker-mini-btn",
          text: { docked: tr("switch"), running: tr("dock"), installed: tr("launch") }[entry.state] });
        action.addEventListener("click", () => openEntry(entry));
      };
      const groups = groupWindows(visible);
      for (const group of groups.slice(0, limit)) {
        if (group.entries.length > 1) {
          const first = group.entries[0];
          const open = expanded.get(group.key) ?? !!searchInput.value.trim();
          const button = listContainer.createEl("button", {
            cls: "window-docker-group",
            attr: { "aria-expanded": String(open) }
          });
          setIcon(button.createSpan(), open ? "chevron-down" : "chevron-right");
          button.createSpan({ text: (matchAppProfile(first.processName, first.title)?.label ||
            first.processName || first.title) + " · " + SEARCH_STATES[first.state] + " (" + group.entries.length + ")" });
          button.addEventListener("click", () => {
            expanded.set(group.key, !open);
            renderFilteredWindows();
          });
          if (!open) continue;
        }
        for (const entry of group.entries) renderEntry(entry, group.entries.length > 1);
      }
      if (groups.length > limit) {
        const more = listContainer.createEl("button", { cls: "window-docker-mini-btn", text: tr("more") });
        more.addEventListener("click", () => { limit += 40; renderFilteredWindows(); });
      }
      listContainer.scrollTop = scroll;
    };

    const loadWindowList = async (refresh = false) => {
      const request = ++generation;
      const valid = () => current() && request === generation;
      scanning = true;
      scanError = false;
      // The scan and window enumeration are independent. Never delay drag-to-dock for the scan.
      this.plugin.installedApps(refresh).then((result) => {
        if (valid()) apps = result;
      }).catch(() => {
        if (valid()) scanError = true;
      }).finally(() => {
        if (!valid()) return;
        scanning = false;
        renderPresetChips();
        renderFilteredWindows();
      });
      renderFilteredWindows();
      try {
        await this.plugin.bridge.resolveObsidianHwnd();
        if (!valid()) return;
        const res = await this.plugin.bridge.send("list_windows", {
          obsidianHwnd: String(this.plugin.bridge.obsidianHwnd)
        });
        if (!valid()) return;
        if (!res?.ok || !Array.isArray(res.windows)) throw new Error(tr("readError"));
        cachedWindows = res.windows.sort((a, b) =>
          getWindowPriority(b.processName, b.title) - getWindowPriority(a.processName, a.title));
        windowError = false;
      } catch {
        if (!valid()) return;
        cachedWindows = [];
        windowError = true;
      }
      renderPresetChips();
      renderFilteredWindows();
    };

    searchInput.addEventListener("input", () => {
      expanded.clear();
      limit = 40;
      listContainer.scrollTop = 0;
      renderFilteredWindows();
    });
    this.refreshLauncher = () => {
      if (current()) loadWindowList();
    };
    searchInput.addEventListener("focus", this.refreshLauncher);
    searchInput.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.isComposing || !searchInput.value.trim()) return;
      const actions = listContainer.querySelectorAll(".window-docker-window-item-actions");
      if (actions.length === 1 && !listContainer.querySelector('.window-docker-group[aria-expanded="false"]')) {
        event.preventDefault();
        actions[0].lastElementChild.click();
      }
    });
    refreshBtn.addEventListener("click", () => loadWindowList(true));
    await loadWindowList();
    if (current()) this.syncDragZoneRect();
  }


  async restoreFromMinimized() {
    if (!this.dockedHwnd) return;
    this.isMinimizedByUser = false;
    this.lastRectKey = "";
    await this.renderViewportContent();
    try {
      await this.plugin.bridge.send("restore_window", {
        hwnd: String(this.dockedHwnd)
      });
    } catch (e) {}
    await this.syncWindowRect(true);
    this.plugin.scheduleOverlaySync();
  }

  async startCrosshairPick() {
    if (this.isPicking) return;
    this.isPicking = true;
    await this.disableDragZone();
    await this.renderViewportContent();

    try {
      await this.plugin.bridge.resolveObsidianHwnd();
      const res = await this.plugin.bridge.send("pick_window", {
        obsidianHwnd: String(this.plugin.bridge.obsidianHwnd)
      });
      this.isPicking = false;
      if (res && res.ok && res.hwnd) {
        await this.dockWindow(res.hwnd, res.title, res.processName);
      } else {
        await this.renderViewportContent();
      }
    } catch (e) {
      this.isPicking = false;
      await this.renderViewportContent();
    }
  }

  async cancelCrosshairPick() {
    if (!this.isPicking) return;
    try {
      await this.plugin.bridge.send("cancel_pick");
    } catch (e) {}
    this.isPicking = false;
    await this.renderViewportContent();
  }

  async dockWindow(hwnd, title = "", processName = "", restoring = false) {
    if (this.dockPending || (this.plugin.restoringWorkspace && !restoring)) return;
    this.dockPending = true;
    try {
      await this.attachWindow(hwnd, title, processName);
    } finally {
      this.dockPending = false;
    }
  }

  async attachWindow(hwnd, title, processName) {
    if (this.closed || !hwnd || String(hwnd) === "0") return;

    const existingView = this.plugin.findViewByHwnd(hwnd);
    if (existingView && existingView !== this) {
      this.app.workspace.revealLeaf(existingView.leaf);
      return;
    }

    if (this.dockedHwnd && String(this.dockedHwnd) !== String(hwnd)) {
      await this.undockCurrentWindow(false);
    }

    await this.disableDragZone();
    await this.plugin.bridge.resolveObsidianHwnd();

    if (this.closed || this.plugin.unloading) return;
    this.dockedHwnd = String(hwnd);
    this.dockedTitle = title || tr("external");
    this.dockedProcess = processName || "";
    this.isMinimizedByUser = false;

    if (
      shouldPreferOverlayMode(this.dockedProcess, this.dockedTitle) &&
      this.mode === "child"
    ) {
      this.mode = "overlay";
    }

    this.updateHeaderActionsState();
    await this.renderViewportContent();
    this.leaf.updateHeader();
    this.app.workspace.requestSaveLayout();

    const geom = this.computePhysicalViewportRect();

    try {
      const res = await this.plugin.bridge.send("dock", {
        hwnd: String(this.dockedHwnd),
        obsidianHwnd: String(this.plugin.bridge.obsidianHwnd),
        mode: this.mode,
        borderless: this.borderless,
        opacity: this.opacity,
        x: geom.x,
        y: geom.y,
        width: Math.max(200, geom.width),
        height: Math.max(150, geom.height)
      });

      if (res && res.ok) {
        this.missingApp = null;
        if (res.title) this.dockedTitle = res.title;
        if (res.processName) this.dockedProcess = res.processName;
        this.updateHeaderActionsState();
        this.leaf.updateHeader();
        this.lastRectKey = "";
        await this.syncWindowRect(true);
        this.plugin.scheduleOverlaySync();
      } else {
        this.dockedHwnd = null;
        this.updateHeaderActionsState();
        await this.renderViewportContent();
      }
    } catch (err) {
      console.error("[WindowDocker] dock error:", err);
      this.dockedHwnd = null;
      this.updateHeaderActionsState();
      await this.renderViewportContent();
    }
  }

  async applyStyleChanges() {
    if (!this.dockedHwnd) return;
    try {
      await this.plugin.bridge.send("set_style", {
        hwnd: String(this.dockedHwnd),
        mode: this.mode,
        borderless: this.borderless,
        opacity: this.opacity
      });
      this.lastRectKey = "";
      await this.syncWindowRect(true);
      this.app.workspace.requestSaveLayout();
    } catch (e) {}
  }

  async undockCurrentWindow(showNotice = true) {
    if (!this.dockedHwnd) return;
    const oldHwnd = this.dockedHwnd;
    const oldTitle = this.dockedTitle;
    this.dockedHwnd = null;
    this.dockedTitle = "";
    this.dockedProcess = "";
    this.isMinimizedByUser = false;
    this.lastRectKey = "";

    try {
      const result = await this.plugin.bridge.send("undock", { hwnd: String(oldHwnd) });
      if (!result.ok) throw new Error("undock failed");
    } catch (err) {
      if (!this.plugin.unloading) {
        new Notice(tr("releaseError"));
        console.warn("[WindowDocker] Undock failed", err);
      }
      showNotice = false;
    }
    if (this.closed) return;

    this.updateHeaderActionsState();
    await this.renderViewportContent();
    this.leaf.updateHeader();
    this.app.workspace.requestSaveLayout();
    this.plugin.scheduleOverlaySync();

    if (showNotice) {
      new Notice(tr("released", oldTitle));
    }
  }

  isViewportVisible() {
    if (!this.viewportEl || !this.viewportEl.isConnected) return false;
    const root = this.leaf?.getRoot?.();
    if (root?.collapsed && (root === this.app.workspace.leftSplit || root === this.app.workspace.rightSplit)) return false;
    if (this.containerEl && this.containerEl.style.display === "none") return false;
    const rect = this.viewportEl.getBoundingClientRect();
    if (rect.width < 30 || rect.height < 30) return false;
    return true;
  }

  computePhysicalViewportRect() {
    if (!this.viewportEl) {
      return { x: 0, y: 0, width: 0, height: 0, visible: false };
    }
    const rect = this.viewportEl.getBoundingClientRect();
    const dpr = this.viewportEl.ownerDocument?.defaultView?.devicePixelRatio || window.devicePixelRatio || 1;
    const visible = this.isViewportVisible() && !this.isMinimizedByUser;
    const inset = this.dockedHwnd && this.gripEl ? this.gripEl.getBoundingClientRect().height : 0;

    return {
      x: Math.round(rect.left * dpr),
      y: Math.round((rect.top + inset) * dpr),
      width: Math.max(0, Math.round(rect.width * dpr)),
      height: Math.max(0, Math.round((rect.height - inset) * dpr)),
      visible
    };
  }

  async syncWindowRect(force = false) {
    if (!this.dockedHwnd || !this.plugin.bridge || this.isMinimizedByUser) return;
    const geom = this.computePhysicalViewportRect();
    const key = `${geom.x},${geom.y},${geom.width},${geom.height},${geom.visible}`;
    if (!force && key === this.lastRectKey) return;
    this.lastRectKey = key;

    try {
      await this.plugin.bridge.send("update_rect", {
        hwnd: String(this.dockedHwnd),
        x: geom.x,
        y: geom.y,
        width: geom.width,
        height: geom.height,
        visible: geom.visible,
        restore: force
      });
    } catch (e) {}
  }

  async syncDragZoneRect() {
    if (this.closed || !this.plugin.bridge) return;
    if (this.plugin.restoringWorkspace || this.dockedHwnd || this.isPicking || !this.plugin.settings.enableDragToDock) {
      await this.disableDragZone();
      return;
    }
    const geom = this.computePhysicalViewportRect();
    if (!geom.visible) {
      await this.disableDragZone();
      return;
    }
    // Include the pane header without expanding sideways into adjacent splits.
    const header = this.containerEl?.querySelector?.(".view-header");
    if (header && header.getBoundingClientRect().height > 0) {
      const extra = Math.min(geom.y, Math.round(header.getBoundingClientRect().height * (window.devicePixelRatio || 1)));
      geom.y -= extra;
      geom.height += extra;
    }
    const key = `drag:${this.viewId}:${geom.x},${geom.y},${geom.width},${geom.height}`;
    if (this.lastDragKey === key) return;
    this.lastDragKey = key;

    try {
      await this.plugin.bridge.send("set_drag_zone", {
        viewId: this.viewId,
        enabled: true,
        obsidianHwnd: String(this.plugin.bridge.obsidianHwnd),
        x: geom.x,
        y: geom.y,
        width: geom.width,
        height: geom.height
      });
    } catch (e) {}
  }

  async disableDragZone() {
    if (!this.lastDragKey) return;
    this.lastDragKey = "";
    if (!this.plugin.bridge) return;
    try {
      await this.plugin.bridge.send("set_drag_zone", {
        viewId: this.viewId,
        enabled: false,
        obsidianHwnd: "0",
        x: 0,
        y: 0,
        width: 0,
        height: 0
      });
    } catch (e) {}
  }
}

const VIEW_TYPE_TABS = "window-docker-tabs";

// Keep leaf identity even for duplicate file names, titles and deferred views.
function openTabs(ws) {
  const tabs = [];
  ws.iterateAllLeaves((leaf) => {
    const root = leaf.getRoot();
    const deferred = leaf.isDeferred ? leaf.getViewState() : null;
    const type = deferred?.type || leaf.view?.getViewType?.();
    if (type === VIEW_TYPE_TABS || (root !== ws.rootSplit &&
      !(type === VIEW_TYPE_WINDOW_DOCKER && (root === ws.leftSplit || root === ws.rightSplit)))) return;
    const app = type === VIEW_TYPE_WINDOW_DOCKER;
    const file = leaf.view?.file?.path || deferred?.state?.file || "";
    const title = leaf.getDisplayText?.() || leaf.view?.getDisplayText?.() || file || type;
    tabs.push({ leaf, app, title, detail: file || leaf.view?.dockedProcess || "",
      icon: leaf.view?.getIcon?.() || (app ? "app-window" : "file"),
      minimized: app && leaf.view?.isMinimizedByUser, pinned: !!(deferred || leaf.getViewState?.())?.pinned });
  });
  return tabs;
}

class WindowTabsView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType() { return VIEW_TYPE_TABS; }
  getDisplayText() { return tr("verticalTabs"); }
  getIcon() { return "panel-left"; }

  async onOpen() {
    const el = this.contentEl;
    el.empty();
    el.addClass("wd-tabs");
    const tools = el.createDiv({ cls: "wd-tab-tools" });
    this.search = tools.createEl("input", { placeholder: tr("filterTabs"),
      attr: { type: "search", "aria-label": tr("filterTabs") } });
    this.search.oninput = () => this.render();
    this.search.onkeydown = (event) => {
      if (event.key === "Enter") this.list.querySelector(".wd-tab-link")?.click();
    };
    const button = (icon, label, action) => {
      const b = tools.createEl("button", { cls: "clickable-icon", attr: { "aria-label": tr(label) } });
      setIcon(b, icon);
      b.onclick = action;
      return b;
    };
    this.keep = button("pin", "keepOpen", () => this.plugin.desktop.togglePin());
    this.focusButton = button("maximize", "toggleFocus", () => this.plugin.desktop.toggleFocus());
    button("layout-dashboard", "workspaces", () => this.plugin.openWorkspaces());
    this.tabListeners = new Map();
    this.rows = null;
    this.list = el.createDiv({ cls: "wd-tab-list" });
    this.render();
  }

  async onClose() {
    this.list = null;
    this.rows = null;
    for (const [leaf, ref] of this.tabListeners || []) leaf.offref(ref);
    this.tabListeners?.clear();
    this.plugin.desktop?.schedule();
  }

  render() {
    if (!this.list) return;
    const desktop = this.plugin.desktop;
    const ws = this.plugin.app.workspace;
    this.keep.setAttribute("aria-pressed", String(!desktop.autoHide));
    this.focusButton.setAttribute("aria-pressed", String(desktop.focus));
    const query = this.search.value.trim().toLowerCase();
    const all = openTabs(ws);
    // Pin changes do not necessarily trigger a workspace layout event.
    const current = new Set(all.map(t => t.leaf));
    for (const [leaf, ref] of this.tabListeners) {
      if (current.has(leaf)) continue;
      leaf.offref(ref);
      this.tabListeners.delete(leaf);
    }
    for (const leaf of current) {
      if (leaf.on && !this.tabListeners.has(leaf)) {
        this.tabListeners.set(leaf, leaf.on("pinned-change", () => desktop.schedule()));
      }
    }
    const tabs = all.filter(t => (t.title + " " + t.detail).toLowerCase().includes(query));
    const active = ws.activeLeaf === this.leaf ? ws.getMostRecentLeaf?.(ws.rootSplit) : ws.activeLeaf;
    // A focus or resize event between pointerdown and click must not replace the button.
    if (this.rows?.length === tabs.length &&
        tabs.every((tab, i) => Object.keys(tab).every(key => tab[key] === this.rows[i][key]))) {
      for (const row of this.list.querySelectorAll(".wd-tab-row")) {
        const selected = row.targetLeaf === active;
        row.toggleClass("is-active", selected);
        row.querySelector(".wd-tab-link").setAttribute("aria-current", String(selected));
      }
      return;
    }
    this.rows = tabs;
    const scroll = this.list.scrollTop;
    const focused = this.list.ownerDocument.activeElement;
    const selected = focused?.closest(".wd-tab-row")?.targetLeaf;
    this.list.empty();
    if (!tabs.length) this.list.createDiv({ cls: "wd-tab-empty", text: tr("empty") });
    for (const app of [false, true]) {
      const group = tabs.filter(t => t.app === app);
      if (!group.length) continue;
      const header = this.list.createDiv({ cls: "wd-tab-group", text: tr(app ? "appTabs" : "mainTabs") });
      header.createSpan({ text: String(group.length) });
      for (const { leaf, title, icon, detail, minimized, pinned } of group) {
        const row = this.list.createDiv({ cls: "wd-tab-row" });
        row.targetLeaf = leaf;
        row.toggleClass("is-active", leaf === active);
        const label = minimized ? tr("minimized", title) : title;
        const link = row.createEl("button", { cls: "wd-tab-link",
          attr: { title: detail || label, "aria-label": tr("switchName", label), "aria-current": String(leaf === active) } });
        setIcon(link.createSpan(), minimized ? "minus" : icon);
        link.createSpan({ cls: "wd-tab-title", text: label });
        link.onclick = async () => {
          if (this.plugin.restoringWorkspace || this.plugin.unloading) return;
          try {
            await ws.revealLeaf(leaf);
            if (this.plugin.restoringWorkspace || this.plugin.unloading) return;
            if (!link.isConnected && !openTabs(ws).some(t => t.leaf === leaf)) return;
            ws.setActiveLeaf(leaf, { focus: true });
            if (app && leaf.view.isMinimizedByUser) await leaf.view.restoreFromMinimized();
            else if (app) await leaf.view.syncWindowRect?.(true);
          } catch (error) { new Notice(tr("openError", title, error.message)); }
        };
        if (pinned) setIcon(row.createSpan({ cls: "wd-tab-pin" }), "pin");
        else {
          const close = row.createEl("button", { cls: "clickable-icon wd-tab-close", attr: { "aria-label": tr("closeTab", title) } });
          setIcon(close, "x");
          close.onclick = () => {
            if (!this.plugin.restoringWorkspace && !this.plugin.unloading && !leaf.getViewState?.().pinned) leaf.detach();
          };
        }
        if (selected === leaf) {
          const restoreClose = focused.classList.contains("wd-tab-close") && !pinned;
          (restoreClose ? row.querySelector(".wd-tab-close") : link).focus({ preventScroll: true });
        }
      }
    }
    this.list.scrollTop = scroll;
  }
}

// Focus mode overrides preferences for this session only. Never rewrite a vault's
// split sizes or replace a file explorer leaf to install the navigation pane.
class DesktopLayout {
  constructor(plugin) {
    this.plugin = plugin;
    this.ws = plugin.app.workspace;
    this.focus = false;
    this.onPointer = event => this.pointer(event);
    this.onLeave = () => this.deferHide();
    this.onDown = () => this.cancelHide();
  }

  get enabled() { return this.focus || this.plugin.settings.verticalTabs; }
  get autoHide() { return this.focus ? !this.focusPinned : this.plugin.settings.autoHide; }
  get panes() { return this.ws.getLeavesOfType(VIEW_TYPE_TABS); }

  async toggleFocus() {
    if (this.busy || this.plugin.restoringWorkspace) return;
    if (!this.focus) {
      this.beforeFocus = this.ws.leftSplit?.collapsed;
      this.focusPinned = false;
    }
    this.focus = !this.focus;
    await this.apply();
    if (!this.focus && this.enabled) this.setCollapsed(this.beforeFocus);
  }

  async togglePin() {
    if (this.focus) this.focusPinned = !this.focusPinned;
    else {
      this.plugin.settings.autoHide = !this.plugin.settings.autoHide;
      await this.plugin.saveSettings();
    }
    this.update();
    if (!this.autoHide) this.setCollapsed(false);
  }

  async configure(key, value) {
    this.plugin.settings[key] = value;
    if (key === "verticalTabs") this.focus = false;
    await this.plugin.saveSettings();
    await this.apply();
  }

  async apply() {
    if (this.plugin.unloading || this.plugin.restoringWorkspace) return;
    if (this.busy) { this.retry = true; return; }
    this.busy = true;
    let created;
    try {
      if (!this.enabled) {
        this.dispose();
        return;
      }
      const left = this.ws.leftSplit;
      if (this.originalCollapsed === undefined) this.originalCollapsed = left?.collapsed;
      let leaf = this.panes[0];
      if (!leaf) {
        leaf = created = this.ws.getLeftLeaf(true);
        if (!leaf) throw new Error("Left sidebar unavailable");
        await leaf.setViewState({ type: VIEW_TYPE_TABS, active: false });
      }
      if (this.plugin.unloading || this.plugin.restoringWorkspace) return;
      if (leaf.isDeferred) await leaf.loadIfDeferred();
      if (this.plugin.unloading || this.plugin.restoringWorkspace) return;
      if (!leaf.view?.list) throw new Error("Tabs view unavailable");
      if (created || this.focus) await this.ws.revealLeaf(leaf);
      if (this.plugin.unloading || this.plugin.restoringWorkspace) return;
      this.update();
    } catch (error) {
      this.reset();
      if (created && [VIEW_TYPE_TABS, "empty"].includes(created.view?.getViewType?.())) created.detach();
      console.warn("[WindowDocker] Vertical tabs", error);
      new Notice(tr("tabError"));
    } finally {
      this.busy = false;
      if (this.retry) { this.retry = false; await this.apply(); }
    }
  }

  schedule() {
    if (this.frame || this.plugin.unloading || this.plugin.restoringWorkspace || this.busy) return;
    if (!this.enabled && !this.root) return;
    this.frame = window.requestAnimationFrame(() => {
      this.frame = null;
      if (!this.busy && !this.plugin.restoringWorkspace && !this.plugin.unloading) this.update();
    });
  }

  update() {
    const panes = this.panes;
    const left = this.ws.leftSplit;
    const panel = panes.find(leaf => leaf.getRoot() === left && leaf.view?.list?.isConnected);
    if (!panes.length) {
      const closed = this.root && this.plugin.settings.verticalTabs;
      this.reset();
      if (closed) {
        this.plugin.settings.verticalTabs = false;
        Promise.resolve(this.plugin.saveSettings()).catch(error => new Notice(error.message));
      }
      return;
    }
    const root = this.ws.rootSplit?.containerEl;
    if (this.root !== root) this.root?.classList.remove("wd-hide-tabs");
    this.root = root;
    const active = this.enabled && !!panel;
    const visible = active && (left.collapsed ? this.autoHide : panel.view.list.getClientRects().length > 0);
    root?.classList.toggle("wd-hide-tabs", visible && (this.focus || this.plugin.settings.hideHorizontal));
    this.watch(active && this.autoHide && !!left.containerEl);
    this.plugin.focusRibbonEl?.setAttribute("aria-pressed", String(this.focus));
    for (const leaf of panes) leaf.view?.render?.();
  }

  watch(enabled) {
    const doc = enabled ? this.ws.leftSplit.containerEl.ownerDocument : null;
    if (doc === this.doc) return;
    this.cancelHide();
    this.doc?.removeEventListener("pointermove", this.onPointer, true);
    this.doc?.removeEventListener("pointerdown", this.onDown, true);
    this.doc?.removeEventListener("pointerleave", this.onLeave);
    this.doc = doc;
    if (!doc) return;
    doc.addEventListener("pointermove", this.onPointer, true);
    doc.addEventListener("pointerdown", this.onDown, true);
    doc.addEventListener("pointerleave", this.onLeave);
    this.deferHide();
  }

  setCollapsed(value) {
    const left = this.ws.leftSplit;
    if (typeof value !== "boolean" || !left || left.collapsed === value) return;
    if (value) left.collapse?.();
    else left.expand?.();
  }

  pointer(event) {
    const left = this.ws.leftSplit;
    if (event.buttons || this.plugin.restoringWorkspace || !left?.containerEl) return this.cancelHide();
    if (left.collapsed) {
      if (event.clientX <= 10 && !this.doc.querySelector(".modal-container, .menu")) this.setCollapsed(false);
      return;
    }
    const edge = left.containerEl.getBoundingClientRect().right;
    if (event.clientX <= edge + 5) this.cancelHide();
    else this.deferHide();
  }

  cancelHide() {
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = null;
  }

  deferHide() {
    if (!this.doc || this.timer || this.ws.leftSplit.collapsed) return;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.doc || this.plugin.restoringWorkspace || this.plugin.unloading ||
          this.doc.querySelector(".modal-container, .menu")) return;
      const el = this.ws.leftSplit.containerEl;
      if (el.contains(this.doc.activeElement) && this.doc.activeElement.matches("input, textarea, [contenteditable=true]")) return;
      this.setCollapsed(true);
    }, 420);
  }

  dispose() {
    this.reset();
    // Obsidian otherwise retains a missing-plugin placeholder in the sidebar.
    for (const leaf of this.panes) leaf.detach();
  }

  reset() {
    if (this.frame) window.cancelAnimationFrame(this.frame);
    this.frame = null;
    this.watch(false);
    this.root?.classList.remove("wd-hide-tabs");
    this.root = null;
    this.focus = false;
    this.plugin.focusRibbonEl?.setAttribute("aria-pressed", "false");
    this.setCollapsed(this.originalCollapsed);
    this.originalCollapsed = undefined;
  }
}

class WindowDockerSettingTab extends require("obsidian").PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName(tr("workspaces"))
      .setDesc(tr("workspaceHelp"))
      .addButton((button) => button.setButtonText(tr("workspaces")).onClick(() => this.plugin.openWorkspaces()));

    for (const [key, help] of [["verticalTabs", "tabsHelp"], ["hideHorizontal"],
      ["autoHide", "hoverHelp"], ["focusRibbon", "focusHelp"]]) {
      const setting = new Setting(containerEl).setName(tr(key));
      if (help) setting.setDesc(tr(help));
      setting.addToggle(toggle => toggle.setValue(this.plugin.settings[key]).onChange(async value => {
        if (key === "focusRibbon") {
          this.plugin.settings[key] = value;
          await this.plugin.saveSettings();
          this.plugin.refreshFocusRibbon();
        } else await this.plugin.desktop.configure(key, value);
      }));
    }

    new Setting(containerEl)
      .setName(tr("language"))
      .setDesc(tr("reload"))
      .addDropdown((dd) => dd.addOption("auto", tr("auto")).addOption("zh", "简体中文")
        .addOption("en", "English").addOption("ja", "日本語").addOption("de", "Deutsch")
        .setValue(this.plugin.settings.language).onChange(async (language) => {
          this.plugin.settings.language = language;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(tr("showRibbon"))
      .setDesc(tr("showHint"))
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showMainRibbonIcon).onChange(async (val) => {
          this.plugin.settings.showMainRibbonIcon = val;
          await this.plugin.saveSettings();
          this.plugin.refreshRibbonIcons();
        })
      );

    new Setting(containerEl)
      .setName(tr("defaultMode"))
      .setDesc(tr("modeHint"))
      .addDropdown((dd) =>
        dd
          .addOption("overlay", tr("overlay"))
          .addOption("child", tr("child"))
          .setValue(this.plugin.settings.defaultMode)
          .onChange(async (val) => {
            this.plugin.settings.defaultMode = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(tr("dragIn"))
      .setDesc(tr("dragInHelp"))
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.enableDragToDock).onChange(async (val) => {
          this.plugin.settings.enableDragToDock = val;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName(tr("dragOut"))
      .setDesc(tr("dragOutHelp"))
      .addToggle((toggle) => toggle.setValue(this.plugin.settings.enableDragOut).onChange(async (enabled) => {
        this.plugin.settings.enableDragOut = enabled;
        await this.plugin.saveSettings();
        await this.plugin.bridge.send("drag_options", { enabled });
        for (const { view } of this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER)) {
          if (!view?.dockedHwnd) continue;
          await view.renderViewportContent();
          await view.syncWindowRect(true);
        }
      }));

    new Setting(containerEl).setName(tr("quick")).setHeading();

    const featuredKeys = ["wechat", "flclash", "edge", "chatgpt", "antigravity"];
    for (const key of featuredKeys) {
      const prof = APP_PROFILES.find((p) => p.key === key);
      if (!prof) continue;
      const isPinned = this.plugin.isAppKeyPinned(prof.key);
      new Setting(containerEl)
        .setName(prof.label)
        .setDesc(tr("showName", prof.label))
        .addToggle((toggle) =>
          toggle.setValue(isPinned).onChange(async (val) => {
            if (val && !this.plugin.isAppKeyPinned(prof.key)) {
              await this.plugin.togglePinAppToRibbon({
                appKey: prof.key,
                processName: prof.key,
                label: prof.label,
                icon: prof.icon,
                location: "tab"
              });
            } else if (!val && this.plugin.isAppKeyPinned(prof.key)) {
              await this.plugin.removePinnedApp(prof.key);
            }
            this.display();
          })
        );
    }

    new Setting(containerEl).setName(tr("pins")).setHeading();

    if (!this.plugin.settings.pinnedApps || this.plugin.settings.pinnedApps.length === 0) {
      containerEl.createEl("p", {
        cls: "setting-item-description",
        text: tr("noPins")
      });
    } else {
      for (const appItem of this.plugin.settings.pinnedApps) {
        const itemKey = getAppKey(appItem.processName, appItem.label, appItem.appKey);
        const exe = this.plugin.launchPath(itemKey);
        const row = new Setting(containerEl)
          .setClass("window-docker-pin-setting")
          .setName(appItem.processName || itemKey)
          .setDesc(exe || tr("noPath"))
          .addText((text) => {
            text.setValue(appItem.label).setPlaceholder(tr("shortcut"));
            text.inputEl.addEventListener("change", async () => {
              appItem.label = text.getValue().trim() || appItem.label;
              text.setValue(appItem.label);
              await this.plugin.saveSettings();
              this.plugin.refreshRibbonIcons();
            });
          })
          .addButton((button) => button.setButtonText(tr("choose")).onClick(() => {
            this.plugin.chooseExecutable(appItem, () => this.display());
          }))
          .addDropdown((dd) =>
            dd
              .addOption("tab", tr("tab"))
              .addOption("right", tr("sidebar"))
              .setValue(appItem.location || "tab")
              .onChange(async (val) => {
                appItem.location = val;
                await this.plugin.saveSettings();
              })
          )
          .addExtraButton((btn) =>
            btn
              .setIcon("trash")
              .setTooltip(tr("remove"))
              .onClick(async () => {
                await this.plugin.removePinnedApp(itemKey);
                this.display();
              })
          );
        const grip = row.settingEl.createDiv({ cls: "window-docker-sort-grip", attr: { title: tr("sort") } });
        setIcon(grip, "grip-vertical");
        row.settingEl.prepend(grip);
        this.plugin.bindPinSort(grip, row.settingEl, itemKey, () => this.display());
      }
    }
  }
}

module.exports = class WindowDockerPlugin extends Plugin {
  async onload() {
    const atStartup = !this.app.workspace.layoutReady;
    this.layoutEpoch = 0;
    this.restoringWorkspace = false;
    registerCustomIcons();
    await this.loadSettings();
    useLanguage(this.settings.language);

    this.mainRibbonEl = null;
    this.pinnedRibbonEls = new Map();
    this.activating = new Set();
    this.unloading = false;
    this.domOverlayObserver = null;
    this.overlayRafId = null;
    this.lastOverlaySyncKey = "";

    const adapter = this.app.vault.adapter;
    const basePath = adapter.getBasePath ? adapter.getBasePath() : "";
    const pluginDir = path.join(basePath, this.manifest.dir);

    // Keep executable choices local to this device, outside synced vault data.
    this.pathPrefix = "window-docker:" + pluginDir + ":";
    this.workspaceKey = "wd-layouts-v1:" + pluginDir;
    this.readWorkspaces();
    this.bridge = new Win32Bridge(pluginDir);
    try {
      await this.bridge.start();
      await this.bridge.send("drag_options", { enabled: this.settings.enableDragOut });
    } catch (err) {
      console.error("[WindowDocker] Bridge start failed:", err);
      new Notice(tr("startError", err.message));
    }

    this.registerView(VIEW_TYPE_WINDOW_DOCKER, (leaf) => new WindowDockerView(leaf, this));

    this.desktop = new DesktopLayout(this);
    this.registerView(VIEW_TYPE_TABS, leaf => new WindowTabsView(leaf, this));
    this.addCommand({ id: "toggle-vertical-tabs", name: tr("toggleTabs"),
      callback: () => this.desktop.configure("verticalTabs", !this.desktop.enabled) });
    this.addCommand({ id: "toggle-focus-mode", name: tr("toggleFocus"),
      callback: () => this.desktop.toggleFocus() });
    this.refreshFocusRibbon();
    this.refreshRibbonIcons();
    this.setupDomOverlayObserver();

    this.addCommand({
      id: "open-window-docker-tab",
      name: tr("newTab"),
      callback: async () => {
        await this.openNewWindowDockerLeaf(false);
      }
    });

    this.addCommand({
      id: "open-window-docker-right-sidebar",
      name: tr("newRight"),
      callback: async () => {
        await this.openNewWindowDockerLeaf(true);
      }
    });

    this.addCommand({
      id: "undock-all-windows",
      name: tr("undockAll"),
      callback: async () => {
        const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER);
        for (const leaf of leaves) {
          if (leaf.view && leaf.view.undockCurrentWindow) {
            await leaf.view.undockCurrentWindow(false);
          }
        }
        if (this.bridge) {
          await this.bridge.send("undock_all");
        }
        new Notice(tr("allDone"));
      }
    });

    this.addCommand({
      id: "manage-window-workspaces",
      name: tr("workspaces"),
      callback: () => this.openWorkspaces()
    });
    this.addSettingTab(new WindowDockerSettingTab(this.app, this));
    this.registerWorkspaceStartup(atStartup);
    this.app.workspace.onLayoutReady(() => this.desktop.apply());
    this.registerEvent(this.app.workspace.on("file-open", () => this.desktop.schedule()));
    this.registerEvent(this.app.vault.on("rename", () => this.desktop.schedule()));

    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.syncAllViews();
      })
    );
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", (leaf) => {
        this.syncAllViews();
        if (leaf?.view instanceof WindowDockerView) leaf.view.refreshLauncher?.();
      })
    );
  }

  registerWorkspaceStartup(atStartup) {
    if (atStartup && this.workspaceBook.startup) {
      this.app.workspace.onLayoutReady(() => {
        const last = this.workspaceBook.items.find((item) => item.name === this.workspaceBook.last);
        if (!last || this.unloading) return;
        this.restoreWorkspace(last).catch((err) => new Notice(err.message));
      });
    }
  }

  openWorkspaces() {
    if (this.unloading || this.restoringWorkspace) return;
    if (this.workspaceReadError) { new Notice(tr("badLayout")); return; }
    if (!this.manager) {
      this.manager = new WorkspaceManager(this);
      this.manager.open();
    }
  }

  readWorkspaces() {
    this.workspaceBook = { items: [], last: "", startup: false, backup: null };
    this.workspaceReadError = false;
    try {
      const raw = localStorage.getItem(this.workspaceKey);
      if (!raw) return;
      const book = JSON.parse(raw);
      const valid = (item) => item && typeof item.name === "string" && validLayout(item.layout) &&
        Array.isArray(item.programs) && item.programs.every((program) =>
          program && typeof program.processName === "string" && typeof program.path === "string");
      if (!Array.isArray(book.items) || !book.items.every(valid) ||
        (book.backup && !valid(book.backup)) || typeof book.startup !== "boolean") {
        throw new Error("Invalid workspace data");
      }
      this.workspaceBook = book;
    } catch (error) {
      this.workspaceReadError = true;
      console.warn("[WindowDocker] Cannot read saved layouts", error);
      new Notice(tr("badLayout"));
    }
  }

  writeWorkspaces(book) {
    if (this.workspaceReadError) throw new Error(tr("badLayout"));
    try {
      localStorage.setItem(this.workspaceKey, JSON.stringify(book));
    } catch {
      throw new Error(tr("storageFull"));
    }
    this.workspaceBook = book;
  }

  async captureWorkspace(name) {
    const ws = this.app.workspace;
    const layout = cloneLayout(ws.getLayout());
    // A temporary focus session should not overwrite the saved sidebar preference.
    if (this.desktop?.focus && layout.left && typeof this.desktop.beforeFocus === "boolean") {
      layout.left.collapsed = this.desktop.beforeFocus;
    }
    delete layout.lastOpenFiles;
    delete layout["left-ribbon"];
    const leaves = ws.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER);
    const programs = [];
    for (const { id, state } of layoutSlots(layout)) {
      const view = leaves.find((leaf) => leaf.id === id)?.view;
      const processName = state.dockedProcess;
      let exe = view?.missingApp?.path || "";
      if (view?.dockedHwnd && this.bridge) {
        const hwnd = String(view.dockedHwnd);
        try {
          const info = await this.bridge.send("window_path", { hwnd });
          if (String(view.dockedHwnd) === hwnd) {
            if (info.title) state.dockedTitle = info.title;
            if (LOCAL_EXE.test(info.path)) exe = info.path;
          }
        } catch { /* Window titles alone still support reconnection. */ }
      }
      programs.push({ id, processName, title: state.dockedTitle || "", path: exe });
    }
    return { name, layout, programs, savedAt: Date.now() };
  }

  async saveWorkspace(value) {
    const name = value.trim();
    if (!name || name.length > 80) throw new Error(tr("workspaceName"));
    if (this.restoringWorkspace || this.savingWorkspace || this.activating.size ||
      this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER).some(({ view }) => view?.dockPending)) {
      throw new Error(tr("workspaceBusy"));
    }
    this.savingWorkspace = true;
    try {
      const snapshot = await this.captureWorkspace(name);
      if (this.unloading) return;
      const book = this.workspaceBook;
      this.writeWorkspaces({ ...book, last: name, items: [snapshot, ...book.items.filter((item) => item.name !== name)] });
      new Notice(tr("workspaceSaved", name));
    } finally {
      this.savingWorkspace = false;
    }
  }

  editWorkspace(item, value) {
    const book = this.workspaceBook;
    if (this.restoringWorkspace || this.savingWorkspace || !book.items.includes(item)) throw new Error(tr("workspaceBusy"));
    const name = value === null ? "" : value.trim();
    if (value !== null && (!name || name.length > 80)) throw new Error(tr("workspaceName"));
    if (book.items.some((other) => other !== item && other.name === name)) throw new Error(tr("duplicateName"));
    const last = book.last === item.name ? name : book.last;
    const items = name ? book.items.map((other) => other === item ? { ...item, name } : other)
      : book.items.filter((other) => other !== item);
    this.writeWorkspaces({ ...book, last, startup: !!last && book.startup, items });
  }

  async workspaceWindows() {
    await this.bridge.resolveObsidianHwnd();
    const result = await this.bridge.send("list_windows", { obsidianHwnd: String(this.bridge.obsidianHwnd) });
    if (!result?.ok || !Array.isArray(result.windows)) throw new Error(tr("readError"));
    return result.windows;
  }

  async releaseForLayout() {
    const views = this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER)
      .map((leaf) => leaf.view).filter((v) => v?.dockedHwnd);
    if (!views.length) return;
    // One acknowledged release before changeLayout prevents late onClose calls undoing a new dock.
    const result = await this.bridge.send("undock_all");
    if (!result?.ok) throw new Error(tr("releaseError"));
    for (const view of views) {
      view.dockedHwnd = null;
      view.isMinimizedByUser = false;
      view.lastRectKey = "";
    }
  }

  async applyWorkspace(snapshot) {
    const ws = this.app.workspace;
    const layout = cloneLayout(snapshot.layout);
    const live = ws.getLayout();
    // Keep unrelated history and the current ribbon configuration.
    for (const key of ["lastOpenFiles", "left-ribbon"]) {
      if (key in live) layout[key] = live[key];
      else delete layout[key];
    }
    await ws.changeLayout(layout);
    if (this.desktop) {
      this.desktop.originalCollapsed = ws.leftSplit?.collapsed;
      this.desktop.beforeFocus = ws.leftSplit?.collapsed;
    }
    if (this.unloading) return;
    const slots = [];
    const savedSlots = layoutSlots(snapshot.layout);
    for (const leaf of ws.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER)) {
      if (leaf.isDeferred && leaf.loadIfDeferred) await leaf.loadIfDeferred();
      const view = leaf.view;
      if (!view || view.closed || view.dockedHwnd) continue;
      const state = leaf.getViewState?.()?.state;
      const saved = savedSlots.find((slot) => slot.id === leaf.id)?.state || state;
      if (saved?.dockedProcess) {
        view.dockedProcess = saved.dockedProcess;
        view.dockedTitle = saved.dockedTitle || "";
      }
      if (!view.dockedProcess) continue;
      const processName = view.dockedProcess;
      const title = view.dockedTitle || "";
      const program = snapshot.programs?.find((p) => p.id === leaf.id && p.processName === processName);
      const appKey = getAppKey(processName, title);
      const path = LOCAL_EXE.test(program?.path) ? program.path : this.launchPath(appKey);
      slots.push({ view, processName, title, appKey, path });
    }
    if (!slots.length) return 0;
    let windows = [];
    try { windows = await this.workspaceWindows(); } catch { new Notice(tr("readError")); }
    const matches = matchWorkspaceWindows(slots, windows);
    let missing = 0;
    for (const slot of slots) {
      const { view, ...app } = slot;
      if (this.unloading || view.closed || view.dockedHwnd) continue;
      const win = matches.get(slot);
      if (win) await view.dockWindow(win.hwnd, win.title, win.processName, true);
      if (!view.dockedHwnd && !view.closed) {
        missing++;
        view.dockedProcess = app.processName;
        view.dockedTitle = app.title;
        view.missingApp = app;
        await view.renderViewportContent();
        view.leaf.updateHeader();
      }
    }
    return missing;
  }

  async restoreWorkspace(snapshot) {
    const ws = this.app.workspace;
    if (this.unloading || this.desktop?.busy || this.restoringWorkspace || this.savingWorkspace || this.activating.size ||
      ws.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER).some(({ view }) => view?.isPicking || view?.dockPending)) {
      throw new Error(tr("workspaceBusy"));
    }
    if (!validLayout(snapshot?.layout)) throw new Error(tr("badLayout"));
    this.restoringWorkspace = true;
    this.layoutEpoch++;
    try {
      const before = await this.captureWorkspace("");
      if (this.unloading) return;
      const book = this.workspaceBook;
      this.writeWorkspaces({ ...book, backup: before });
      try {
        await this.releaseForLayout();
      } catch (error) {
        this.writeWorkspaces(book);
        throw error;
      }
      if (this.unloading) return;
      let missing;
      try {
        missing = await this.applyWorkspace(snapshot);
      } catch (error) {
        if (this.unloading) return;
        console.warn("[WindowDocker] Restore failed", error);
        await this.releaseForLayout();
        await this.applyWorkspace(before);
        this.writeWorkspaces({ ...book, startup: false });
        throw new Error(tr("rolledBack"));
      }
      if (this.unloading) return;
      if (snapshot.name) this.writeWorkspaces({ ...this.workspaceBook, last: snapshot.name });
      ws.requestSaveLayout();
      new Notice(tr("workspaceLoaded", snapshot.name || tr("previousLayout"), missing));
    } finally {
      this.restoringWorkspace = false;
      if (!this.unloading) {
        await this.desktop?.apply();
        this.syncAllViews();
      }
    }
  }


  setupDomOverlayObserver() {
    this.domOverlayObserver = new MutationObserver(() => {
      this.scheduleOverlaySync();
    });

    if (document.body) {
      this.domOverlayObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["style", "class"]
      });
    }

    this.registerInterval(
      window.setInterval(() => {
        this.syncOverlaysToBridge();
      }, 150)
    );
  }

  scheduleOverlaySync() {
    this.syncOverlaysToBridge();
    if (this.overlayRafId !== null) return;

    const tick = () => {
      const hasAny = this.syncOverlaysToBridge();
      if (hasAny) {
        this.overlayRafId = window.requestAnimationFrame(tick);
      } else {
        this.overlayRafId = null;
      }
    };
    this.overlayRafId = window.requestAnimationFrame(tick);
  }

  syncOverlaysToBridge() {
    if (!this.bridge || !this.bridge.obsidianHwnd || this.bridge.obsidianHwnd === "0") {
      return false;
    }

    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER);
    const dockedViewports = [];
    for (const leaf of leaves) {
      const v = leaf.view;
      if (v && v.dockedHwnd && !v.isMinimizedByUser && v.isViewportVisible()) {
        dockedViewports.push(v.viewportEl.getBoundingClientRect());
      }
    }

    if (dockedViewports.length === 0) {
      if (this.lastOverlaySyncKey !== "false|") {
        this.lastOverlaySyncKey = "false|";
        this.bridge
          .send("sync_overlays", {
            obsidianHwnd: String(this.bridge.obsidianHwnd),
            interactive: false,
            rects: ""
          })
          .catch(() => {});
      }
      return false;
    }

    const dpr = window.devicePixelRatio || 1;
    const candidates = document.querySelectorAll(
      ".tooltip, .menu, .modal, .prompt, .popover, .suggestion-container, .notice"
    );

    const rectItems = [];
    let interactive = false;
    let anyCandidateAlive = false;

    const modalContainer = document.querySelector(".modal-container");
    if (modalContainer && modalContainer.isConnected) {
      const mcStyle = window.getComputedStyle(modalContainer);
      if (mcStyle.display !== "none" && mcStyle.visibility !== "hidden") {
        interactive = true;
        anyCandidateAlive = true;
      }
    }

    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (!el.isConnected) continue;
      const st = window.getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) < 0.05) {
        continue;
      }
      const r = el.getBoundingClientRect();
      if (r.width <= 4 || r.height <= 4) continue;
      anyCandidateAlive = true;

      const isTooltipOrNotice =
        el.classList.contains("tooltip") || el.classList.contains("notice");
      if (!isTooltipOrNotice) {
        interactive = true;
      }

      let overlaps = false;
      for (const vp of dockedViewports) {
        if (
          r.right > vp.left - 8 &&
          r.left < vp.right + 8 &&
          r.bottom > vp.top - 8 &&
          r.top < vp.bottom + 8
        ) {
          overlaps = true;
          break;
        }
      }

      if (overlaps && rectItems.length < 4) {
        const x = Math.max(0, Math.round(r.left * dpr));
        const y = Math.max(0, Math.round(r.top * dpr));
        const w = Math.max(1, Math.round(r.width * dpr));
        const h = Math.max(1, Math.round(r.height * dpr));
        const cornerPref = el.classList.contains("tooltip") ? 3 : 2;
        rectItems.push(`${x},${y},${w},${h},${cornerPref}`);
      }
    }

    const rectsStr = rectItems.join(";");
    const syncKey = `${interactive}|${rectsStr}`;

    if (syncKey !== this.lastOverlaySyncKey) {
      this.lastOverlaySyncKey = syncKey;
      this.bridge
        .send("sync_overlays", {
          obsidianHwnd: String(this.bridge.obsidianHwnd),
          interactive,
          rects: rectsStr
        })
        .catch(() => {});
    }

    return anyCandidateAlive;
  }

  async reorderPin(from, to) {
    const pins = this.settings.pinnedApps;
    const index = pins.findIndex((pin) => pin.appKey === from);
    const target = pins.findIndex((pin) => pin.appKey === to);
    if (index < 0 || target < 0 || index === target) return;
    pins.splice(target, 0, pins.splice(index, 1)[0]);
    await this.saveSettings();
    this.refreshRibbonIcons();
  }

  bindPinSort(handle, target, key, redraw) {
    handle.draggable = true;
    handle.addEventListener("dragstart", (event) => {
      event.stopPropagation();
      this.sortingPin = key;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("application/x-window-docker-pin", key);
    });
    handle.addEventListener("dragend", () => { this.sortingPin = null; });
    target.addEventListener("dragover", (event) => {
      if (!this.sortingPin || this.sortingPin === key) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "move";
      target.addClass("window-docker-sort-target");
    });
    target.addEventListener("dragleave", () => target.removeClass("window-docker-sort-target"));
    target.addEventListener("drop", async (event) => {
      target.removeClass("window-docker-sort-target");
      if (!this.sortingPin || event.dataTransfer.getData("application/x-window-docker-pin") !== this.sortingPin) return;
      event.preventDefault();
      event.stopPropagation();
      const from = this.sortingPin;
      this.sortingPin = null;
      await this.reorderPin(from, key);
      redraw?.();
    });
  }

  refreshFocusRibbon() {
    if (this.focusRibbonScope) this.removeChild(this.focusRibbonScope);
    this.focusRibbonScope = null;
    this.focusRibbonEl = null;
    if (this.settings.focusRibbon) {
      this.focusRibbonScope = this.addChild(new Plugin(this.app, this.manifest));
      this.focusRibbonEl = this.focusRibbonScope.addRibbonIcon("maximize", tr("toggleFocus"), () => this.desktop.toggleFocus());
      this.focusRibbonEl.setAttribute("aria-pressed", String(this.desktop.focus));
    }
  }

  refreshRibbonIcons() {
    // Removing a DOM node alone leaves the registration in Obsidian's
    // ribbon registry. Dispose this group's registered callbacks together.
    if (this.ribbonScope) this.removeChild(this.ribbonScope);
    this.ribbonScope = this.addChild(new Plugin(this.app, this.manifest));
    this.mainRibbonEl = null;
    if (this.settings.showMainRibbonIcon) {
      this.mainRibbonEl = this.ribbonScope.addRibbonIcon("app-window", tr("newContainer"), async () => {
        await this.openNewWindowDockerLeaf(false);
      });
    }

    this.pinnedRibbonEls.clear();

    if (!Array.isArray(this.settings.pinnedApps)) return;

    for (const appCfg of this.settings.pinnedApps) {
      const cfgKey = getAppKey(appCfg.processName, appCfg.label, appCfg.appKey);
      const iconName = getAppIconName(appCfg.processName, appCfg.label, appCfg.icon);
      const ribbonEl = this.ribbonScope.addRibbonIcon(
        iconName,
        tr("ribbonHint", appCfg.label),
        async () => {
          await this.activateOrTogglePinnedApp(appCfg);
        }
      );

      ribbonEl.addEventListener("contextmenu", (evt) => {
        evt.preventDefault();
        const menu = new Menu();
        menu.addItem((item) =>
          item
            .setTitle(tr("openTab", appCfg.label))
            .setIcon("layout")
            .onClick(async () => {
              appCfg.location = "tab";
              await this.saveSettings();
              await this.activateOrTogglePinnedApp(appCfg, "tab");
            })
        );
        menu.addItem((item) =>
          item
            .setTitle(tr("openRight", appCfg.label))
            .setIcon("panel-right")
            .onClick(async () => {
              appCfg.location = "right";
              await this.saveSettings();
              await this.activateOrTogglePinnedApp(appCfg, "right");
            })
        );
        menu.addSeparator();
        menu.addItem((item) =>
          item
            .setTitle(tr("unpinName", appCfg.label))
            .setIcon("trash")
            .onClick(async () => {
              await this.removePinnedApp(cfgKey);
            })
        );
        menu.showAtMouseEvent(evt);
      });

      this.bindPinSort(ribbonEl, ribbonEl, cfgKey);
      this.pinnedRibbonEls.set(cfgKey, ribbonEl);
      this.showNativeIcon(cfgKey, ribbonEl);
    }
  }

  isAppKeyPinned(appKey) {
    if (!appKey || !Array.isArray(this.settings.pinnedApps)) return false;
    const key = appKey.toLowerCase();
    return this.settings.pinnedApps.some(
      (a) => getAppKey(a.processName, a.label, a.appKey) === key
    );
  }

  isAppPinned(processName, title = "") {
    if (!processName && !title) return false;
    return this.isAppKeyPinned(getAppKey(processName, title));
  }

  isProcessPinned(processName) {
    return this.isAppPinned(processName, "");
  }

  async installedApps(refresh = false) {
    if (this.appScan) return this.appScan;
    if (!refresh && this.appCatalog && Date.now() < this.catalogExpires) return this.appCatalog;
    this.appScan = this.bridge.send("installed_apps").then((result) => {
      if (!result?.ok || !Array.isArray(result.apps)) throw new Error(tr("appsError"));
      const seen = new Set();
      this.appCatalog = result.apps.filter((app) => {
        if (!app?.processName || !app.label || !LOCAL_EXE.test(app.path)) return false;
        const id = app.path.toLowerCase();
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      }).sort((a, b) => a.label.localeCompare(b.label, ["zh-CN", "en", "ja", "de"][languageIndex]));
      this.catalogExpires = Date.now() + 5 * 60 * 1000;
      return this.appCatalog;
    }).finally(() => { this.appScan = null; });
    return this.appScan;
  }

  async togglePinAppToRibbon({ hwnd, executable, appKey = "", processName, label, icon = "", location = "tab" }) {
    const resolvedKey = getAppKey(processName, label, appKey);
    if (!resolvedKey) return;
    const exists = this.isAppKeyPinned(resolvedKey);
    if (exists) {
      await this.removePinnedApp(resolvedKey);
    } else {
      const friendlyLabel = getFriendlyAppLabel(processName, label);
      this.settings.pinnedApps.push({
        appKey: resolvedKey,
        processName: processName || resolvedKey,
        label: friendlyLabel,
        location,
        icon: icon || getAppIconName(processName, friendlyLabel)
      });
      if (executable && LOCAL_EXE.test(executable)) {
        localStorage.setItem(this.pathPrefix + resolvedKey, executable);
      } else if (hwnd) {
        await this.rememberWindow(resolvedKey, hwnd);
      }
      await this.saveSettings();
      this.refreshRibbonIcons();
      new Notice(tr("added", friendlyLabel));
    }
  }

  async removePinnedApp(keyOrProcessName) {
    if (!keyOrProcessName) return;
    const key = keyOrProcessName.toLowerCase();
    const target = this.settings.pinnedApps.find((a) => a.appKey === key);
    if (!target) return;
    this.settings.pinnedApps = this.settings.pinnedApps.filter((a) => a !== target);
    localStorage.removeItem(this.pathPrefix + key);
    await this.saveSettings();
    this.refreshRibbonIcons();
    new Notice(tr("removed", target.label));
  }

  findViewByHwnd(hwnd) {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER);
    for (const leaf of leaves) {
      if (leaf.view && String(leaf.view.dockedHwnd) === String(hwnd)) {
        return leaf.view;
      }
    }
    return null;
  }

  findViewByApp(appCfgOrProcess, titleHint = "") {
    const targetKey =
      typeof appCfgOrProcess === "object" && appCfgOrProcess !== null
        ? getAppKey(appCfgOrProcess.processName, appCfgOrProcess.label, appCfgOrProcess.appKey)
        : getAppKey(appCfgOrProcess, titleHint);
    if (!targetKey) return null;

    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER);
    for (const leaf of leaves) {
      if (
        leaf.view &&
        leaf.view.dockedHwnd &&
        getAppKey(leaf.view.dockedProcess, leaf.view.dockedTitle) === targetKey
      ) {
        return leaf.view;
      }
    }
    return null;
  }

  findViewByProcess(processName) {
    return this.findViewByApp(processName, "");
  }

  async findAvailableWindowByProcess(processName, titleHint = "", explicitAppKey = "") {
    if ((!processName && !explicitAppKey) || !this.bridge) return null;
    await this.bridge.resolveObsidianHwnd();
    const res = await this.bridge.send("list_windows", {
      obsidianHwnd: String(this.bridge.obsidianHwnd)
    });
    if (!res?.ok || !Array.isArray(res.windows)) throw new Error(tr("readError"));
    const windows = res.windows;
    const targetKey = getAppKey(processName, titleHint, explicitAppKey);
    const prof = APP_PROFILES.find((p) => p.key === targetKey);

    let candidates = [];
    if (prof) {
      // Exact profile match (e.g. separates ChatGPT browser window from generic Edge window)
      candidates = windows.filter(
        (w) => getAppKey(w.processName, w.title) === prof.key
      );
    } else if (processName) {
      candidates = windows.filter((w) => w.processName?.toLowerCase() === processName.toLowerCase());
    }

    if (candidates.length === 0) return null;

    if (titleHint) {
      const exact = candidates.find((w) => w.title === titleHint);
      if (exact) return exact;
    }
    return candidates[0];
  }

  launchPath(key) {
    const exe = localStorage.getItem(this.pathPrefix + key);
    return exe && LOCAL_EXE.test(exe) ? exe : "";
  }

  async rememberWindow(key, hwnd) {
    try {
      const result = await this.bridge.send("window_path", { hwnd: String(hwnd) });
      if (!this.unloading && result.path && this.isAppKeyPinned(key) && !this.launchPath(key)) {
        localStorage.setItem(this.pathPrefix + key, result.path);
      }
    } catch (err) {
      console.warn("[WindowDocker] Cannot read executable path", err);
    }
  }

  chooseExecutable(pin, done) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".exe";
    input.onchange = () => {
      const file = input.files[0];
      if (!file || this.unloading || !this.settings.pinnedApps.includes(pin)) return;
      const exe = file.path || require("electron").webUtils?.getPathForFile(file);
      if (!exe || !LOCAL_EXE.test(exe)) {
        new Notice(tr("localOnly"));
        return;
      }
      localStorage.setItem(this.pathPrefix + pin.appKey, exe);
      this.refreshRibbonIcons();
      done();
    };
    input.click();
  }

  async showNativeIcon(key, el) {
    const exe = this.launchPath(key);
    if (!exe) return;
    try {
      const { png } = await this.bridge.send("file_icon", { path: exe });
      if (!png || this.pinnedRibbonEls.get(key) !== el) return;
      el.empty();
      el.createEl("img", { cls: "window-docker-native-icon", attr: {
        src: "data:image/png;base64," + png, alt: "", draggable: "false"
      } });
    } catch { /* Keep the built-in icon if extraction fails. */ }
  }

  async activateOrTogglePinnedApp(appCfg, forceLocation = null, sourceView = null) {
    const key = appCfg.appKey;
    if (this.activating.has(key) || this.unloading || this.restoringWorkspace) return;
    if (sourceView && (sourceView.closed || sourceView.dockedHwnd || sourceView.launchPending)) return;
    if (!sourceView && !this.settings.pinnedApps.includes(appCfg)) return;
    if (sourceView) sourceView.launchPending = true;
    this.activating.add(key);
    try {
      await this.openPinnedApp(appCfg, forceLocation, sourceView);
    } catch (err) {
      if (!this.unloading) new Notice(tr("openError", appCfg.label, err.message));
    } finally {
      this.activating.delete(key);
      if (sourceView) sourceView.launchPending = false;
    }
  }

  async openPinnedApp(appCfg, forceLocation, sourceView) {
    const pendingSlot = appCfg.workspaceSlot && sourceView?.missingApp;
    const active = () => !this.unloading && (!pendingSlot || sourceView.missingApp === pendingSlot) && (sourceView
      ? !sourceView.closed && !sourceView.dockedHwnd && !sourceView.isPicking
      : this.settings.pinnedApps.includes(appCfg));
    if (!active()) return;
    const key = appCfg.appKey;
    const learn = async (hwnd) => {
      if (sourceView || this.launchPath(key)) return;
      await this.rememberWindow(key, hwnd);
      const el = this.pinnedRibbonEls.get(key);
      if (el) this.showNativeIcon(key, el);
    };
    const existing = () => !pendingSlot && this.findViewByApp(appCfg);
    const existingView = existing();
    if (existingView) {
      void learn(existingView.dockedHwnd);
      await this.app.workspace.revealLeaf(existingView.leaf);
      if (existingView.isMinimizedByUser) await existingView.restoreFromMinimized();
      else await existingView.syncWindowRect?.(true);
      return;
    }

    const lookup = async () => {
      if (!pendingSlot) return this.findAvailableWindowByProcess(appCfg.processName, "", key);
      const windows = await this.workspaceWindows();
      const result = matchWorkspaceWindows([pendingSlot], windows).get(pendingSlot);
      if (!result && windows.some((w) => w.processName?.toLowerCase() === appCfg.processName.toLowerCase())) {
        throw new Error(tr("missingHint"));
      }
      return result;
    };
    let targetWin = await lookup();
    if (!active() || existing()) return;
    if (!targetWin) {
      const exe = sourceView ? appCfg.path : this.launchPath(key);
      if (!exe || !LOCAL_EXE.test(exe) || !fs.existsSync(exe)) {
        if (sourceView) {
          new Notice(tr("stale"));
          return;
        }
        new Notice(tr("pickExe", appCfg.label));
        this.chooseExecutable(appCfg, () => this.activateOrTogglePinnedApp(appCfg, forceLocation));
        return;
      }
      await new Promise((resolve, reject) => {
        const child = spawn(exe, [], { cwd: path.dirname(exe), detached: true, stdio: "ignore", shell: false });
        child.once("error", reject);
        child.once("spawn", () => { child.unref(); resolve(); });
      });
      new Notice(tr("waiting", appCfg.label), 2500);
      const deadline = Date.now() + 20000;
      let previous = null;
      while (active() && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        if (!active() || existing()) return;
        const match = await lookup();
        if (match && match.hwnd === previous && !/splash/i.test(match.className || "")) {
          targetWin = match;
          break;
        }
        previous = match?.hwnd;
      }
      if (!active()) return;
      if (!targetWin) {
        new Notice(tr("noWindow"));
        return;
      }
    }
    await learn(targetWin.hwnd);
    if (!active() || existing()) return;

    if (sourceView) {
      await sourceView.dockWindow(targetWin.hwnd, targetWin.title, targetWin.processName);
      return;
    }
    const inRight = (forceLocation || appCfg.location) === "right";
    let targetLeaf = null;
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER);
    for (const leaf of leaves) {
      if (leaf.view && !leaf.view.dockedHwnd && !leaf.view.launchPending && !leaf.view.isPicking) {
        const leafInSidebar = leaf.view.isInSidebar();
        if (inRight === leafInSidebar) {
          targetLeaf = leaf;
          break;
        }
      }
    }

    if (!targetLeaf) {
      targetLeaf = await this.openNewWindowDockerLeaf(inRight);
    } else {
      this.app.workspace.revealLeaf(targetLeaf);
    }

    if (active() && targetLeaf?.view?.dockWindow && !targetLeaf.view.dockedHwnd) {
      await targetLeaf.view.dockWindow(targetWin.hwnd, targetWin.title, targetWin.processName);
    }
  }

  async openNewWindowDockerLeaf(inRightSidebar = false) {
    let leaf;
    if (inRightSidebar) {
      leaf = this.app.workspace.getRightLeaf(false);
    } else {
      leaf = this.app.workspace.getLeaf("tab");
    }
    if (!leaf) return null;

    await leaf.setViewState({
      type: VIEW_TYPE_WINDOW_DOCKER,
      active: true
    });
    this.app.workspace.revealLeaf(leaf);
    return leaf;
  }

  async moveViewToRightSidebar(view) {
    const state = view.getState();
    const hwnd = view.dockedHwnd;
    const title = view.dockedTitle;
    const proc = view.dockedProcess;

    view.dockedHwnd = null;
    view.leaf.detach();

    const rightLeaf = this.app.workspace.getRightLeaf(false);
    await rightLeaf.setViewState({
      type: VIEW_TYPE_WINDOW_DOCKER,
      active: true,
      state
    });
    this.app.workspace.revealLeaf(rightLeaf);

    if (hwnd && rightLeaf.view && rightLeaf.view.dockWindow) {
      setTimeout(() => {
        rightLeaf.view.dockWindow(hwnd, title, proc);
      }, 100);
    }
  }

  syncAllViews() {
    this.desktop?.schedule();
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_WINDOW_DOCKER);
    for (const leaf of leaves) {
      if (leaf.view && leaf.view.syncWindowRect) {
        leaf.view.syncWindowRect();
        leaf.view.syncDragZoneRect();
      }
    }
    this.scheduleOverlaySync();
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    for (const key of ["verticalTabs", "autoHide", "hideHorizontal", "focusRibbon"]) {
      if (typeof this.settings[key] !== "boolean") this.settings[key] = DEFAULT_SETTINGS[key];
    }
    const pins = Array.isArray(this.settings.pinnedApps) ? this.settings.pinnedApps : [];
    const seen = new Set();
    this.settings.pinnedApps = [];
    for (const pin of pins) {
      if (!pin || typeof pin !== "object") continue;
      const processName = typeof pin.processName === "string" ? pin.processName : "";
      const label = typeof pin.label === "string" ? pin.label.trim() : "";
      const appKey = getAppKey(processName, label, typeof pin.appKey === "string" ? pin.appKey : "");
      if (seen.has(appKey)) continue;
      seen.add(appKey);
      this.settings.pinnedApps.push({ ...pin, appKey, processName, label: label || processName || appKey });
    }
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  async onunload() {
    this.unloading = true;
    this.desktop?.dispose();
    this.manager?.close();
    if (this.overlayRafId !== null) {
      window.cancelAnimationFrame(this.overlayRafId);
      this.overlayRafId = null;
    }
    if (this.domOverlayObserver) {
      this.domOverlayObserver.disconnect();
      this.domOverlayObserver = null;
    }
    if (this.bridge) {
      await this.bridge.stop();
      this.bridge = null;
    }
  }
};


// Embedded C# source for auto-extracting Win32Helper.cs when installed via Obsidian Community Plugins
const EMBEDDED_WIN32_HELPER_CS = "using System;\nusing System.Collections.Generic;\nusing System.Diagnostics;\nusing System.IO;\nusing System.Runtime.InteropServices;\nusing System.Text;\nusing System.Threading;\nusing Microsoft.Win32;\n\nnamespace ObsidianWindowDocker\n{\n    public class DockedWindowState\n    {\n        public IntPtr Hwnd;\n        public IntPtr ObsidianHwnd;\n        public uint ProcessId;\n        public IntPtr OriginalParent;\n        public IntPtr OriginalOwner;\n        public int OriginalStyle;\n        public int OriginalExStyle;\n        public RECT OriginalRect;\n        public bool WasMaximized;\n        public WINDOWPLACEMENT Placement;\n        public string Mode; // \"overlay\" or \"child\"\n        public bool Borderless;\n        public int Opacity; // 20 - 100\n        public int RelX;\n        public int RelY;\n        public int Width;\n        public int Height;\n        public bool Visible;\n        public bool MinimizedByUser;\n        public bool InputPassthrough;\n        public bool AttachedInput;\n        public int LastOrderCheck;\n        public bool HiddenWithHost;\n    }\n\n    public class DragZoneInfo\n    {\n        public string ViewId;\n        public IntPtr ObsidianHwnd;\n        public int RelX;\n        public int RelY;\n        public int Width;\n        public int Height;\n    }\n\n    public class OverlayRectInfo\n    {\n        public int X;\n        public int Y;\n        public int Width;\n        public int Height;\n        public int CornerPref; // 2 = DWMWCP_ROUND (8px), 3 = DWMWCP_ROUNDSMALL (4px)\n    }\n\n    public class OverlayPopupSlot\n    {\n        public IntPtr Hwnd;\n        public IntPtr ThumbId;\n        public IntPtr SourceHwnd;\n        public bool IsVisible;\n        public int LastCornerPref;\n        public int LastX;\n        public int LastY;\n        public int LastW;\n        public int LastH;\n    }\n\n    [StructLayout(LayoutKind.Sequential)]\n    public struct RECT\n    {\n        public int Left;\n        public int Top;\n        public int Right;\n        public int Bottom;\n    }\n\n    [StructLayout(LayoutKind.Sequential)]\n    public struct POINT\n    {\n        public int X;\n        public int Y;\n    }\n\n    [StructLayout(LayoutKind.Sequential)]\n    public struct DWM_THUMBNAIL_PROPERTIES\n    {\n        public uint dwFlags;\n        public RECT rcDestination;\n        public RECT rcSource;\n        public byte opacity;\n        [MarshalAs(UnmanagedType.Bool)]\n        public bool fVisible;\n        [MarshalAs(UnmanagedType.Bool)]\n        public bool fSourceClientAreaOnly;\n    }\n\n    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]\n    public struct WNDCLASSEXW\n    {\n        public uint cbSize;\n        public uint style;\n        public WndProcDelegate lpfnWndProc;\n        public int cbClsExtra;\n        public int cbWndExtra;\n        public IntPtr hInstance;\n        public IntPtr hIcon;\n        public IntPtr hCursor;\n        public IntPtr hbrBackground;\n        public string lpszMenuName;\n        public string lpszClassName;\n        public IntPtr hIconSm;\n    }\n\n    [StructLayout(LayoutKind.Sequential)]\n    public struct MSG\n    {\n        public IntPtr hwnd;\n        public uint message;\n        public IntPtr wParam;\n        public IntPtr lParam;\n        public uint time;\n        public POINT pt;\n    }\n\n    public delegate IntPtr WndProcDelegate(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);\n\n    [StructLayout(LayoutKind.Sequential)]\n    public struct WINDOWPLACEMENT\n    {\n        public int length, flags, showCmd;\n        public POINT minPosition, maxPosition;\n        public RECT normalPosition;\n    }\n\n    partial class Program\n    {\n        [DllImport(\"user32.dll\")]\n        static extern bool SetProcessDPIAware();\n\n        [DllImport(\"user32.dll\")]\n        static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);\n        delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool IsWindow(IntPtr hWnd);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool IsWindowVisible(IntPtr hWnd);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool IsIconic(IntPtr hWnd);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool GetWindowPlacement(IntPtr hwnd, ref WINDOWPLACEMENT placement);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool SetWindowPlacement(IntPtr hwnd, ref WINDOWPLACEMENT placement);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool IsZoomed(IntPtr hWnd);\n\n        [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)]\n        static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);\n\n        [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)]\n        static extern int GetWindowTextLength(IntPtr hWnd);\n\n        [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)]\n        static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);\n\n        [DllImport(\"user32.dll\")]\n        static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool ClientToScreen(IntPtr hWnd, ref POINT lpPoint);\n\n        [DllImport(\"user32.dll\")]\n        static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);\n\n        [DllImport(\"user32.dll\")]\n        static extern IntPtr GetParent(IntPtr hWnd);\n\n        [DllImport(\"user32.dll\")]\n        static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);\n\n        [DllImport(\"user32.dll\", EntryPoint = \"GetWindowLong\")]\n        static extern int GetWindowLong32(IntPtr hWnd, int nIndex);\n\n        [DllImport(\"user32.dll\", EntryPoint = \"SetWindowLong\")]\n        static extern int SetWindowLong32(IntPtr hWnd, int nIndex, int dwNewLong);\n\n        [DllImport(\"user32.dll\", EntryPoint = \"GetWindowLongPtr\")]\n        static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);\n\n        [DllImport(\"user32.dll\", EntryPoint = \"SetWindowLongPtr\")]\n        static extern IntPtr SetWindowLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);\n\n        static IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex)\n        {\n            if (IntPtr.Size == 8) return GetWindowLongPtr64(hWnd, nIndex);\n            return new IntPtr(GetWindowLong32(hWnd, nIndex));\n        }\n\n        static IntPtr SetWindowLongPtr(IntPtr hWnd, int nIndex, IntPtr dwNewLong)\n        {\n            if (IntPtr.Size == 8) return SetWindowLongPtr64(hWnd, nIndex, dwNewLong);\n            return new IntPtr(SetWindowLong32(hWnd, nIndex, dwNewLong.ToInt32()));\n        }\n\n        [DllImport(\"user32.dll\")]\n        static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool MoveWindow(IntPtr hWnd, int X, int Y, int nWidth, int nHeight, bool bRepaint);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool GetCursorPos(out POINT lpPoint);\n\n        [DllImport(\"user32.dll\")]\n        static extern IntPtr WindowFromPoint(POINT Point);\n\n        [DllImport(\"user32.dll\")]\n        static extern IntPtr GetAncestor(IntPtr hwnd, uint gaFlags);\n\n        [DllImport(\"user32.dll\")]\n        static extern short GetAsyncKeyState(int vKey);\n\n        [DllImport(\"user32.dll\")]\n        static extern IntPtr GetForegroundWindow();\n\n        [DllImport(\"user32.dll\")]\n        static extern bool SetForegroundWindow(IntPtr hwnd);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool SetLayeredWindowAttributes(IntPtr hwnd, uint crKey, byte bAlpha, uint dwFlags);\n\n        [DllImport(\"user32.dll\")]\n        static extern int SetWindowRgn(IntPtr hWnd, IntPtr hRgn, bool bRedraw);\n\n        [DllImport(\"gdi32.dll\")]\n        static extern IntPtr CreateRoundRectRgn(int x1, int y1, int x2, int y2, int cx, int cy);\n\n        [DllImport(\"gdi32.dll\")]\n        static extern bool DeleteObject(IntPtr hObject);\n\n        [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)]\n        static extern ushort RegisterClassExW(ref WNDCLASSEXW lpwcx);\n\n        [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)]\n        static extern IntPtr CreateWindowExW(\n            uint dwExStyle,\n            string lpClassName,\n            string lpWindowName,\n            uint dwStyle,\n            int x,\n            int y,\n            int nWidth,\n            int nHeight,\n            IntPtr hWndParent,\n            IntPtr hMenu,\n            IntPtr hInstance,\n            IntPtr lpParam);\n\n        [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)]\n        static extern IntPtr DefWindowProcW(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);\n\n        [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)]\n        static extern int GetMessageW(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool TranslateMessage(ref MSG lpMsg);\n\n        [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)]\n        static extern IntPtr DispatchMessageW(ref MSG lpMsg);\n\n        [DllImport(\"user32.dll\")]\n        static extern bool PostMessageW(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);\n\n        [DllImport(\"kernel32.dll\", CharSet = CharSet.Unicode)]\n        static extern IntPtr GetModuleHandleW(string lpModuleName);\n\n        [DllImport(\"dwmapi.dll\")]\n        static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);\n\n        [DllImport(\"dwmapi.dll\")]\n        static extern int DwmSetWindowAttribute(IntPtr hwnd, int dwAttribute, ref int pvAttribute, int cbAttribute);\n\n        [DllImport(\"dwmapi.dll\")]\n        static extern int DwmRegisterThumbnail(IntPtr hwndDestination, IntPtr hwndSource, out IntPtr phThumbnailId);\n\n        [DllImport(\"dwmapi.dll\")]\n        static extern int DwmUnregisterThumbnail(IntPtr hThumbnailId);\n\n        [DllImport(\"dwmapi.dll\")]\n        static extern int DwmUpdateThumbnailProperties(IntPtr hThumbnailId, ref DWM_THUMBNAIL_PROPERTIES ptnProperties);\n\n        const int GWL_STYLE = -16;\n        const int GWL_EXSTYLE = -20;\n        const int GWLP_HWNDPARENT = -8;\n\n        const int WS_CHILD = 0x40000000;\n        const int WS_POPUP = unchecked((int)0x80000000);\n        const int WS_CAPTION = 0x00C00000;\n        const int WS_THICKFRAME = 0x00040000;\n        const int WS_MINIMIZEBOX = 0x00020000;\n        const int WS_MAXIMIZEBOX = 0x00010000;\n        const int WS_SYSMENU = 0x00080000;\n        const int WS_BORDER = 0x00800000;\n        const int WS_CLIPSIBLINGS = 0x04000000;\n        const int WS_CLIPCHILDREN = 0x02000000;\n\n        const int WS_EX_DLGMODALFRAME = 0x00000001;\n        const int WS_EX_TOPMOST = 0x00000008;\n        const int WS_EX_TRANSPARENT = 0x00000020;\n        const int WS_EX_TOOLWINDOW = 0x00000080;\n        const int WS_EX_WINDOWEDGE = 0x00000100;\n        const int WS_EX_CLIENTEDGE = 0x00000200;\n        const int WS_EX_STATICEDGE = 0x00020000;\n        const int WS_EX_APPWINDOW = 0x00040000;\n        const int WS_EX_LAYERED = 0x00080000;\n        const int WS_EX_NOACTIVATE = 0x08000000;\n\n        const uint LWA_ALPHA = 0x00000002;\n\n        const uint SWP_NOSIZE = 0x0001;\n        const uint SWP_NOMOVE = 0x0002;\n        const uint SWP_NOZORDER = 0x0004;\n        const uint SWP_NOACTIVATE = 0x0010;\n        const uint SWP_FRAMECHANGED = 0x0020;\n        const uint SWP_SHOWWINDOW = 0x0040;\n        const uint SWP_HIDEWINDOW = 0x0080;\n        const uint SWP_NOOWNERZORDER = 0x0200;\n        const uint SWP_NOSENDCHANGING = 0x0400;\n\n        static readonly IntPtr HWND_TOP = new IntPtr(0);\n        static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);\n\n        const int SW_HIDE = 0;\n        const int SW_SHOWNORMAL = 1;\n        const int SW_SHOWNOACTIVATE = 4;\n        const int SW_SHOW = 5;\n        const int SW_RESTORE = 9;\n\n        const uint GA_ROOT = 2;\n        const uint GW_HWNDPREV = 3;\n        const uint GW_OWNER = 4;\n        const int VK_LBUTTON = 0x01;\n        const int VK_ESCAPE = 0x1B;\n        const int DWMWA_CLOAKED = 14;\n        const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;\n        const int DWMWA_BORDER_COLOR = 34;\n\n        const uint DWM_TNP_RECTDESTINATION = 0x00000001;\n        const uint DWM_TNP_RECTSOURCE = 0x00000002;\n        const uint DWM_TNP_OPACITY = 0x00000004;\n        const uint DWM_TNP_VISIBLE = 0x00000008;\n\n        const uint WM_NCHITTEST = 0x0084;\n        const uint WM_MOUSEACTIVATE = 0x0021;\n        const uint WM_ERASEBKGND = 0x0014;\n        const uint WM_APP_SYNC_OVERLAYS = 0x8001;\n\n        static readonly object SyncLock = new object();\n        static readonly Dictionary<long, DockedWindowState> DockedWindows = new Dictionary<long, DockedWindowState>();\n        static readonly Dictionary<string, DragZoneInfo> DragZones = new Dictionary<string, DragZoneInfo>();\n\n        static IntPtr OverlayObsidianHwnd = IntPtr.Zero;\n        static List<OverlayRectInfo> DesiredOverlayRects = new List<OverlayRectInfo>();\n        static readonly List<OverlayPopupSlot> PopupSlots = new List<OverlayPopupSlot>();\n        static WndProcDelegate KeepAliveWndProc;\n        static IntPtr OverlayMsgHwnd = IntPtr.Zero;\n\n        static volatile bool IsPicking = false;\n        static volatile bool IsRunning = true;\n\n        static void Main(string[] args)\n        {\n            try { if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware(); }\n            catch (EntryPointNotFoundException) { SetProcessDPIAware(); }\n\n            Console.InputEncoding = Encoding.UTF8;\n            Console.OutputEncoding = Encoding.UTF8;\n\n            Thread overlayThread = new Thread(OverlayUiThreadLoop);\n            overlayThread.IsBackground = true;\n            overlayThread.SetApartmentState(ApartmentState.STA);\n            overlayThread.Start();\n\n            Thread syncThread = new Thread(SyncLoop);\n            syncThread.IsBackground = true;\n            syncThread.Start();\n\n            string line;\n            while ((line = Console.ReadLine()) != null)\n            {\n                line = line.Trim();\n                if (string.IsNullOrEmpty(line)) continue;\n                HandleCommand(line);\n            }\n\n            IsRunning = false;\n            ClearAllOverlayPopups();\n            UndockAll();\n        }\n\n        static void OverlayUiThreadLoop()\n        {\n            try\n            {\n                KeepAliveWndProc = OverlayWndProc;\n                IntPtr hInst = GetModuleHandleW(null);\n                string clsName = \"ObsidianDockerOverlayPopup\";\n\n                WNDCLASSEXW wcex = new WNDCLASSEXW();\n                wcex.cbSize = (uint)Marshal.SizeOf(typeof(WNDCLASSEXW));\n                wcex.style = 0;\n                wcex.lpfnWndProc = KeepAliveWndProc;\n                wcex.hInstance = hInst;\n                wcex.hbrBackground = IntPtr.Zero;\n                wcex.lpszClassName = clsName;\n\n                RegisterClassExW(ref wcex);\n\n                uint exStyle = (uint)(WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_LAYERED | WS_EX_TRANSPARENT);\n                uint style = unchecked((uint)WS_POPUP);\n\n                lock (SyncLock)\n                {\n                    for (int i = 0; i < 4; i++)\n                    {\n                        IntPtr hwnd = CreateWindowExW(exStyle, clsName, \"\", style, 0, 0, 1, 1, IntPtr.Zero, IntPtr.Zero, hInst, IntPtr.Zero);\n                        if (hwnd != IntPtr.Zero)\n                        {\n                            SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA);\n                            try\n                            {\n                                int colorNone = unchecked((int)0xFFFFFFFE);\n                                DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, ref colorNone, sizeof(int));\n                            }\n                            catch { }\n\n                            PopupSlots.Add(new OverlayPopupSlot\n                            {\n                                Hwnd = hwnd,\n                                ThumbId = IntPtr.Zero,\n                                SourceHwnd = IntPtr.Zero,\n                                IsVisible = false,\n                                LastCornerPref = 0\n                            });\n                            if (OverlayMsgHwnd == IntPtr.Zero)\n                            {\n                                OverlayMsgHwnd = hwnd;\n                            }\n                        }\n                    }\n                }\n\n                MSG msg;\n                while (IsRunning && GetMessageW(out msg, IntPtr.Zero, 0, 0) > 0)\n                {\n                    TranslateMessage(ref msg);\n                    DispatchMessageW(ref msg);\n                }\n            }\n            catch { }\n        }\n\n        static IntPtr OverlayWndProc(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam)\n        {\n            if (msg == WM_NCHITTEST)\n            {\n                return new IntPtr(-1); // HTTRANSPARENT\n            }\n            if (msg == WM_MOUSEACTIVATE)\n            {\n                return new IntPtr(3); // MA_NOACTIVATE\n            }\n            if (msg == WM_ERASEBKGND)\n            {\n                return new IntPtr(1);\n            }\n            if (msg == WM_APP_SYNC_OVERLAYS)\n            {\n                ApplyOverlaysOnUiThread();\n                return IntPtr.Zero;\n            }\n            return DefWindowProcW(hWnd, msg, wParam, lParam);\n        }\n\n        static void RequestOverlayUiSync()\n        {\n            IntPtr target = OverlayMsgHwnd;\n            if (target != IntPtr.Zero)\n            {\n                PostMessageW(target, WM_APP_SYNC_OVERLAYS, IntPtr.Zero, IntPtr.Zero);\n            }\n        }\n\n        static void ApplyOverlaysOnUiThread()\n        {\n            lock (SyncLock)\n            {\n                IntPtr obsHwnd = OverlayObsidianHwnd;\n                bool obsValid = obsHwnd != IntPtr.Zero && IsWindow(obsHwnd) && IsWindowVisible(obsHwnd) && !IsIconic(obsHwnd);\n\n                if (!obsValid || DesiredOverlayRects.Count == 0)\n                {\n                    for (int i = 0; i < PopupSlots.Count; i++)\n                    {\n                        var slot = PopupSlots[i];\n                        if (slot.IsVisible)\n                        {\n                            ShowWindow(slot.Hwnd, SW_HIDE);\n                            slot.IsVisible = false;\n                        }\n                    }\n                    return;\n                }\n\n                RECT winRect;\n                GetWindowRect(obsHwnd, out winRect);\n                POINT clientOrigin = new POINT { X = 0, Y = 0 };\n                ClientToScreen(obsHwnd, ref clientOrigin);\n\n                int srcOffsetX = clientOrigin.X - winRect.Left;\n                int srcOffsetY = clientOrigin.Y - winRect.Top;\n\n                for (int i = 0; i < PopupSlots.Count; i++)\n                {\n                    var slot = PopupSlots[i];\n                    if (i < DesiredOverlayRects.Count)\n                    {\n                        OverlayRectInfo r = DesiredOverlayRects[i];\n                        if (r.Width <= 4 || r.Height <= 4)\n                        {\n                            if (slot.IsVisible)\n                            {\n                                ShowWindow(slot.Hwnd, SW_HIDE);\n                                slot.IsVisible = false;\n                            }\n                            continue;\n                        }\n\n                        if (slot.ThumbId == IntPtr.Zero || slot.SourceHwnd != obsHwnd)\n                        {\n                            if (slot.ThumbId != IntPtr.Zero)\n                            {\n                                try { DwmUnregisterThumbnail(slot.ThumbId); } catch { }\n                                slot.ThumbId = IntPtr.Zero;\n                            }\n                            IntPtr newThumb;\n                            if (DwmRegisterThumbnail(slot.Hwnd, obsHwnd, out newThumb) == 0)\n                            {\n                                slot.ThumbId = newThumb;\n                                slot.SourceHwnd = obsHwnd;\n                            }\n                        }\n\n                        int screenX = clientOrigin.X + r.X;\n                        int screenY = clientOrigin.Y + r.Y;\n\n                        if (slot.LastX != screenX || slot.LastY != screenY || slot.LastW != r.Width || slot.LastH != r.Height)\n                        {\n                            SetWindowPos(slot.Hwnd, HWND_TOPMOST, screenX, screenY, r.Width, r.Height,\n                                SWP_NOACTIVATE | SWP_NOSENDCHANGING | (slot.IsVisible ? SWP_SHOWWINDOW : 0));\n                        }\n\n                        if (slot.LastCornerPref != r.CornerPref || slot.LastW != r.Width || slot.LastH != r.Height)\n                        {\n                            slot.LastCornerPref = r.CornerPref;\n                            int pref = r.CornerPref;\n                            int hr = -1;\n                            try\n                            {\n                                hr = DwmSetWindowAttribute(slot.Hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, ref pref, sizeof(int));\n                            }\n                            catch { }\n\n                            if (hr != 0)\n                            {\n                                int rad = r.CornerPref == 3 ? 8 : 16;\n                                IntPtr rgn = CreateRoundRectRgn(0, 0, r.Width + 1, r.Height + 1, rad, rad);\n                                if (rgn != IntPtr.Zero)\n                                {\n                                    if (SetWindowRgn(slot.Hwnd, rgn, false) == 0)\n                                    {\n                                        DeleteObject(rgn);\n                                    }\n                                }\n                            }\n                        }\n\n                        if (slot.ThumbId != IntPtr.Zero)\n                        {\n                            DWM_THUMBNAIL_PROPERTIES props = new DWM_THUMBNAIL_PROPERTIES();\n                            props.dwFlags = DWM_TNP_RECTDESTINATION | DWM_TNP_RECTSOURCE | DWM_TNP_VISIBLE | DWM_TNP_OPACITY;\n                            props.fSourceClientAreaOnly = false;\n                            props.fVisible = true;\n                            props.opacity = 255;\n                            props.rcSource = new RECT\n                            {\n                                Left = srcOffsetX + r.X,\n                                Top = srcOffsetY + r.Y,\n                                Right = srcOffsetX + r.X + r.Width,\n                                Bottom = srcOffsetY + r.Y + r.Height\n                            };\n                            props.rcDestination = new RECT\n                            {\n                                Left = 0,\n                                Top = 0,\n                                Right = r.Width,\n                                Bottom = r.Height\n                            };\n                            DwmUpdateThumbnailProperties(slot.ThumbId, ref props);\n                        }\n\n                        slot.LastX = screenX;\n                        slot.LastY = screenY;\n                        slot.LastW = r.Width;\n                        slot.LastH = r.Height;\n\n                        if (!slot.IsVisible)\n                        {\n                            SetWindowPos(slot.Hwnd, HWND_TOPMOST, screenX, screenY, r.Width, r.Height,\n                                SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_NOSENDCHANGING);\n                            slot.IsVisible = true;\n                        }\n                    }\n                    else\n                    {\n                        if (slot.IsVisible)\n                        {\n                            ShowWindow(slot.Hwnd, SW_HIDE);\n                            slot.IsVisible = false;\n                        }\n                    }\n                }\n            }\n        }\n\n        static void ClearAllOverlayPopups()\n        {\n            lock (SyncLock)\n            {\n                DesiredOverlayRects.Clear();\n                foreach (var slot in PopupSlots)\n                {\n                    if (slot.ThumbId != IntPtr.Zero)\n                    {\n                        try { DwmUnregisterThumbnail(slot.ThumbId); } catch { }\n                        slot.ThumbId = IntPtr.Zero;\n                    }\n                    if (slot.Hwnd != IntPtr.Zero && IsWindow(slot.Hwnd))\n                    {\n                        ShowWindow(slot.Hwnd, SW_HIDE);\n                    }\n                    slot.IsVisible = false;\n                }\n            }\n        }\n\n        static void SendJson(string json)\n        {\n            lock (Console.Out)\n            {\n                Console.Out.WriteLine(json);\n                Console.Out.Flush();\n            }\n        }\n\n        static string EscapeJson(string s)\n        {\n            if (s == null) return \"\";\n            StringBuilder sb = new StringBuilder(s.Length + 8);\n            foreach (char c in s)\n            {\n                switch (c)\n                {\n                    case '\\\\': sb.Append(\"\\\\\\\\\"); break;\n                    case '\"': sb.Append(\"\\\\\\\"\"); break;\n                    case '\\n': sb.Append(\"\\\\n\"); break;\n                    case '\\r': sb.Append(\"\\\\r\"); break;\n                    case '\\t': sb.Append(\"\\\\t\"); break;\n                    default:\n                        if (c < 32) sb.AppendFormat(\"\\\\u{0:x4}\", (int)c);\n                        else sb.Append(c);\n                        break;\n                }\n            }\n            return sb.ToString();\n        }\n\n        static string GetJsonString(string json, string key)\n        {\n            string pattern = \"\\\"\" + key + \"\\\"\";\n            int idx = json.IndexOf(pattern, StringComparison.Ordinal);\n            if (idx < 0) return \"\";\n            idx = json.IndexOf(':', idx + pattern.Length);\n            if (idx < 0) return \"\";\n            idx++;\n            while (idx < json.Length && char.IsWhiteSpace(json[idx])) idx++;\n            if (idx >= json.Length) return \"\";\n            if (json[idx] == '\"')\n            {\n                idx++;\n                StringBuilder sb = new StringBuilder();\n                while (idx < json.Length)\n                {\n                    char c = json[idx++];\n                    if (c == '\\\\' && idx < json.Length)\n                    {\n                        char next = json[idx++];\n                        if (next == 'n') sb.Append('\\n');\n                        else if (next == 'r') sb.Append('\\r');\n                        else if (next == 't') sb.Append('\\t');\n                        else sb.Append(next);\n                    }\n                    else if (c == '\"') break;\n                    else sb.Append(c);\n                }\n                return sb.ToString();\n            }\n            else\n            {\n                int start = idx;\n                while (idx < json.Length && json[idx] != ',' && json[idx] != '}' && !char.IsWhiteSpace(json[idx])) idx++;\n                return json.Substring(start, idx - start);\n            }\n        }\n\n        static long GetJsonLong(string json, string key, long defaultVal = 0)\n        {\n            string val = GetJsonString(json, key);\n            long res;\n            if (long.TryParse(val, out res)) return res;\n            return defaultVal;\n        }\n\n        static bool GetJsonBool(string json, string key, bool defaultVal = false)\n        {\n            string val = GetJsonString(json, key).ToLowerInvariant();\n            if (val == \"true\" || val == \"1\") return true;\n            if (val == \"false\" || val == \"0\") return false;\n            return defaultVal;\n        }\n\n        static string GetWindowTitle(IntPtr hWnd)\n        {\n            int len = GetWindowTextLength(hWnd);\n            if (len <= 0) return \"\";\n            StringBuilder sb = new StringBuilder(len + 2);\n            GetWindowText(hWnd, sb, sb.Capacity);\n            return sb.ToString();\n        }\n\n        static string GetWindowClass(IntPtr hWnd)\n        {\n            StringBuilder sb = new StringBuilder(256);\n            GetClassName(hWnd, sb, sb.Capacity);\n            return sb.ToString();\n        }\n\n        static string GetProcessNameSafe(uint pid)\n        {\n            try\n            {\n                using (Process p = Process.GetProcessById((int)pid))\n                {\n                    return p.ProcessName;\n                }\n            }\n            catch\n            {\n                return \"Unknown\";\n            }\n        }\n\n        static bool IsWindowCloaked(IntPtr hWnd)\n        {\n            try\n            {\n                int cloaked = 0;\n                int hr = DwmGetWindowAttribute(hWnd, DWMWA_CLOAKED, out cloaked, sizeof(int));\n                return hr == 0 && cloaked != 0;\n            }\n            catch\n            {\n                return false;\n            }\n        }\n\n        // Read shortcuts on a separate STA thread. Never execute a shortcut or its arguments.\n        static void AddDesktopApp(Dictionary<string, string> apps, string file, string label)\n        {\n            if (String.IsNullOrWhiteSpace(file)) return;\n            file = Environment.ExpandEnvironmentVariables(file.Trim().Trim('\"'));\n            if (file.Length < 7 || !Char.IsLetter(file[0]) || file[1] != ':' || file[2] != '\\\\' ||\n                !file.EndsWith(\".exe\", StringComparison.OrdinalIgnoreCase)) return;\n            file = Path.GetFullPath(file);\n            string name = Path.GetFileNameWithoutExtension(file);\n            string lower = name.ToLowerInvariant();\n            if (lower == \"obsidian\" || lower == \"update\" || lower == \"setup\" ||\n                lower.StartsWith(\"unins\") || lower == \"msiexec\" || lower == \"rundll32\" ||\n                lower == \"applicationframehost\" || lower == \"wscript\" || lower == \"cscript\" ||\n                lower == \"cmd\" || lower == \"powershell\" || lower == \"mshta\" ||\n                apps.ContainsKey(file) || !File.Exists(file)) return;\n            apps.Add(file, String.IsNullOrWhiteSpace(label) ? name : label);\n        }\n\n        static void ReadStartMenu(Dictionary<string, string> apps, object shell, string folder)\n        {\n            if (String.IsNullOrEmpty(folder) || !Directory.Exists(folder)) return;\n            try\n            {\n                foreach (string link in Directory.GetFiles(folder, \"*.lnk\"))\n                {\n                    object shortcut = null;\n                    try\n                    {\n                        shortcut = shell.GetType().InvokeMember(\"CreateShortcut\",\n                            System.Reflection.BindingFlags.InvokeMethod, null, shell, new object[] { link });\n                        string target = (string)shortcut.GetType().InvokeMember(\"TargetPath\",\n                            System.Reflection.BindingFlags.GetProperty, null, shortcut, null);\n                        string args = (string)shortcut.GetType().InvokeMember(\"Arguments\",\n                            System.Reflection.BindingFlags.GetProperty, null, shortcut, null);\n                        if (!String.IsNullOrWhiteSpace(args)) continue;\n                        AddDesktopApp(apps, target, Path.GetFileNameWithoutExtension(link));\n                    }\n                    catch (Exception) { /* Ignore individual inaccessible or broken links. */ }\n                    finally { if (shortcut != null) Marshal.ReleaseComObject(shortcut); }\n                }\n                foreach (string sub in Directory.GetDirectories(folder))\n                {\n                    if ((File.GetAttributes(sub) & FileAttributes.ReparsePoint) == 0)\n                        ReadStartMenu(apps, shell, sub);\n                }\n            }\n            catch (UnauthorizedAccessException) { }\n            catch (IOException) { }\n        }\n\n        static string InstalledAppsJson()\n        {\n            var apps = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);\n            object shell = null;\n            try\n            {\n                shell = Activator.CreateInstance(Type.GetTypeFromProgID(\"WScript.Shell\"));\n                ReadStartMenu(apps, shell, Environment.GetFolderPath(Environment.SpecialFolder.Programs));\n                ReadStartMenu(apps, shell, Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms));\n            }\n            catch (Exception) { /* WSH may be disabled by the administrator. */ }\n            finally { if (shell != null) Marshal.ReleaseComObject(shell); }\n\n            foreach (var hive in new[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine })\n            foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })\n            {\n                try\n                {\n                    using (var root = RegistryKey.OpenBaseKey(hive, view))\n                    using (var paths = root.OpenSubKey(@\"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\"))\n                    {\n                        if (paths == null) continue;\n                        foreach (string entry in paths.GetSubKeyNames())\n                        {\n                            try\n                            {\n                                using (var key = paths.OpenSubKey(entry))\n                                    if (key != null) AddDesktopApp(apps, key.GetValue(\"\") as string, null);\n                            }\n                            catch (Exception) { }\n                        }\n                    }\n                }\n                catch (Exception) { /* Continue with the other registry views. */ }\n            }\n\n            var result = new StringBuilder(\"[\");\n            foreach (var app in apps)\n            {\n                if (result.Length > 1) result.Append(',');\n                result.AppendFormat(\"{{\\\"label\\\":\\\"{0}\\\",\\\"path\\\":\\\"{1}\\\",\\\"processName\\\":\\\"{2}\\\"}}\",\n                    EscapeJson(app.Value), EscapeJson(app.Key), EscapeJson(Path.GetFileNameWithoutExtension(app.Key)));\n            }\n            return result.Append(']').ToString();\n        }\n\n\n        static void HandleCommand(string json)\n        {\n            string id = GetJsonString(json, \"id\");\n            string cmd = GetJsonString(json, \"cmd\");\n\n            try\n            {\n                if (cmd == \"find_obsidian\")\n                {\n                    long pid = GetJsonLong(json, \"pid\", 0);\n                    long ppid = GetJsonLong(json, \"ppid\", 0);\n                    string titleHint = GetJsonString(json, \"title\");\n                    IntPtr found = FindObsidianWindow((uint)pid, (uint)ppid, titleHint);\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true,\\\"hwnd\\\":\\\"{1}\\\"}}\", EscapeJson(id), found.ToInt64()));\n                }\n                else if (cmd == \"installed_apps\")\n                {\n                    Thread scan = new Thread(() =>\n                    {\n                        try\n                        {\n                            SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true,\\\"apps\\\":{1}}}\",\n                                EscapeJson(id), InstalledAppsJson()));\n                        }\n                        catch (Exception)\n                        {\n                            SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":false}}\", EscapeJson(id)));\n                        }\n                    });\n                    scan.IsBackground = true;\n                    scan.SetApartmentState(ApartmentState.STA);\n                    scan.Start();\n                }\n                else if (cmd == \"window_path\")\n                {\n                    uint pid;\n                    IntPtr target = new IntPtr(GetJsonLong(json, \"hwnd\", 0));\n                    GetWindowThreadProcessId(target, out pid);\n                    string exe = \"\";\n                    try\n                    {\n                        using (Process process = Process.GetProcessById((int)pid))\n                            exe = process.MainModule.FileName;\n                    }\n                    catch { } // Elevated and packaged processes may deny access.\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true,\\\"path\\\":\\\"{1}\\\",\\\"title\\\":\\\"{2}\\\"}}\", EscapeJson(id), EscapeJson(exe), EscapeJson(GetWindowTitle(target))));\n                }\n                else if (cmd == \"file_icon\")\n                {\n                    string file = GetJsonString(json, \"path\");\n                    string png = \"\";\n                    if (File.Exists(file))\n                    {\n                        using (var icon = System.Drawing.Icon.ExtractAssociatedIcon(file))\n                        using (var bitmap = icon.ToBitmap())\n                        using (var stream = new MemoryStream())\n                        {\n                            bitmap.Save(stream, System.Drawing.Imaging.ImageFormat.Png);\n                            png = Convert.ToBase64String(stream.ToArray());\n                        }\n                    }\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true,\\\"png\\\":\\\"{1}\\\"}}\", EscapeJson(id), png));\n                }\n                else if (cmd == \"list_windows\")\n                {\n                    long obsidianHwndVal = GetJsonLong(json, \"obsidianHwnd\", 0);\n                    string listJson = ListWindowsJson(new IntPtr(obsidianHwndVal));\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true,\\\"windows\\\":{1}}}\", EscapeJson(id), listJson));\n                }\n                else if (cmd == \"dock\")\n                {\n                    long hwndVal = GetJsonLong(json, \"hwnd\", 0);\n                    long obsVal = GetJsonLong(json, \"obsidianHwnd\", 0);\n                    string mode = GetJsonString(json, \"mode\");\n                    if (string.IsNullOrEmpty(mode)) mode = \"overlay\";\n                    bool borderless = GetJsonBool(json, \"borderless\", false);\n                    int opacity = (int)GetJsonLong(json, \"opacity\", 100);\n                    int x = (int)GetJsonLong(json, \"x\", 0);\n                    int y = (int)GetJsonLong(json, \"y\", 0);\n                    int w = (int)GetJsonLong(json, \"width\", 400);\n                    int h = (int)GetJsonLong(json, \"height\", 300);\n\n                    bool ok = DockWindow(new IntPtr(hwndVal), new IntPtr(obsVal), mode, borderless, opacity, x, y, w, h);\n                    string title = GetWindowTitle(new IntPtr(hwndVal));\n                    uint pid;\n                    GetWindowThreadProcessId(new IntPtr(hwndVal), out pid);\n                    string proc = GetProcessNameSafe(pid);\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":{1},\\\"hwnd\\\":\\\"{2}\\\",\\\"title\\\":\\\"{3}\\\",\\\"processName\\\":\\\"{4}\\\"}}\",\n                        EscapeJson(id), ok ? \"true\" : \"false\", hwndVal, EscapeJson(title), EscapeJson(proc)));\n                }\n                else if (cmd == \"update_rect\")\n                {\n                    long hwndVal = GetJsonLong(json, \"hwnd\", 0);\n                    int x = (int)GetJsonLong(json, \"x\", 0);\n                    int y = (int)GetJsonLong(json, \"y\", 0);\n                    int w = (int)GetJsonLong(json, \"width\", 0);\n                    int h = (int)GetJsonLong(json, \"height\", 0);\n                    bool visible = GetJsonBool(json, \"visible\", true);\n                    bool clearMinimized = GetJsonBool(json, \"restore\", false);\n                    UpdateDockedRect(hwndVal, x, y, w, h, visible, clearMinimized);\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true}}\", EscapeJson(id)));\n                }\n                else if (cmd == \"sync_overlays\")\n                {\n                    long obsVal = GetJsonLong(json, \"obsidianHwnd\", 0);\n                    bool interactive = GetJsonBool(json, \"interactive\", false);\n                    string rectsRaw = GetJsonString(json, \"rects\");\n                    SyncOverlays(new IntPtr(obsVal), interactive, rectsRaw);\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true}}\", EscapeJson(id)));\n                }\n                else if (cmd == \"restore_window\")\n                {\n                    long hwndVal = GetJsonLong(json, \"hwnd\", 0);\n                    RestoreMinimizedDockedWindow(hwndVal);\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true}}\", EscapeJson(id)));\n                }\n                else if (cmd == \"set_style\")\n                {\n                    long hwndVal = GetJsonLong(json, \"hwnd\", 0);\n                    string mode = GetJsonString(json, \"mode\");\n                    bool borderless = GetJsonBool(json, \"borderless\", false);\n                    int opacity = (int)GetJsonLong(json, \"opacity\", 100);\n                    UpdateDockedStyle(hwndVal, mode, borderless, opacity);\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true}}\", EscapeJson(id)));\n                }\n                else if (cmd == \"undock\")\n                {\n                    long hwndVal = GetJsonLong(json, \"hwnd\", 0);\n                    UndockWindow(hwndVal);\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true}}\", EscapeJson(id)));\n                }\n                else if (cmd == \"undock_all\")\n                {\n                    ClearAllOverlayPopups();\n                    UndockAll();\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true}}\", EscapeJson(id)));\n                }\n                else if (cmd == \"pick_window\")\n                {\n                    long obsVal = GetJsonLong(json, \"obsidianHwnd\", 0);\n                    Thread pickThread = new Thread(() => RunPickWindow(id, new IntPtr(obsVal)));\n                    pickThread.IsBackground = true;\n                    pickThread.Start();\n                }\n                else if (cmd == \"cancel_pick\")\n                {\n                    IsPicking = false;\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true}}\", EscapeJson(id)));\n                }\n                else if (cmd == \"drag_options\")\n                {\n                    lock (SyncLock) AllowDragOut = GetJsonBool(json, \"enabled\", true);\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true}}\", EscapeJson(id)));\n                }\n                else if (cmd == \"release_grip\")\n                {\n                    bool released;\n                    lock (SyncLock)\n                    {\n                        released = ReleaseGrip(GetJsonLong(json, \"hwnd\", 0),\n                            (int)GetJsonLong(json, \"x\", 0), (int)GetJsonLong(json, \"y\", 0),\n                            (int)GetJsonLong(json, \"gripHeight\", 0));\n                    }\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":{1}}}\", EscapeJson(id), released ? \"true\" : \"false\"));\n                }\n                else if (cmd == \"set_drag_zone\")\n                {\n                    string viewId = GetJsonString(json, \"viewId\");\n                    if (string.IsNullOrEmpty(viewId)) viewId = \"default\";\n                    bool enabled = GetJsonBool(json, \"enabled\", false);\n                    lock (SyncLock)\n                    {\n                        if (!enabled)\n                        {\n                            DragZones.Remove(viewId);\n                        }\n                        else\n                        {\n                            DragZones[viewId] = new DragZoneInfo\n                            {\n                                ViewId = viewId,\n                                ObsidianHwnd = new IntPtr(GetJsonLong(json, \"obsidianHwnd\", 0)),\n                                RelX = (int)GetJsonLong(json, \"x\", 0),\n                                RelY = (int)GetJsonLong(json, \"y\", 0),\n                                Width = (int)GetJsonLong(json, \"width\", 0),\n                                Height = (int)GetJsonLong(json, \"height\", 0)\n                            };\n                        }\n                    }\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true}}\", EscapeJson(id)));\n                }\n                else\n                {\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":false,\\\"error\\\":\\\"Unknown cmd\\\"}}\", EscapeJson(id)));\n                }\n            }\n            catch (Exception ex)\n            {\n                SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":false,\\\"error\\\":\\\"{1}\\\"}}\", EscapeJson(id), EscapeJson(ex.Message)));\n            }\n        }\n\n        // Format of rectsRaw: \"x,y,w,h,cornerPref;x,y,w,h,cornerPref\"\n        static void SyncOverlays(IntPtr obsHwnd, bool interactive, string rectsRaw)\n        {\n            lock (SyncLock)\n            {\n                if (obsHwnd != IntPtr.Zero)\n                {\n                    OverlayObsidianHwnd = obsHwnd;\n                }\n\n                DesiredOverlayRects.Clear();\n                if (!string.IsNullOrEmpty(rectsRaw))\n                {\n                    string[] items = rectsRaw.Split(new char[] { ';' }, StringSplitOptions.RemoveEmptyEntries);\n                    for (int i = 0; i < items.Length && DesiredOverlayRects.Count < 4; i++)\n                    {\n                        string[] parts = items[i].Split(',');\n                        if (parts.Length >= 5)\n                        {\n                            int rx, ry, rw, rh, cp;\n                            if (int.TryParse(parts[0], out rx) &&\n                                int.TryParse(parts[1], out ry) &&\n                                int.TryParse(parts[2], out rw) &&\n                                int.TryParse(parts[3], out rh) &&\n                                int.TryParse(parts[4], out cp))\n                            {\n                                if (rw > 4 && rh > 4)\n                                {\n                                    DesiredOverlayRects.Add(new OverlayRectInfo\n                                    {\n                                        X = rx,\n                                        Y = ry,\n                                        Width = rw,\n                                        Height = rh,\n                                        CornerPref = cp\n                                    });\n                                }\n                            }\n                        }\n                    }\n                }\n\n                foreach (var kv in DockedWindows)\n                {\n                    var st = kv.Value;\n                    if (st.InputPassthrough != interactive)\n                    {\n                        st.InputPassthrough = interactive;\n                        ApplyExtendedStyle(st);\n                    }\n                }\n            }\n\n            RequestOverlayUiSync();\n        }\n\n        static void ApplyExtendedStyle(DockedWindowState state)\n        {\n            IntPtr hWnd = state.Hwnd;\n            if (!IsWindow(hWnd)) return;\n\n            int exStyle = state.OriginalExStyle;\n            if (state.Opacity < 100 || state.InputPassthrough)\n            {\n                exStyle |= WS_EX_LAYERED;\n                if (state.InputPassthrough)\n                {\n                    exStyle |= WS_EX_TRANSPARENT;\n                }\n                else\n                {\n                    exStyle &= ~WS_EX_TRANSPARENT;\n                }\n                SetWindowLong32(hWnd, GWL_EXSTYLE, exStyle);\n                byte alpha = (byte)Math.Max(50, Math.Min(255, (state.Opacity * 255) / 100));\n                SetLayeredWindowAttributes(hWnd, 0, alpha, LWA_ALPHA);\n            }\n            else\n            {\n                exStyle &= ~WS_EX_TRANSPARENT;\n                SetWindowLong32(hWnd, GWL_EXSTYLE, exStyle);\n                if ((exStyle & WS_EX_LAYERED) != 0)\n                {\n                    SetLayeredWindowAttributes(hWnd, 0, 255, LWA_ALPHA);\n                }\n            }\n        }\n\n        static IntPtr FindObsidianWindow(uint targetPid, uint targetPpid, string titleHint)\n        {\n            IntPtr exactMatch = IntPtr.Zero;\n            IntPtr pidMatch = IntPtr.Zero;\n            IntPtr fallbackMatch = IntPtr.Zero;\n\n            EnumWindows((hWnd, lParam) =>\n            {\n                if (!IsWindowVisible(hWnd)) return true;\n                string title = GetWindowTitle(hWnd);\n                if (string.IsNullOrEmpty(title)) return true;\n                string cls = GetWindowClass(hWnd);\n                if (cls != \"Chrome_WidgetWin_1\") return true;\n\n                uint pid;\n                GetWindowThreadProcessId(hWnd, out pid);\n\n                if (!string.IsNullOrEmpty(titleHint) && title.Equals(titleHint, StringComparison.OrdinalIgnoreCase))\n                {\n                    exactMatch = hWnd;\n                    return false;\n                }\n                if ((targetPpid != 0 && pid == targetPpid) || (targetPid != 0 && pid == targetPid))\n                {\n                    pidMatch = hWnd;\n                }\n                if (!string.IsNullOrEmpty(titleHint) && title.IndexOf(titleHint, StringComparison.OrdinalIgnoreCase) >= 0)\n                {\n                    if (exactMatch == IntPtr.Zero) exactMatch = hWnd;\n                }\n                if (title.IndexOf(\"Obsidian\", StringComparison.OrdinalIgnoreCase) >= 0)\n                {\n                    fallbackMatch = hWnd;\n                }\n                return true;\n            }, IntPtr.Zero);\n\n            if (exactMatch != IntPtr.Zero) return exactMatch;\n            if (pidMatch != IntPtr.Zero) return pidMatch;\n            return fallbackMatch;\n        }\n\n        class WinCandidate\n        {\n            public long Hwnd;\n            public string Title;\n            public string ProcessName;\n            public uint Pid;\n            public string ClassName;\n            public int Width;\n            public int Height;\n            public long Area;\n        }\n\n        static bool IsSingleMainWindowProcess(string procName)\n        {\n            if (string.IsNullOrEmpty(procName)) return false;\n            string p = procName.ToLowerInvariant();\n            return p.Contains(\"weixin\") || p.Contains(\"wechat\") || p.Contains(\"flclash\") || p.Contains(\"chatgpt\") || p == \"qq\" || p == \"tim\";\n        }\n\n        static string ListWindowsJson(IntPtr obsidianHwnd)\n        {\n            uint obsidianPid = 0;\n            if (obsidianHwnd != IntPtr.Zero)\n            {\n                GetWindowThreadProcessId(obsidianHwnd, out obsidianPid);\n            }\n            uint selfPid = (uint)Process.GetCurrentProcess().Id;\n\n            HashSet<uint> dockedSinglePids = new HashSet<uint>();\n            HashSet<long> dockedHwnds = new HashSet<long>();\n            lock (SyncLock)\n            {\n                foreach (var kv in DockedWindows)\n                {\n                    dockedHwnds.Add(kv.Key);\n                    if (kv.Value.ProcessId != 0)\n                    {\n                        string dProc = GetProcessNameSafe(kv.Value.ProcessId);\n                        if (IsSingleMainWindowProcess(dProc))\n                        {\n                            dockedSinglePids.Add(kv.Value.ProcessId);\n                        }\n                    }\n                }\n            }\n\n            Dictionary<string, WinCandidate> bestByGroup = new Dictionary<string, WinCandidate>();\n\n            EnumWindows((hWnd, lParam) =>\n            {\n                if (hWnd == obsidianHwnd) return true;\n                if (!IsWindowVisible(hWnd)) return true;\n                if (IsWindowCloaked(hWnd)) return true;\n                if (dockedHwnds.Contains(hWnd.ToInt64())) return true;\n\n                uint pid;\n                GetWindowThreadProcessId(hWnd, out pid);\n                if (pid == selfPid || (obsidianPid != 0 && pid == obsidianPid)) return true;\n                if (dockedSinglePids.Contains(pid)) return true;\n\n                int exStyle = GetWindowLong32(hWnd, GWL_EXSTYLE);\n                if ((exStyle & WS_EX_TOOLWINDOW) != 0 && (exStyle & WS_EX_APPWINDOW) == 0)\n                    return true;\n                if ((exStyle & WS_EX_NOACTIVATE) != 0 || (exStyle & WS_EX_TRANSPARENT) != 0)\n                    return true;\n\n                IntPtr owner = GetWindow(hWnd, 4); // GW_OWNER = 4\n                if (owner != IntPtr.Zero && (exStyle & WS_EX_APPWINDOW) == 0)\n                    return true;\n\n                string title = GetWindowTitle(hWnd);\n                if (string.IsNullOrWhiteSpace(title)) return true;\n\n                string cls = GetWindowClass(hWnd);\n                if (cls == \"Progman\" || cls == \"WorkerW\" || cls == \"Shell_TrayWnd\" ||\n                    cls == \"Windows.UI.Core.CoreWindow\" ||\n                    cls.IndexOf(\"Shadow\", StringComparison.OrdinalIgnoreCase) >= 0 ||\n                    cls.IndexOf(\"ToolTip\", StringComparison.OrdinalIgnoreCase) >= 0)\n                    return true;\n\n                RECT r;\n                GetWindowRect(hWnd, out r);\n                int w = r.Right - r.Left;\n                int h = r.Bottom - r.Top;\n\n                if (!IsIconic(hWnd) && (w < 240 || h < 180))\n                    return true;\n\n                string procName = GetProcessNameSafe(pid);\n                long area = (long)Math.Max(1, w) * Math.Max(1, h);\n\n                string groupKey = IsSingleMainWindowProcess(procName)\n                    ? (\"pid:\" + pid.ToString())\n                    : (\"hwnd:\" + hWnd.ToInt64().ToString());\n\n                WinCandidate existing;\n                if (!bestByGroup.TryGetValue(groupKey, out existing) || area > existing.Area)\n                {\n                    bestByGroup[groupKey] = new WinCandidate\n                    {\n                        Hwnd = hWnd.ToInt64(),\n                        Title = title,\n                        ProcessName = procName,\n                        Pid = pid,\n                        ClassName = cls,\n                        Width = w,\n                        Height = h,\n                        Area = area\n                    };\n                }\n                return true;\n            }, IntPtr.Zero);\n\n            List<WinCandidate> candidates = new List<WinCandidate>(bestByGroup.Values);\n            candidates.Sort((a, b) => b.Area.CompareTo(a.Area));\n\n            StringBuilder sb = new StringBuilder();\n            sb.Append(\"[\");\n            for (int i = 0; i < candidates.Count; i++)\n            {\n                var c = candidates[i];\n                if (i > 0) sb.Append(\",\");\n                sb.AppendFormat(\"{{\\\"hwnd\\\":\\\"{0}\\\",\\\"title\\\":\\\"{1}\\\",\\\"processName\\\":\\\"{2}\\\",\\\"pid\\\":{3},\\\"className\\\":\\\"{4}\\\",\\\"width\\\":{5},\\\"height\\\":{6}}}\",\n                    c.Hwnd, EscapeJson(c.Title), EscapeJson(c.ProcessName), c.Pid, EscapeJson(c.ClassName), c.Width, c.Height);\n            }\n            sb.Append(\"]\");\n            return sb.ToString();\n        }\n\n        static bool DockWindow(IntPtr targetHwnd, IntPtr obsidianHwnd, string mode, bool borderless, int opacity, int x, int y, int w, int h)\n        {\n            if (!IsWindow(targetHwnd) || !IsWindow(obsidianHwnd)) return false;\n\n            SetWindowRgn(targetHwnd, IntPtr.Zero, true);\n\n            uint targetPid;\n            GetWindowThreadProcessId(targetHwnd, out targetPid);\n\n            lock (SyncLock)\n            {\n                OverlayObsidianHwnd = obsidianHwnd;\n                long key = targetHwnd.ToInt64();\n                DockedWindowState state;\n                if (!DockedWindows.TryGetValue(key, out state))\n                {\n                    WINDOWPLACEMENT placement = new WINDOWPLACEMENT();\n                    placement.length = Marshal.SizeOf(typeof(WINDOWPLACEMENT));\n                    if (!GetWindowPlacement(targetHwnd, ref placement)) placement.length = 0;\n                    if (IsIconic(targetHwnd))\n                    {\n                        ShowWindow(targetHwnd, SW_RESTORE);\n                        Thread.Sleep(50);\n                    }\n                    bool zoomed = IsZoomed(targetHwnd);\n                    if (zoomed)\n                    {\n                        ShowWindow(targetHwnd, SW_RESTORE);\n                        Thread.Sleep(50);\n                    }\n\n                    RECT rect;\n                    GetWindowRect(targetHwnd, out rect);\n\n                    state = new DockedWindowState\n                    {\n                        Hwnd = targetHwnd,\n                        ObsidianHwnd = obsidianHwnd,\n                        ProcessId = targetPid,\n                        OriginalParent = GetParent(targetHwnd),\n                        OriginalOwner = GetWindowLongPtr(targetHwnd, GWLP_HWNDPARENT),\n                        OriginalStyle = GetWindowLong32(targetHwnd, GWL_STYLE),\n                        OriginalExStyle = GetWindowLong32(targetHwnd, GWL_EXSTYLE),\n                        OriginalRect = rect,\n                        WasMaximized = zoomed,\n                        Placement = placement,\n                        Mode = mode,\n                        Borderless = borderless,\n                        Opacity = Math.Max(20, Math.Min(100, opacity)),\n                        RelX = x,\n                        RelY = y,\n                        Width = Math.Max(100, w),\n                        Height = Math.Max(100, h),\n                        Visible = true,\n                        MinimizedByUser = false,\n                        InputPassthrough = false\n                    };\n                    DockedWindows[key] = state;\n                }\n                else\n                {\n                    state.ObsidianHwnd = obsidianHwnd;\n                    state.ProcessId = targetPid;\n                    state.Mode = mode;\n                    state.Borderless = borderless;\n                    state.Opacity = Math.Max(20, Math.Min(100, opacity));\n                    state.RelX = x;\n                    state.RelY = y;\n                    state.Width = Math.Max(100, w);\n                    state.Height = Math.Max(100, h);\n                    state.Visible = true;\n                    state.MinimizedByUser = false;\n                    state.InputPassthrough = false;\n                }\n\n                ApplyDockStyle(state);\n                ApplyWindowPosition(state, true);\n            }\n            return true;\n        }\n\n        static void ApplyDockStyle(DockedWindowState state)\n        {\n            IntPtr hWnd = state.Hwnd;\n            if (!IsWindow(hWnd)) return;\n\n            if (IsIconic(hWnd))\n            {\n                ShowWindow(hWnd, SW_RESTORE);\n            }\n\n            SetWindowRgn(hWnd, IntPtr.Zero, false);\n\n            int style = state.OriginalStyle;\n            if (state.Borderless)\n            {\n                style &= ~(WS_CAPTION | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU | WS_BORDER);\n            }\n\n            if (state.Mode == \"child\")\n            {\n                SetWindowLongPtr(hWnd, GWLP_HWNDPARENT, IntPtr.Zero);\n                style &= ~WS_POPUP;\n                style |= WS_CHILD | WS_CLIPSIBLINGS | WS_CLIPCHILDREN;\n                SetWindowLong32(hWnd, GWL_STYLE, style);\n                SetParent(hWnd, state.ObsidianHwnd);\n\n                uint targetTid, obsTid, dummy1, dummy2;\n                targetTid = GetWindowThreadProcessId(hWnd, out dummy1);\n                obsTid = GetWindowThreadProcessId(state.ObsidianHwnd, out dummy2);\n                if (targetTid != 0 && obsTid != 0 && targetTid != obsTid)\n                {\n                    if (!state.AttachedInput)\n                        state.AttachedInput = AttachThreadInput(targetTid, obsTid, true);\n                }\n            }\n            else\n            {\n                if ((GetWindowLong32(hWnd, GWL_STYLE) & WS_CHILD) != 0 && GetParent(hWnd) == state.ObsidianHwnd)\n                {\n                    DetachInput(state);\n                    SetParent(hWnd, IntPtr.Zero);\n                }\n                style &= ~WS_CHILD;\n                SetWindowLong32(hWnd, GWL_STYLE, style);\n                SetWindowLongPtr(hWnd, GWLP_HWNDPARENT, state.ObsidianHwnd);\n            }\n\n            ApplyExtendedStyle(state);\n\n            SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0,\n                SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);\n        }\n\n        // ApplicationFrameWindow can ignore GWLP_HWNDPARENT. A visible\n        // rectangle can then sit entirely behind its host without moving.\n        // Insert immediately above the host, never above an unrelated app.\n        static void EnsureAboveHost(DockedWindowState st)\n        {\n            IntPtr host = st.ObsidianHwnd;\n            if (!IsWindowVisible(host) || IsIconic(host) || !IsWindowVisible(st.Hwnd) ||\n                IsIconic(st.Hwnd) || GetWindow(st.Hwnd, GW_OWNER) == host) return;\n            bool behind = false;\n            EnumWindows((window, unused) => {\n                if (window == st.Hwnd) return false;\n                if (window != host) return true;\n                behind = true;\n                return false;\n            }, IntPtr.Zero);\n            if (!behind) return;\n            IntPtr previous = GetWindow(host, GW_HWNDPREV);\n            if (previous == st.Hwnd) return;\n            if (previous != IntPtr.Zero && (GetWindowLong32(previous, GWL_EXSTYLE) & WS_EX_TOPMOST) != 0)\n                previous = HWND_TOP;\n            SetWindowPos(st.Hwnd, previous, 0, 0, 0, 0,\n                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER);\n        }\n\n        static void ApplyWindowPosition(DockedWindowState state, bool forceFrameChanged)\n        {\n            if (!IsWindow(state.Hwnd) || !IsWindow(state.ObsidianHwnd)) return;\n\n            if (Drag != null && Drag.Source == state && state.Visible) return;\n            bool obsMinimized = IsIconic(state.ObsidianHwnd);\n            state.HiddenWithHost = obsMinimized && state.Visible;\n            if (!state.Visible || state.MinimizedByUser || obsMinimized || state.Width <= 20 || state.Height <= 20)\n            {\n                ShowWindow(state.Hwnd, SW_HIDE);\n                return;\n            }\n\n            if (IsIconic(state.Hwnd))\n            {\n                ShowWindow(state.Hwnd, SW_RESTORE);\n            }\n\n            int targetX = state.RelX;\n            int targetY = state.RelY;\n\n            if (state.Mode != \"child\")\n            {\n                SetWindowLongPtr(state.Hwnd, GWLP_HWNDPARENT, state.ObsidianHwnd);\n                POINT pt = new POINT { X = 0, Y = 0 };\n                ClientToScreen(state.ObsidianHwnd, ref pt);\n                targetX += pt.X;\n                targetY += pt.Y;\n            }\n\n            uint flags = SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_NOOWNERZORDER | SWP_NOSENDCHANGING;\n            if (forceFrameChanged) flags |= SWP_FRAMECHANGED;\n\n            SetWindowPos(state.Hwnd, HWND_TOP, targetX, targetY, state.Width, state.Height, flags);\n            MoveWindow(state.Hwnd, targetX, targetY, state.Width, state.Height, true);\n            if (state.Mode != \"child\") EnsureAboveHost(state);\n        }\n\n        static void UpdateDockedRect(long hwndVal, int x, int y, int w, int h, bool visible, bool clearMinimized)\n        {\n            lock (SyncLock)\n            {\n                DockedWindowState state;\n                if (DockedWindows.TryGetValue(hwndVal, out state))\n                {\n                    state.RelX = x;\n                    state.RelY = y;\n                    state.Width = w;\n                    state.Height = h;\n                    state.Visible = visible;\n                    if (clearMinimized) state.MinimizedByUser = false;\n                    ApplyWindowPosition(state, false);\n                }\n            }\n        }\n\n        static void RestoreMinimizedDockedWindow(long hwndVal)\n        {\n            lock (SyncLock)\n            {\n                DockedWindowState state;\n                if (DockedWindows.TryGetValue(hwndVal, out state))\n                {\n                    state.MinimizedByUser = false;\n                    state.Visible = true;\n                    if (IsIconic(state.Hwnd))\n                    {\n                        ShowWindow(state.Hwnd, SW_RESTORE);\n                    }\n                    ApplyDockStyle(state);\n                    ApplyWindowPosition(state, true);\n                }\n            }\n        }\n\n        static void UpdateDockedStyle(long hwndVal, string mode, bool borderless, int opacity)\n        {\n            lock (SyncLock)\n            {\n                DockedWindowState state;\n                if (DockedWindows.TryGetValue(hwndVal, out state))\n                {\n                    if (!string.IsNullOrEmpty(mode)) state.Mode = mode;\n                    state.Borderless = borderless;\n                    if (opacity > 0) state.Opacity = Math.Max(20, Math.Min(100, opacity));\n                    ApplyDockStyle(state);\n                    ApplyWindowPosition(state, true);\n                }\n            }\n        }\n\n        static void UndockWindow(long hwndVal)\n        {\n            lock (SyncLock)\n            {\n                DockedWindowState state;\n                if (DockedWindows.TryGetValue(hwndVal, out state))\n                {\n                    DockedWindows.Remove(hwndVal);\n                    RestoreWindowState(state);\n                }\n            }\n        }\n\n        static void UndockAll()\n        {\n            lock (SyncLock)\n            {\n                foreach (var kv in DockedWindows)\n                {\n                    RestoreWindowState(kv.Value);\n                }\n                DockedWindows.Clear();\n            }\n        }\n\n        static void DetachInput(DockedWindowState state)\n        {\n            if (!state.AttachedInput) return;\n            uint dummy;\n            uint targetTid = GetWindowThreadProcessId(state.Hwnd, out dummy);\n            uint obsTid = GetWindowThreadProcessId(state.ObsidianHwnd, out dummy);\n            if (targetTid != 0 && obsTid != 0 && targetTid != obsTid)\n                AttachThreadInput(targetTid, obsTid, false);\n            state.AttachedInput = false;\n        }\n\n        static void RestoreDockFrame(DockedWindowState state)\n        {\n            IntPtr hWnd = state.Hwnd;\n            DetachInput(state);\n            // An overlay is an owned top-level window, not a child. SetParent\n            // can send WM_SHOWWINDOW(FALSE) even when passed a null parent.\n            if ((GetWindowLong32(hWnd, GWL_STYLE) & WS_CHILD) != 0)\n                SetParent(hWnd, state.OriginalParent);\n            if (GetWindowLongPtr(hWnd, GWLP_HWNDPARENT) != state.OriginalOwner)\n                SetWindowLongPtr(hWnd, GWLP_HWNDPARENT, state.OriginalOwner);\n            if (GetWindowLong32(hWnd, GWL_STYLE) != state.OriginalStyle)\n                SetWindowLong32(hWnd, GWL_STYLE, state.OriginalStyle);\n            if (GetWindowLong32(hWnd, GWL_EXSTYLE) != state.OriginalExStyle)\n                SetWindowLong32(hWnd, GWL_EXSTYLE, state.OriginalExStyle);\n            if ((state.OriginalExStyle & WS_EX_LAYERED) != 0 && (state.InputPassthrough || state.Opacity < 100))\n                SetLayeredWindowAttributes(hWnd, 0, 255, LWA_ALPHA);\n        }\n\n        static void RestoreWindowState(DockedWindowState state)\n        {\n            IntPtr hWnd = state.Hwnd;\n            if (!IsWindow(hWnd)) return;\n            if (IsIconic(hWnd)) ShowWindow(hWnd, SW_RESTORE);\n            RestoreDockFrame(state);\n\n            if (state.Placement.length != 0)\n            {\n                SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0,\n                    SWP_NOZORDER | SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);\n                if (SetWindowPlacement(hWnd, ref state.Placement))\n                {\n                    // A successful placement can leave a formerly owned window hidden.\n                    // Preserve the saved show state, including maximized and minimized.\n                    if (!IsWindowVisible(hWnd))\n                        ShowWindow(hWnd, state.Placement.showCmd == SW_HIDE ? SW_SHOWNOACTIVATE : state.Placement.showCmd);\n                    return;\n                }\n            }\n\n            int w = Math.Max(300, state.OriginalRect.Right - state.OriginalRect.Left);\n            int h = Math.Max(200, state.OriginalRect.Bottom - state.OriginalRect.Top);\n\n            SetWindowPos(hWnd, IntPtr.Zero, state.OriginalRect.Left, state.OriginalRect.Top, w, h,\n                SWP_NOZORDER | SWP_FRAMECHANGED | SWP_SHOWWINDOW);\n            ShowWindow(hWnd, state.WasMaximized ? 3 : SW_SHOWNORMAL);\n        }\n\n        static void RunPickWindow(string reqId, IntPtr obsidianHwnd)\n        {\n            IsPicking = true;\n            while (IsPicking && (GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0)\n            {\n                Thread.Sleep(20);\n            }\n\n            IntPtr lastHover = IntPtr.Zero;\n            while (IsPicking && IsRunning)\n            {\n                if ((GetAsyncKeyState(VK_ESCAPE) & 0x8000) != 0)\n                {\n                    IsPicking = false;\n                    SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":false,\\\"cancelled\\\":true}}\", EscapeJson(reqId)));\n                    return;\n                }\n\n                POINT pt;\n                if (GetCursorPos(out pt))\n                {\n                    IntPtr hWnd = WindowFromPoint(pt);\n                    IntPtr root = GetAncestor(hWnd, GA_ROOT);\n                    if (root != IntPtr.Zero && root != lastHover)\n                    {\n                        lastHover = root;\n                        string hoverTitle = GetWindowTitle(root);\n                        uint hoverPid;\n                        GetWindowThreadProcessId(root, out hoverPid);\n                        string hoverProc = GetProcessNameSafe(hoverPid);\n                        SendJson(string.Format(\"{{\\\"event\\\":\\\"pick_hover\\\",\\\"hwnd\\\":\\\"{0}\\\",\\\"title\\\":\\\"{1}\\\",\\\"processName\\\":\\\"{2}\\\"}}\",\n                            root.ToInt64(), EscapeJson(hoverTitle), EscapeJson(hoverProc)));\n                    }\n\n                    if ((GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0)\n                    {\n                        IsPicking = false;\n                        if (root != IntPtr.Zero && root != obsidianHwnd)\n                        {\n                            string title = GetWindowTitle(root);\n                            uint pid;\n                            GetWindowThreadProcessId(root, out pid);\n                            string proc = GetProcessNameSafe(pid);\n                            SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":true,\\\"hwnd\\\":\\\"{1}\\\",\\\"title\\\":\\\"{2}\\\",\\\"processName\\\":\\\"{3}\\\"}}\",\n                                EscapeJson(reqId), root.ToInt64(), EscapeJson(title), EscapeJson(proc)));\n                        }\n                        else\n                        {\n                            SendJson(string.Format(\"{{\\\"id\\\":\\\"{0}\\\",\\\"ok\\\":false,\\\"cancelled\\\":true,\\\"reason\\\":\\\"Clicked Obsidian itself\\\"}}\", EscapeJson(reqId)));\n                        }\n                        return;\n                    }\n                }\n                Thread.Sleep(25);\n            }\n        }\n\n        [DllImport(\"user32.dll\")]\n        static extern bool SetProcessDpiAwarenessContext(IntPtr context);\n\n        [DllImport(\"user32.dll\")]\n        static extern IntPtr MonitorFromPoint(POINT point, uint flags);\n\n        [StructLayout(LayoutKind.Sequential)]\n        struct MonitorInfo\n        {\n            public int size;\n            public RECT bounds, work;\n            public uint flags;\n        }\n\n        [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)]\n        static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);\n\n        [DllImport(\"user32.dll\")]\n        static extern IntPtr SendMessageTimeout(IntPtr hwnd, uint msg, IntPtr wParam,\n            IntPtr lParam, uint flags, uint timeout, out IntPtr result);\n\n        static bool IsCaption(IntPtr hwnd, POINT p)\n        {\n            IntPtr result;\n            int packed = (p.X & 0xffff) | (p.Y << 16);\n            return SendMessageTimeout(hwnd, WM_NCHITTEST, IntPtr.Zero, new IntPtr(packed),\n                2, 35, out result) != IntPtr.Zero && result.ToInt64() == 2; // HTCAPTION\n        }\n\n        class WindowDrag\n        {\n            public IntPtr Hwnd;\n            public POINT Start;\n            public RECT Initial;\n            public DockedWindowState Source;\n            public bool Moved, Maximized, Ready;\n            public string Hover;\n        }\n\n        static WindowDrag Drag;\n        static bool WasDown;\n        static bool AllowDragOut = true;\n\n        static bool Contains(RECT r, POINT p)\n        {\n            return p.X >= r.Left && p.X < r.Right && p.Y >= r.Top && p.Y < r.Bottom;\n        }\n\n        static RECT PaneBounds(IntPtr host, int x, int y, int w, int h)\n        {\n            POINT origin = new POINT();\n            ClientToScreen(host, ref origin);\n            return new RECT { Left = origin.X + x, Top = origin.Y + y,\n                Right = origin.X + x + w, Bottom = origin.Y + y + h };\n        }\n\n        static string DropZone(POINT pt)\n        {\n            foreach (var zone in DragZones.Values)\n            {\n                IntPtr host = zone.ObsidianHwnd;\n                if (!IsWindowVisible(host) || IsIconic(host) || IsWindowCloaked(host)) continue;\n                if (Contains(PaneBounds(host, zone.RelX, zone.RelY, zone.Width, zone.Height), pt))\n                    return zone.ViewId;\n            }\n            return null;\n        }\n\n        static RECT DropBounds(RECT original, RECT work, POINT p)\n        {\n            int width = Math.Min(Math.Max(1, original.Right - original.Left), work.Right - work.Left);\n            int height = Math.Min(Math.Max(1, original.Bottom - original.Top), work.Bottom - work.Top);\n            int left = Math.Max(work.Left, Math.Min(p.X - width / 2, work.Right - width));\n            int top = Math.Max(work.Top, Math.Min(p.Y - 16, work.Bottom - height));\n            return new RECT { Left = left, Top = top, Right = left + width, Bottom = top + height };\n        }\n\n        // Electron owns pointer capture for the grip. Its release coordinates\n        // are physical pixels relative to the Obsidian client, not screen pixels.\n        static bool ReleaseGrip(long key, int x, int y, int gripHeight)\n        {\n            DockedWindowState st;\n            uint pid;\n            if (!AllowDragOut || IsPicking || !DockedWindows.TryGetValue(key, out st) ||\n                !st.Visible || st.MinimizedByUser || IsIconic(st.ObsidianHwnd) ||\n                !IsWindowVisible(st.Hwnd) || !IsWindowVisible(st.ObsidianHwnd) ||\n                GetWindowThreadProcessId(st.Hwnd, out pid) == 0 || pid != st.ProcessId) return false;\n            if (x >= st.RelX && x < st.RelX + st.Width &&\n                y >= st.RelY - Math.Max(0, gripHeight) && y < st.RelY + st.Height) return false;\n            POINT point = new POINT { X = x, Y = y };\n            if (!ClientToScreen(st.ObsidianHwnd, ref point)) return false;\n            // Don't start a synchronous cross-process style change on a busy\n            // UI thread. Leave ownership and the panel intact for a later retry.\n            IntPtr ignored;\n            if (SendMessageTimeout(st.Hwnd, 0, IntPtr.Zero, IntPtr.Zero, 2, 180, out ignored) == IntPtr.Zero)\n                return false;\n            return ReleaseAt(st, point);\n        }\n\n        static bool ReleaseAt(DockedWindowState st, POINT p)\n        {\n            // A drag has one destination. Do not apply the previous placement\n            // (including its minimized/maximized state) on the way there.\n            MonitorInfo info = new MonitorInfo { size = Marshal.SizeOf(typeof(MonitorInfo)) };\n            RECT r = st.OriginalRect;\n            if (GetMonitorInfo(MonitorFromPoint(p, 2), ref info))\n                r = DropBounds(st.OriginalRect, info.work, p);\n\n            if (IsIconic(st.Hwnd) || IsZoomed(st.Hwnd)) ShowWindow(st.Hwnd, SW_RESTORE);\n            IntPtr foreground = GetForegroundWindow();\n            bool userDrop = foreground == st.ObsidianHwnd || foreground == st.Hwnd;\n            RestoreDockFrame(st);\n            bool positioned = SetWindowPos(st.Hwnd, HWND_TOP, r.Left, r.Top, r.Right - r.Left, r.Bottom - r.Top,\n                SWP_SHOWWINDOW | SWP_NOOWNERZORDER | SWP_FRAMECHANGED | (userDrop ? 0u : SWP_NOACTIVATE));\n            if (!positioned || !IsWindowVisible(st.Hwnd) || IsIconic(st.Hwnd) ||\n                GetWindowLongPtr(st.Hwnd, GWLP_HWNDPARENT) == st.ObsidianHwnd)\n            {\n                // Do not report a successful release or forget a live window on failure.\n                if (IsWindow(st.Hwnd))\n                {\n                    ApplyDockStyle(st);\n                    ApplyWindowPosition(st, true);\n                }\n                return false;\n            }\n            DockedWindows.Remove(st.Hwnd.ToInt64());\n            // One foreground request per explicit drop, never from a timer.\n            if (userDrop && GetForegroundWindow() == st.ObsidianHwnd)\n                SetForegroundWindow(st.Hwnd);\n            EnsureAboveHost(st);\n            SendJson(string.Format(\"{{\\\"event\\\":\\\"drag_released\\\",\\\"hwnd\\\":\\\"{0}\\\"}}\", st.Hwnd.ToInt64()));\n            return true;\n        }\n\n        static void SetHover(WindowDrag drag, string view)\n        {\n            if (drag.Hover == view) return;\n            drag.Hover = view;\n            SendJson(string.Format(\"{{\\\"event\\\":\\\"drag_hover\\\",\\\"viewId\\\":\\\"{0}\\\",\\\"inside\\\":{1},\\\"hwnd\\\":\\\"{2}\\\",\\\"title\\\":\\\"{3}\\\"}}\",\n                EscapeJson(view ?? \"\"), view != null ? \"true\" : \"false\", drag.Hwnd.ToInt64(),\n                EscapeJson(view == null ? \"\" : GetWindowTitle(drag.Hwnd))));\n        }\n\n        static void SetReady(WindowDrag drag, bool ready)\n        {\n            if (drag.Ready == ready) return;\n            drag.Ready = ready;\n            SendJson(string.Format(\"{{\\\"event\\\":\\\"drag_out_ready\\\",\\\"hwnd\\\":\\\"{0}\\\",\\\"ready\\\":{1}}}\",\n                drag.Hwnd.ToInt64(), ready ? \"true\" : \"false\"));\n        }\n\n        static void BeginDrag(POINT p)\n        {\n            IntPtr hit = WindowFromPoint(p);\n            IntPtr root = GetAncestor(hit, GA_ROOT);\n            if (root == IntPtr.Zero) return;\n            if (AllowDragOut)\n            {\n                foreach (var st in DockedWindows.Values)\n                {\n                    if (!st.Visible || st.MinimizedByUser || st.Borderless || !IsWindowVisible(st.Hwnd)) continue;\n                    if (root != st.Hwnd && hit != st.Hwnd && !IsChild(st.Hwnd, hit)) continue;\n                    RECT rect;\n                    if (!GetWindowRect(st.Hwnd, out rect) || !Contains(rect, p) || !IsCaption(st.Hwnd, p)) continue;\n                    Drag = new WindowDrag { Hwnd = st.Hwnd, Source = st, Initial = rect, Start = p };\n                    return;\n                }\n            }\n            if (DragZones.Count == 0 || DockedWindows.ContainsKey(root.ToInt64())) return;\n            // Ignore desktop icons, taskbar and background windows when a different app moves.\n            if (root != GetForegroundWindow() && !IsCaption(root, p)) return;\n            foreach (var zone in DragZones.Values) if (root == zone.ObsidianHwnd) return;\n            RECT initial;\n            if (!GetWindowRect(root, out initial) || String.IsNullOrWhiteSpace(GetWindowTitle(root))) return;\n            Drag = new WindowDrag { Hwnd = root, Initial = initial, Start = p, Maximized = IsZoomed(root) };\n        }\n\n        [DllImport(\"user32.dll\")]\n        static extern bool IsChild(IntPtr parent, IntPtr child);\n\n        static bool CurrentSource(WindowDrag drag)\n        {\n            DockedWindowState st;\n            uint pid;\n            return DockedWindows.TryGetValue(drag.Hwnd.ToInt64(), out st) && st == drag.Source &&\n                GetWindowThreadProcessId(st.Hwnd, out pid) != 0 && pid == st.ProcessId;\n        }\n\n        // Sampled under SyncLock. Recheck the actual release point, never trust the last hover.\n        static void TrackDrag(bool down, bool escape, POINT p)\n        {\n            bool pressed = down && !WasDown;\n            WasDown = down;\n            if (pressed && Drag == null && !IsPicking && !escape) BeginDrag(p);\n            WindowDrag drag = Drag;\n            if (drag == null) return;\n            bool cancel = escape || IsPicking || !IsWindow(drag.Hwnd);\n            bool travelled = Math.Abs(p.X - drag.Start.X) >= 8 || Math.Abs(p.Y - drag.Start.Y) >= 8;\n            if (drag.Source != null)\n            {\n                var st = drag.Source;\n                bool valid = CurrentSource(drag);\n                cancel |= !valid || !AllowDragOut || !st.Visible || st.MinimizedByUser || IsIconic(st.ObsidianHwnd);\n                RECT host;\n                bool outside = GetWindowRect(st.ObsidianHwnd, out host) && !Contains(host, p);\n                bool release = !cancel && outside && travelled;\n                if (down && !cancel) { SetReady(drag, release); return; }\n                Drag = null;\n                SetReady(drag, false);\n                if (release) ReleaseAt(st, p);\n                else if (valid) ApplyWindowPosition(st, true);\n                return;\n            }\n\n            RECT now;\n            if (!cancel && travelled && GetWindowRect(drag.Hwnd, out now))\n            {\n                bool translated = Math.Abs(now.Left - drag.Initial.Left) >= 5 || Math.Abs(now.Top - drag.Initial.Top) >= 5;\n                bool sameSize = now.Right - now.Left == drag.Initial.Right - drag.Initial.Left &&\n                    now.Bottom - now.Top == drag.Initial.Bottom - drag.Initial.Top;\n                if (translated && (sameSize || drag.Maximized)) drag.Moved = true;\n            }\n            string zone = !cancel && drag.Moved && travelled ? DropZone(p) : null;\n            if (down && !cancel) { SetHover(drag, zone); return; }\n            Drag = null;\n            SetHover(drag, null);\n            if (zone == null || IsIconic(drag.Hwnd) || !IsWindowVisible(drag.Hwnd)) return;\n            uint pid;\n            GetWindowThreadProcessId(drag.Hwnd, out pid);\n            SendJson(string.Format(\"{{\\\"event\\\":\\\"drag_dropped\\\",\\\"viewId\\\":\\\"{0}\\\",\\\"hwnd\\\":\\\"{1}\\\",\\\"title\\\":\\\"{2}\\\",\\\"processName\\\":\\\"{3}\\\"}}\",\n                EscapeJson(zone), drag.Hwnd.ToInt64(), EscapeJson(GetWindowTitle(drag.Hwnd)), EscapeJson(GetProcessNameSafe(pid))));\n        }\n\n\n        static void SyncLoop()\n        {\n            while (IsRunning)\n            {\n                try\n                {\n                    lock (SyncLock)\n                    {\n                        POINT cursor;\n                        if ((Drag != null || DockedWindows.Count > 0 || DragZones.Count > 0) && GetCursorPos(out cursor))\n                            TrackDrag((GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0,\n                                (GetAsyncKeyState(VK_ESCAPE) & 0x8000) != 0, cursor);\n                        if (DockedWindows.Count > 0)\n                        {\n                            List<long> deadKeys = null;\n                            foreach (var kv in DockedWindows)\n                            {\n                                var st = kv.Value;\n                                if (!IsWindow(st.Hwnd))\n                                {\n                                    if (deadKeys == null) deadKeys = new List<long>();\n                                    deadKeys.Add(kv.Key);\n                                    continue;\n                                }\n\n                                if (IsIconic(st.Hwnd) && !IsIconic(st.ObsidianHwnd))\n                                {\n                                    if (IsWindowVisible(st.Hwnd)) ShowWindow(st.Hwnd, SW_HIDE);\n                                    if (!st.MinimizedByUser)\n                                    {\n                                        st.MinimizedByUser = true;\n                                        SendJson(string.Format(\"{{\\\"event\\\":\\\"window_minimized\\\",\\\"hwnd\\\":\\\"{0}\\\"}}\", kv.Key));\n                                    }\n                                    continue;\n                                }\n\n                                if (st.MinimizedByUser)\n                                {\n                                    if (IsWindowVisible(st.Hwnd)) ShowWindow(st.Hwnd, SW_HIDE);\n                                    continue;\n                                }\n\n                                if (Drag != null && Drag.Source == st) continue;\n                                if (st.Mode != \"child\" && st.Visible && IsWindow(st.ObsidianHwnd))\n                                {\n                                    if (IsIconic(st.ObsidianHwnd))\n                                    {\n                                        st.HiddenWithHost = true;\n                                        if (IsWindowVisible(st.Hwnd)) ShowWindow(st.Hwnd, SW_HIDE);\n                                    }\n                                    else\n                                    {\n                                        if (st.HiddenWithHost)\n                                        {\n                                            ApplyWindowPosition(st, false);\n                                            continue;\n                                        }\n                                        // A click on the grip can raise the host without changing\n                                        // either rectangle. Only inspect unowned overlays periodically.\n                                        int now = Environment.TickCount;\n                                        if (unchecked((uint)(now - st.LastOrderCheck)) >= 140)\n                                        {\n                                            st.LastOrderCheck = now;\n                                            EnsureAboveHost(st);\n                                        }\n                                        POINT pt = new POINT { X = 0, Y = 0 };\n                                        ClientToScreen(st.ObsidianHwnd, ref pt);\n                                        RECT curRect;\n                                        GetWindowRect(st.Hwnd, out curRect);\n                                        int expectedX = pt.X + st.RelX;\n                                        int expectedY = pt.Y + st.RelY;\n                                        int curW = curRect.Right - curRect.Left;\n                                        int curH = curRect.Bottom - curRect.Top;\n\n                                        if (Math.Abs(curRect.Left - expectedX) > 1 ||\n                                            Math.Abs(curRect.Top - expectedY) > 1 ||\n                                            Math.Abs(curW - st.Width) > 1 ||\n                                            Math.Abs(curH - st.Height) > 1)\n                                        {\n                                            SetWindowPos(st.Hwnd, IntPtr.Zero, expectedX, expectedY, st.Width, st.Height,\n                                                SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_NOOWNERZORDER | SWP_NOSENDCHANGING);\n                                        }\n                                    }\n                                }\n                            }\n\n                            if (deadKeys != null)\n                            {\n                                foreach (long k in deadKeys)\n                                {\n                                    DockedWindows.Remove(k);\n                                    SendJson(string.Format(\"{{\\\"event\\\":\\\"window_closed\\\",\\\"hwnd\\\":\\\"{0}\\\"}}\", k));\n                                }\n                            }\n                        }\n                    }\n                }\n                catch { }\n\n                Thread.Sleep(16);\n            }\n        }\n    }\n}\n";
