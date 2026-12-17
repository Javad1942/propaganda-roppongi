"""Serve exactly the prebuilt Pages tree on loopback, without exposing source or QA files."""
import argparse
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "/propaganda-roppongi/"
ROUTES = ('assets','counter','studio','house','menu','parties','ranking','tables')

class Preview(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        path = unquote(urlsplit(path).path)
        if path in (PREFIX, PREFIX + 'index.html'):
            return str(ROOT / '.github' / 'pages-index.html')
        if path.startswith(PREFIX) and path[len(PREFIX):].split('/')[0] in ROUTES:
            candidate = (ROOT/'preview'/path[len(PREFIX):]).resolve()
            if any(candidate.is_relative_to(ROOT/'preview'/p) for p in ROUTES):
                return str(candidate)
        return str(ROOT/'preview'/'__no_route__')
    def list_directory(self, path):
        self.send_error(404)
    def log_message(self, *args):
        pass
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=48188)
    args = parser.parse_args()
    # Parallel browser contexts can open more than five loopback sockets together.
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1',args.port), Preview) as server:
        print(f'http://127.0.0.1:{args.port}{PREFIX}',flush=True)
        server.serve_forever()
