// Isolated native fixture. Behaves like a tray app with a minimum window width.
using System;
using System.Windows.Forms;

class SidebarWindow : Form
{
    const int WM_SHOWWINDOW = 0x18, WM_SIZE = 5;
    bool ready, pending;
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();
    readonly Timer timeout = new Timer { Interval = 60000 };

    SidebarWindow()
    {
        Text = "Window Docker sidebar fixture";
        StartPosition = FormStartPosition.Manual;
        SetBounds(100, 120, 670, 430);
        timeout.Tick += (s,e) => Close();
        timeout.Start();
        Shown += (s,e) => {
            ready = true;
            Console.WriteLine("HWND " + Handle.ToInt64());
        };
    }

    protected override void WndProc(ref Message m)
    {
        base.WndProc(ref m);
        if (!ready) return;
        if (m.Msg == 0x8030) Console.WriteLine("start-drop");
        if (m.Msg == 0x8031)
        {
            Console.WriteLine("busy");
            System.Threading.Thread.Sleep(1200);
            Console.WriteLine("ready");
        }
        if (m.Msg == WM_SHOWWINDOW && m.WParam == IntPtr.Zero) Console.WriteLine("hide");
        if (m.Msg == WM_SIZE && m.WParam.ToInt32() == 1) Console.WriteLine("minimize");
        if (m.Msg == WM_SIZE && m.WParam == IntPtr.Zero && Width < 480 && !pending)
        {
            pending = true;
            Console.WriteLine("constrained");
            BeginInvoke(new Action(() => {
                if (Width < 480 && WindowState == FormWindowState.Normal) Width = 480;
                pending = false;
            }));
        }
    }

    [STAThread]
    static void Main() { SetProcessDPIAware(); Application.Run(new SidebarWindow()); }
}
