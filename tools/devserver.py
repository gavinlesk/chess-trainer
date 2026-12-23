"""Dev-only static server for the project root that also accepts
POST /save/<name>.json and writes the body to tools/out/<name>.json.
Used by tools/puzgen.html to save generated puzzles. Binds to 127.0.0.1 only."""
import http.server, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tools', 'out')

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def do_POST(self):
        m = re.fullmatch(r'/save/([a-z0-9_-]+)\.json', self.path)
        if not m:
            self.send_error(404); return
        n = int(self.headers.get('Content-Length', 0))
        if n > 20_000_000:
            self.send_error(413); return
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, m.group(1) + '.json'), 'wb') as f:
            f.write(self.rfile.read(n))
        self.send_response(204); self.end_headers()

    def log_message(self, *a):
        pass

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8766
http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
