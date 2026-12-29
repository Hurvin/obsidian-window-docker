# Regression checks

Run these from the repository root on Windows. None of the tests need an existing vault.

- `node --test tests/launcher.test.js` checks the launcher, localization, grouping, ordering, view events, geometry and the embedded C# source.
- `node tests/ui-smoke.cjs` needs Chrome and playwright-core. It runs Chromium with a small Obsidian DOM adapter and fixture data.
- Compile the native helper and run the Windows checks with Python 3 and Tk.

```powershell
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /nowarn:1668 /optimize+ /target:exe /reference:System.Drawing.dll /out:Win32Helper-1.3.0.exe Win32Helper.cs
python tests/windows-smoke.py
```

The Windows suite creates two temporary windows. Run it on an unobstructed desktop. It feeds deterministic pointer samples into the same drag logic while exercising real HWNDs. It does not inject mouse events. The negative monitor test uses synthetic work-area bounds.

Before publishing, also check physical mouse capture in Obsidian on a mixed-DPI setup. Drag into two adjacent panes, cancel with Esc, return inside before dropping, then undock onto a second monitor. Repeat with a borderless app, disabled drag options, and a maximized host.
