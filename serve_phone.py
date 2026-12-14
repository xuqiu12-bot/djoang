"""Serve the standalone card locally or on the LAN. Press Ctrl+C to stop."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import socket
import sys
from urllib.parse import urlsplit
import webbrowser


ROOT = Path(__file__).resolve().parent
HTML = 'text/html; charset=utf-8'
JAVASCRIPT = 'text/javascript; charset=utf-8'
CAMERA_ROUTES = {
    '/': ('index.html', HTML),
    '/index.html': ('index.html', HTML),
    '/style.css': ('style.css', 'text/css; charset=utf-8'),
    '/music.mp3': ('music.mp3', 'audio/mpeg'),
    '/fonts/InstrumentSerif-Italic.ttf': ('fonts/InstrumentSerif-Italic.ttf', 'font/ttf'),
    '/vendor/vision/vision_wasm_nosimd_internal.wasm': ('vendor/vision/vision_wasm_nosimd_internal.wasm', 'application/wasm'),
    '/vendor/vision/hand_landmarker.task': ('vendor/vision/hand_landmarker.task', 'application/octet-stream'),
}
for name in ('tree.js', 'effects.js', 'choreography.js', 'hand-intro.js', 'player.js', 'hands.js', 'vendor/three.min.js',
             'vendor/vision-runtime.js'):
    CAMERA_ROUTES[f'/{name}'] = (name, JAVASCRIPT)
for cue in ('opening', 'pine', 'rose', 'ice', 'gold', 'violet'):
    name = f'audio/{cue}.mp3'
    CAMERA_ROUTES[f'/{name}'] = (name, 'audio/mpeg')

STANDALONE = ('christmas-2026.html', HTML)


class CardHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_card(include_body=True)

    def do_HEAD(self):
        self.send_card(include_body=False)

    def send_card(self, include_body):
        path = urlsplit(self.path).path
        route = self.server.routes.get(path)
        if route is None:
            self.send_error(404)
            return
        name, content_type = route
        target = ROOT / name
        try:
            source = target.open('rb')
        except OSError:
            self.send_error(404, 'Project file is missing')
            return
        with source:
            self.send_response(200)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', target.stat().st_size)
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.end_headers()
            if include_body:
                try:
                    shutil.copyfileobj(source, self.wfile)
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    pass


def local_address():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as route:
            route.connect(('192.0.2.1', 9))
            return route.getsockname()[0]
    except OSError:
        return socket.gethostbyname(socket.gethostname())


camera_mode = '--camera' in sys.argv[1:]
host = '127.0.0.1' if camera_mode else '0.0.0.0'
port = 0 if camera_mode else 8765

with ThreadingHTTPServer((host, port), CardHandler) as server:
    server.routes = CAMERA_ROUTES if camera_mode else {'/': STANDALONE, '/christmas-2026.html': STANDALONE}
    address = 'localhost' if camera_mode else local_address()
    url = f'http://{address}:{server.server_port}/'
    if camera_mode:
        print(f'Camera preview: {url}', flush=True)
        if '--no-browser' not in sys.argv[1:]:
            webbrowser.open(url)
    else:
        print(f'Open on a phone on the same Wi-Fi: {url}', flush=True)
    print('Press Ctrl+C to stop.', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
