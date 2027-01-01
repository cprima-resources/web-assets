"""Opens the overview page in a hidden browser and runs check.js in it, on a light and on a dark device.

Run: uv run --no-project python tests/check.py BROWSER
BROWSER is a Chromium-based browser. It gets a new, empty profile and is closed at the end.
"""

import functools
import http.server
import json
import pathlib
import queue
import subprocess
import sys
import tempfile
import threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = (ROOT / "public/index.html").read_text("utf-8")
SCRIPT = (ROOT / "tests/check.js").read_text("utf-8")
SEND = 'const send = (result) => fetch("/result", { method: "POST", body: JSON.stringify(result) });'
results = queue.Queue()


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml"}

    def do_GET(self):
        if self.path != "/check.html":
            return super().do_GET()
        script = f"{SEND}\ntry {{\n{SCRIPT}\n}} catch (error) {{ send({{ problems: [String(error.stack)] }}); }}"
        body = PAGE.replace("</body>", f'<script type="module">{script}</script></body>').encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        results.put(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self.send_response(204)
        self.end_headers()

    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=ROOT / "public"))
threading.Thread(target=server.serve_forever, daemon=True).start()
failed = False
for device, extra in (("light", ["--blink-settings=preferredColorScheme=1"]), ("dark", ["--blink-settings=preferredColorScheme=0"])):
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        browser = subprocess.Popen(
            [sys.argv[1], "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={profile}", *extra,
             f"http://127.0.0.1:{server.server_port}/check.html"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            result = results.get(timeout=40)
        except queue.Empty:
            result = {"problems": ["no result within 40 seconds"]}
        finally:
            if sys.platform == "win32":  # the browser is several processes
                subprocess.run(["taskkill", "/T", "/F", "/PID", str(browser.pid)], capture_output=True)
            browser.kill()
            browser.wait(timeout=20)
    print(device, "device:", json.dumps(result, indent=1))
    failed = failed or bool(result["problems"]) or result.get("device") != device
server.shutdown()
print("FAILED" if failed else "all passed")
sys.exit(failed)
