"""One hidden browser for a test, and the certainty that nothing of it is left afterwards.

    with browser(path) as address_of_the_tab: ...

Only one runs at a time. However the test ends, also when it is stopped from outside, the whole process tree ends: on
Windows the browser belongs to a job that the system closes together with this program; elsewhere it is a process group.
"""

import contextlib
import json
import os
import pathlib
import signal
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request

LOCK = ("127.0.0.1", 47613)  # whoever holds this port runs the browser; the system frees it when the program ends

if sys.platform == "win32":
    import ctypes
    from ctypes import wintypes

    class Limits(ctypes.Structure):
        _fields_ = [("times", ctypes.c_int64 * 2), ("flags", wintypes.DWORD), ("sizes", ctypes.c_size_t * 2), ("count", wintypes.DWORD),
                    ("affinity", ctypes.c_size_t), ("priority", wintypes.DWORD), ("scheduling", wintypes.DWORD),
                    ("io", ctypes.c_uint64 * 6), ("memory", ctypes.c_size_t * 4)]

    class Accounting(ctypes.Structure):
        _fields_ = [("times", ctypes.c_int64 * 4), ("faults", wintypes.DWORD), ("total", wintypes.DWORD), ("active", wintypes.DWORD), ("ended", wintypes.DWORD)]

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateJobObjectW.restype = wintypes.HANDLE
    kernel.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
    kernel.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
    kernel.QueryInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD, ctypes.c_void_p]
    kernel.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    kernel.TerminateJobObject.argtypes = [wintypes.HANDLE, wintypes.UINT]
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]

    def must(worked):
        if not worked:
            raise ctypes.WinError(ctypes.get_last_error())
        return worked


class Tree:
    """The browser with all its processes."""

    def __init__(self, command):
        quiet = {"stdin": subprocess.DEVNULL, "stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL}
        if sys.platform != "win32":
            self.process = subprocess.Popen(command, start_new_session=True, **quiet)
            return
        self.job = must(kernel.CreateJobObjectW(None, None))
        limits = Limits(flags=0x2000)  # end everything in the job when the job is closed
        must(kernel.SetInformationJobObject(self.job, 9, ctypes.byref(limits), ctypes.sizeof(limits)))
        self.process = subprocess.Popen(command, **quiet)
        try:
            must(kernel.AssignProcessToJobObject(self.job, int(self.process._handle)))
        except OSError:
            self.process.kill()
            raise

    def running(self):
        if sys.platform != "win32":
            self.process.poll()
            try:
                os.killpg(self.process.pid, 0)
            except ProcessLookupError:
                return 0
            return 1
        counted = Accounting()
        must(kernel.QueryInformationJobObject(self.job, 1, ctypes.byref(counted), ctypes.sizeof(counted), None))
        return counted.active

    def end(self):
        if sys.platform == "win32":
            kernel.TerminateJobObject(self.job, 1)
        else:
            with contextlib.suppress(ProcessLookupError):
                os.killpg(self.process.pid, signal.SIGKILL)
        for _ in range(300):
            if not self.running():
                break
            time.sleep(0.1)
        left = self.running()
        if sys.platform == "win32":
            kernel.CloseHandle(self.job)
        if left:
            raise RuntimeError(f"{left} processes of the test browser are still there")


@contextlib.contextmanager
def browser(path, *options, page="about:blank"):
    """Starts the browser with an empty profile, and gives the address under which its tab can be controlled."""
    with socket.socket() as lock:
        for second in range(601):
            try:
                lock.bind(LOCK)
                break
            except OSError:
                if second == 600:
                    raise RuntimeError("another test has been using its browser for ten minutes") from None
                time.sleep(1)
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
            tree = Tree([path, "--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", "--hide-scrollbars",
                         # One process for all pages of a website: a new one for every page loaded fills the memory of a PC.
                         "--process-per-site", "--renderer-process-limit=2", "--disable-features=BackForwardCache,ProactivelySwapBrowsingInstance,SpareRendererForSitePerProcess",
                         f"--user-data-dir={profile}", *options, page])
            try:
                file = pathlib.Path(profile, "DevToolsActivePort")
                # Usually less than a second; a busy PC has been seen to need a minute and a half.
                for _ in range(1800):
                    if file.exists() and file.read_text().strip():
                        break
                    time.sleep(0.1)
                else:
                    raise RuntimeError("the browser did not start")
                port = file.read_text().split()[0]
                tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json", timeout=20))
                yield next(tab["webSocketDebuggerUrl"] for tab in tabs if tab["type"] == "page")
            finally:
                tree.end()
