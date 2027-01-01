"""Opens the overview page in a hidden browser and runs check.js in it, on a light and on a dark device.

Run: uv run --no-project python tests/check.py BROWSER
BROWSER is a Chromium-based browser. It gets a new, empty profile and is closed at the end.
"""

import functools
import http.server
import json
import pathlib
import queue
import sys
import threading

from browser import browser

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
        script = f"{SEND}\ntry {{\n{SCRIPT}\n}} catch (error) {{ send({{ problems: [`${{error}} ${{error?.stack ?? ''}}`] }}); }}"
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


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256  # a page asks for many files at once; the usual 5 would turn some away


server = Server(("127.0.0.1", 0), functools.partial(Handler, directory=ROOT / "public"))
threading.Thread(target=server.serve_forever, daemon=True).start()
failed = False
for device, extra in (("light", ["--blink-settings=preferredColorScheme=1"]), ("dark", ["--blink-settings=preferredColorScheme=0"])):
    try:
        with browser(sys.argv[1], *extra, page=f"http://127.0.0.1:{server.server_port}/check.html"):
            result = results.get(timeout=40)
    except queue.Empty:
        result = {"problems": ["no result within 40 seconds"]}
    print(device, "device:", json.dumps(result, indent=1))
    failed = failed or bool(result["problems"]) or result.get("device") != device
server.shutdown()
print("FAILED" if failed else "all passed")
sys.exit(failed)
