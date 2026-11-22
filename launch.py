"""Launch the local PC prototype without installing packages."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import time
import urllib.request
import webbrowser

ROOT = Path(__file__).resolve().parent / 'web'
PORT = 18763
URL = f'http://127.0.0.1:{PORT}/'

class GameHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def do_GET(self):
        self.server.last_request = time.monotonic()
        super().do_GET()

def main():
    # Reuse a running copy only if the expected game is actually there.
    try:
        with urllib.request.urlopen(URL, timeout=1) as response:
            if b'Voxel Anaconda' in response.read(8192):
                webbrowser.open(URL)
                return
    except (OSError, ValueError):
        pass
    handler = partial(GameHandler, directory=str(ROOT))
    try:
        server = ThreadingHTTPServer(('127.0.0.1', PORT), handler)
    except OSError:
        server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    server.last_request = time.monotonic()
    server.timeout = 1
    webbrowser.open(f'http://127.0.0.1:{server.server_port}/')
    # No console window; close the local server after 8 hours without requests.
    try:
        while time.monotonic() - server.last_request < 8 * 60 * 60:
            server.handle_request()
    finally:
        server.server_close()

if __name__ == '__main__':
    main()
