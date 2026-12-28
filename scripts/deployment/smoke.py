"""Compare live Pages responses with the verified build before tagging."""
import hashlib
import json
import sys
import time
from pathlib import Path
from urllib.request import urlopen


def digest(data):
    return hashlib.sha256(data).hexdigest()


def manifest(root):
    paths = [*root.rglob('index.html'), *root.rglob('*.css'), *root.rglob('*.js')]
    return {path.relative_to(root).as_posix().removesuffix('index.html'): digest(path.read_bytes())
            for path in paths}


def verify_live(base, expected, attempts=6):
    if not expected.get(''):
        raise ValueError('Missing homepage checksum')
    pending = dict(expected)
    for attempt in range(attempts):
        if attempt:
            time.sleep(10)
        for path, checksum in list(pending.items()):
            url = f"{base.rstrip('/')}/{path}"
            try:
                with urlopen(url, timeout=8) as response:
                    if digest(response.read()) == checksum:
                        del pending[path]
            except OSError as error:
                print(f'{url}: {error}')
                break
        if not pending:
            print(f'Verified {len(expected)} live pages and assets.')
            return
    raise SystemExit('Missing or stale release files: ' + ', '.join('/' + p for p in pending))


if __name__ == '__main__':
    if sys.argv[1] == '--manifest':
        print(json.dumps(manifest(Path(sys.argv[2]))))
    else:
        verify_live(sys.argv[1], json.loads(sys.argv[2]))
