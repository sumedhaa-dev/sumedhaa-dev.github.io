"""Run Chrome against a disposable copy of the verified site."""
import os
import shutil
import subprocess
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

ROOT = Path(__file__).resolve().parents[2]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def test_browser(site):
    chrome = (os.getenv('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium')
              or '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
    with TemporaryDirectory() as temp:
        root = shutil.copytree(site, Path(temp) / 'site')
        shutil.copy(Path(__file__).with_name('browser.html'), root)
        shutil.copy(ROOT / 'assets/js/harbour/astronomy.js', root)
        shutil.copy(ROOT / 'assets/js/lighting.js', root)
        handler = partial(Handler, directory=str(root))
        with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                page = subprocess.run([
                    chrome, '--headless', '--no-first-run', '--disable-background-networking',
                    '--force-prefers-reduced-motion', f'--user-data-dir={temp}/profile',
                    '--virtual-time-budget=30000', '--dump-dom',
                    f'http://127.0.0.1:{server.server_port}/browser.html',
                ], text=True, capture_output=True, timeout=90)
            finally:
                server.shutdown()
        if page.returncode or '<pre id="result">Passed</pre>' not in page.stdout:
            raise SystemExit(page.stdout[:450] + page.stderr[-350:])
        print('Chrome desktop and mobile checks passed.')


if __name__ == '__main__':
    test_browser(sys.argv[1])
