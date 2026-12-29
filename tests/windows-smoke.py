"""Windows smoke test. Only manipulate the two test windows created here."""
import ctypes as ct
from ctypes import wintypes as wt
import json
from pathlib import Path
import subprocess
import sys
import time

user = ct.windll.user32
user.SetProcessDPIAware()
root = Path(__file__).resolve().parents[1]
helper = root / "Win32Helper-1.2.0.exe"
if sys.argv[1:]:
    import tkinter as tk
    win = tk.Tk()
    win.title(sys.argv[1])
    win.geometry("420x290+90+100")
    win.update()
    print(int(win.frame(), 0), flush=True)
    win.after(30000, win.destroy)
    win.mainloop()
    sys.exit()

def rect(hwnd):
    box = wt.RECT()
    assert user.GetWindowRect(hwnd, ct.byref(box))
    return (box.left, box.top, box.right, box.bottom)

def send(cmd, **args):
    proc.stdin.write(json.dumps(dict(id="1", cmd=cmd, **args)) + "\n")
    proc.stdin.flush()
    while True:
        line = proc.stdout.readline()
        assert line, "helper exited"
        data = json.loads(line.lstrip("\ufeff"))
        if data.get("id") == "1":
            assert data["ok"], data
            return data

children = []
try:
    for title in ["Window Docker test host", "Window Docker test target"]:
        children.append(subprocess.Popen([sys.executable, __file__, title],
                                         stdout=subprocess.PIPE, text=True))
    host, target = [int(p.stdout.readline()) for p in children]
    proc = subprocess.Popen([helper], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            text=True, encoding="utf-8")
    children.append(proc)
    apps = send("installed_apps")["apps"]
    paths = [a["path"].lower() for a in apps]
    assert len(set(paths)) == len(paths)
    assert all(Path(f).is_absolute() and f.endswith(".exe") and not f.startswith("\\") for f in paths)
    assert all(a["label"] and a["processName"] for a in apps)
    print("PASS desktop catalog:", len(apps), "unique EXEs")
    exe = send("window_path", hwnd=str(target))["path"]
    assert Path(exe).samefile(sys.executable), exe
    assert send("file_icon", path=exe)["png"].startswith("iVBOR")
    windows = send("list_windows", obsidianHwnd=str(host))["windows"]
    assert any(w["hwnd"] == str(target) for w in windows)
    print("PASS executable path, PNG icon, window enumeration")
    for mode in ["overlay", "child"]:
        for state in [1, 3, 2]:
            user.ShowWindow(target, 9)
            time.sleep(.15)
            normal = rect(target)
            user.ShowWindow(target, state)
            time.sleep(.2)
            before = rect(target)
            send("dock", hwnd=str(target), obsidianHwnd=str(host), mode=mode,
                 x=20, y=20, width=320, height=200, borderless=True)
            time.sleep(.2)
            assert rect(target) != before
            send("undock" if state != 2 else "undock_all", hwnd=str(target))
            time.sleep(.2)
            assert user.IsWindowVisible(target)
            assert bool(user.IsZoomed(target)) == (state == 3)
            assert bool(user.IsIconic(target)) == (state == 2)
            user.ShowWindow(target, 9)
            time.sleep(.2)
            assert rect(target) == normal, (rect(target), normal)
            print("PASS", mode, state)
finally:
    for child in reversed(children):
        if child.poll() is None:
            child.terminate()
        child.wait()
