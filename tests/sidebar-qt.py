"""Optional PyQt5 version of the isolated tray-window fixture."""
import sys
from ctypes import wintypes as wt
from PyQt5 import QtWidgets, QtCore


class SidebarWindow(QtWidgets.QWidget):
    ready = False

    def nativeEvent(self, event, message):
        msg = wt.MSG.from_address(int(message))
        if self.ready:
            if msg.message == 0x8030:
                print("start-drop", flush=True)
            elif msg.message == 0x18 and not msg.wParam:
                print("hide", flush=True)
            elif msg.message == 5 and msg.wParam == 1:
                print("minimize", flush=True)
            elif msg.message == 5 and (msg.lParam & 65535) < 480:
                print("constrained", flush=True)
        return super().nativeEvent(event, message)

app = QtWidgets.QApplication([])
window = SidebarWindow()
window.setWindowTitle("Window Docker sidebar fixture")
window.setMinimumWidth(480)
window.setGeometry(100, 120, 670, 430)
window.show()
print("HWND", int(window.winId()), flush=True)
window.ready = True
QtCore.QTimer.singleShot(60000, app.quit)
sys.exit(app.exec_())
