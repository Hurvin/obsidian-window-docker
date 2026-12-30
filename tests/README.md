# Regression checks

[简体中文逐项测试清单](manual-zh.md)

Run these from the repository root on Windows. None of the tests need an existing vault.

- `node --test tests/launcher.test.js` checks the launcher, localization, grouping, ordering, view events, geometry, workspace matching, deferred views, backups, startup, storage failures and the embedded C# source.
- `node tests/ui-smoke.cjs` needs Chrome and playwright-core. It runs Chromium with a small Obsidian DOM adapter and fixture data.
- Compile the native helper and run the Windows checks with Python 3 and Tk.

```powershell
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /nowarn:1668 /optimize+ /target:exe /reference:System.Drawing.dll /out:Win32Helper-2.0.3.exe Win32Helper.cs
python tests/windows-smoke.py
```

The Windows suite creates temporary host and target windows. Run it on an unobstructed desktop. It feeds deterministic pointer samples into the same drag logic while exercising real HWNDs. It does not inject mouse events. The negative monitor test uses synthetic work-area bounds.

The suite compiles a WinForms sidebar fixture that records hide and minimize notifications during a drop. It temporarily blocks its own UI thread to check that a refused release preserves the dock and a retry works. With PyQt5 installed in the test environment, the same visibility checks also run against a separate Qt 5 window. Neither test touches a real messaging app.

The Windows suite also runs `workspace-native.cjs` with Node.js. It compiles the embedded helper in a temporary folder, switches between fixture layouts and checks that the same real target HWND is released, reused and restored. The workspace adapter substitutes for Obsidian layout I/O.

For an in-app check, save a split note and two documents from the same app, switch to a second layout, then restore the first. Check the sidebar, split proportions, deferred tabs, and the previous-layout action. Close one program and reopen the vault with startup restoration enabled. The missing program should remain closed until explicitly started.

### Calculator and ribbon regression

With a dedicated test Calculator in a right sidebar, cancel a grip drag by returning inside, then repeat with Escape. Minimize the app and restore from the tab list. Collapse and reopen the sidebar and reveal the hidden app from the vertical list. Restore the layout and reuse the pinned app. In each case check that the original frame is visible above the host without clicking its taskbar icon. Check visual stacking separately from keyboard focus after a drop. Repeat shortcut rename, reorder and deletion, then trigger a ribbon refresh and check for stale icons.

### Vertical tabs and focus mode

The Node suite covers upgrades, unavailable sidebars, duplicate and deferred tabs, collapse visibility, workspace capture, focus restoration and unload. The Chromium suite exercises four languages, narrow panels, keyboard search, pin events, minimized windows, close actions and pointer behavior.

In an isolated Obsidian vault with the default theme, start with two notes. Save a workspace before enabling vertical tabs, then open an external pane, enable vertical tabs, resize the divider and save another workspace. Switch between them. Expect one navigation panel, unchanged notes, a working file explorer and visible window controls. Pin and unpin a note, then check that its close action disappears and returns.

Dock a disposable test window. Enter focus mode and verify the app resizes when the sidebar collapses. Reveal it at the left edge. Check typing, dragging, pinning and switching between notes and the app. Exit focus mode and verify the original sidebar state and app dimensions. Close the app tab from the panel and verify that the same window is still running on the desktop. Disable the plugin during focus mode and check for restored headers, an unchanged file explorer and no orphaned navigation pane.

Before publishing, also check physical mouse capture in Obsidian on a mixed-DPI setup. Drag into two adjacent panes, cancel with Esc, return inside before dropping, then undock onto a second monitor. Repeat with a borderless app, disabled drag options, and a maximized host.
