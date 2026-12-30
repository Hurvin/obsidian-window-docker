using System;
using System.Threading;

namespace ObsidianWindowDocker
{
    // Built separately by windows-smoke.py. Supplies deterministic samples without moving the mouse.
    class DragChecks
    {
        static void Main(string[] args)
        {
            Program.VerifyDrag(new IntPtr(long.Parse(args[0])), new IntPtr(long.Parse(args[1])));
        }
    }

    partial class Program
    {
        static void Check(bool ok, string message)
        {
            if (!ok) throw new Exception(message);
            Console.WriteLine("PASS " + message);
        }

        static POINT At(int x, int y) { return new POINT { X = x, Y = y }; }

        public static void VerifyDrag(IntPtr host, IntPtr target)
        {
            SetProcessDPIAware();
            Check(GetWindowTitle(host) == "Window Docker test host" &&
                GetWindowTitle(target) == "Window Docker test target", "isolated test handles");
            long id = target.ToInt64();
            RECT work = new RECT { Left = -1920, Top = -200, Right = 0, Bottom = 840 };
            RECT large = new RECT { Left = 20, Top = 30, Right = 2550, Bottom = 1820 };
            RECT fitted = DropBounds(large, work, At(-1880, 810));
            Check(fitted.Left == -1920 && fitted.Top == -200 && fitted.Right == 0 &&
                fitted.Bottom == 840, "negative monitor coordinates and oversized window");
            SetWindowPos(host, HWND_TOP, 40, 40, 560, 415, SWP_SHOWWINDOW);
            SetWindowPos(target, HWND_TOP, 610, 100, 350, 250, SWP_SHOWWINDOW);
            Thread.Sleep(120);
            DragZones["a"] = new DragZoneInfo { ViewId = "a", ObsidianHwnd = host, Width = 230, Height = 325 };
            DragZones["b"] = new DragZoneInfo { ViewId = "b", ObsidianHwnd = host, RelX = 230, Width = 230, Height = 325 };
            POINT a = At(140, 150), b = At(350, 150), outside = At(720, 260);
            Check(DropZone(a) == "a" && DropZone(b) == "b" && DropZone(outside) == null, "adjacent pane hit testing");
            TrackDrag(true, false, At(715, 117));
            Check(Drag != null && Drag.Hwnd == target, "native press identifies intended test window");
            SetWindowPos(target, HWND_TOP, 50, 135, 350, 250, SWP_SHOWWINDOW);
            TrackDrag(true, false, a);
            Check(Drag.Hover == "a", "drag-in hover");
            TrackDrag(false, false, b);
            Check(Drag == null, "release resamples destination pane");
            TrackDrag(true, false, At(160, 151));
            SetWindowPos(target, HWND_TOP, 115, 145, 350, 250, SWP_SHOWWINDOW);
            TrackDrag(true, false, a);
            TrackDrag(true, true, a);
            TrackDrag(false, false, a);
            Check(Drag == null, "Escape cancels incoming drag");
            DragZones.Clear();

            // Simulate a packaged app that discards its owner when the host
            // gains focus. Neither the HWND nor the geometry changes.
            Check(DockWindow(target, host, "overlay", false, 100, 20, 35, 370, 240), "ownerless fixture dock");
            DockedWindowState overlay = DockedWindows[id];
            SetWindowLongPtr(target, GWLP_HWNDPARENT, IntPtr.Zero);
            const uint noMove = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER;
            SetWindowPos(target, host, 0, 0, 0, 0, noMove);
            Check(GetWindow(target, GW_HWNDPREV) == host, "fixture initially behind host");
            IntPtr focus = GetForegroundWindow();
            EnsureAboveHost(overlay);
            Check(GetWindow(host, GW_HWNDPREV) == target, "ownerless window returns above host");
            Check(GetForegroundWindow() == focus && (GetWindowLong32(target, GWL_EXSTYLE) & WS_EX_TOPMOST) == 0,
                "repair does not steal keyboard focus or enable always-on-top");
            UpdateDockedRect(id, 20, 35, 370, 240, false, false);
            EnsureAboveHost(overlay);
            Check(!IsWindowVisible(target), "collapsed panel stays hidden");
            UpdateDockedRect(id, 20, 35, 370, 240, true, false);
            Check(IsWindowVisible(target), "reopened sidebar restores target");
            UndockWindow(id);

            foreach (string mode in new[] { "overlay", "child" })
            {
                Check(DockWindow(target, host, mode, false, 100, 20, 35, 370, 240), mode + " dock");
                Thread.Sleep(120);
                RECT r;
                GetWindowRect(target, out r);
                POINT caption = At(r.Left + 105, r.Top + 16);
                Check(IsCaption(target, caption), mode + " real title bar hit");
                TrackDrag(true, false, caption);
                Check(Drag != null && Drag.Source == DockedWindows[id], mode + " title bar drag start");
                TrackDrag(true, false, outside);
                Check(Drag.Ready, mode + " outside preview");
                TrackDrag(false, false, a);
                Check(DockedWindows.ContainsKey(id) && Drag == null, mode + " return inside cancels");
                TrackDrag(true, false, caption);
                TrackDrag(true, false, outside);
                TrackDrag(true, true, outside);
                TrackDrag(false, false, outside);
                Check(DockedWindows.ContainsKey(id) && Drag == null, mode + " Escape cancels");
                TrackDrag(true, false, caption);
                TrackDrag(true, false, outside);
                TrackDrag(false, false, outside);
                GetWindowRect(target, out r);
                Check(!DockedWindows.ContainsKey(id) && IsWindowVisible(target) && Contains(r, outside) &&
                    GetParent(target) != host, mode + " title bar release onto desktop");

                // A right sidebar can be dragged into the editor without leaving Obsidian.
                Check(DockWindow(target, host, mode, true, 100, 310, 45, 210, 240), mode + " right sidebar");
                Check(!ReleaseGrip(id, 380, 35, 24) && !ReleaseGrip(id, 380, 85, 24),
                    mode + " grip and viewport are both inside the pane");
                AllowDragOut = false;
                Check(!ReleaseGrip(id, 160, 120, 24), mode + " disabled grip");
                AllowDragOut = true;
                UpdateDockedRect(id, 310, 45, 210, 240, false, false);
                Check(!ReleaseGrip(id, 160, 120, 24), mode + " collapsed sidebar");
                UpdateDockedRect(id, 310, 45, 210, 240, true, false);
                POINT drop = At(160, 120);
                ClientToScreen(host, ref drop);
                Check(ReleaseGrip(id, 160, 120, 24) && !ReleaseGrip(id, 160, 120, 24),
                    mode + " exactly one grip release inside host");
                GetWindowRect(target, out r);
                Check(!DockedWindows.ContainsKey(id) && IsWindowVisible(target) && Contains(r, drop) &&
                    GetParent(target) != host, mode + " borderless grip release at drop point");
            }
        }
    }
}
