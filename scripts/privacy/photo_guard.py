"""Check Git's exact staged blobs or the final Hugo artifact using Python 3."""
import re
import subprocess
import sys
from pathlib import Path

LIMIT = 2 * 1024 * 1024
PHOTO = re.compile(r'images/(dance|travel|story|home|newsletter|resume)/[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-f0-9]{64})?\.webp')
PRIVATE = {'.ds_store', 'thumbs.db', '.env', 'desktop.ini'}
BLOCKED = set('jpg jpeg jpe jfif png apng gif heic heif avif tif tiff bmp dng raw cr2 cr3 arw nef raf orf rw2 psd xmp aae mov mp4 m4v mkv webm jxl zip tar gz 7z'.split())


def require(condition, reason='invalid or unsupported WebP'):
    if not condition:
        raise ValueError(reason)


def check_webp(data):
    """Allow only simple lossy WebP with optional transparency, no metadata chunks."""
    require(len(data) <= LIMIT, 'larger than 2 MiB')
    number = lambda b: int.from_bytes(b, 'little')
    require(data[:4] == b'RIFF' and data[8:12] == b'WEBP' and number(data[4:8]) == len(data)-8)
    chunks = []
    pos = 12
    while pos < len(data):
        require(pos + 8 <= len(data))
        tag = data[pos:pos+4]
        size = number(data[pos+4:pos+8])
        pos += 8
        require(size and pos + size <= len(data))
        require(tag in (b'VP8X', b'ALPH', b'VP8 '), 'metadata or unexpected WebP chunk')
        chunks.append(tag)
        require(len(chunks) <= 3)
        body = data[pos:pos+size]
        if tag == b'VP8X':
            require(size == 10 and body[:4] == b'\x10\0\0\0')
            canvas = (number(body[4:7])+1, number(body[7:10])+1)
        if tag == b'VP8 ':
            require(size >= 10 and body[3:6] == b'\x9d\x01\x2a')
            dims = (number(body[6:8]), number(body[8:10]))
            require(min(dims) > 0 and max(dims) <= 1600, 'invalid dimensions or over 1600px')
        pos += size + size % 2
    require(pos == len(data))
    require(chunks == [b'VP8 '] or (chunks == [b'VP8X', b'ALPH', b'VP8 '] and canvas == dims))
    return dims


def check(name, data, public):
    path = Path(name)
    lower = path.name.lower()
    require(lower not in PRIVATE and not lower.startswith(('._', '.env.')), 'private metadata or configuration')
    require(path.parts[0].lower() not in ('originals', 'private'), 'private directory')
    if not public:
        require(path.parts[0].lower() != 'images', 'originals directory')
    require(path.suffix.lower()[1:] not in BLOCKED, 'source media or archive')
    require(not data.startswith((b'\xff\xd8\xff', b'\x89PNG', b'GIF8', b'II*\0', b'MM\0*', b'BM'))
            and data[4:8] != b'ftyp', 'renamed source media')
    if lower.endswith('.webp') or data[8:12] == b'WEBP' or name.startswith('assets/images/'):
        relative = name if public else name.removeprefix('assets/')
        require(public or name.startswith('assets/'), 'unexpected image location')
        require(PHOTO.fullmatch(relative), 'use the photo importer and a descriptive slug')
        check_webp(data)


def git(*args):
    return subprocess.check_output(['git', *args])


def files(target):
    if target == 'index':
        for row in git('ls-files', '--stage', '-z').split(b'\0'):
            if not row:
                continue
            info, name = row.split(b'\t', 1)
            mode, oid, stage = info.split()
            require(mode in (b'100644', b'100755') and stage == b'0', 'unexpected link or unresolved Git entry')
            yield name.decode(), git('cat-file', 'blob', oid)
    else:
        root = Path(target)
        require((root/'index.html').is_file(), 'missing Hugo output')
        for path in root.rglob('*'):
            require(not path.is_symlink(), 'symlink in published output')
            if path.is_file():
                yield path.relative_to(root).as_posix(), path.read_bytes()


if __name__ == '__main__':
    target = sys.argv[1]
    failed = False
    for name, data in files(target):
        try:
            check(name, data, target != 'index')
        except ValueError as exc:
            print(f'Blocked {name!r}: {exc}', file=sys.stderr)
            failed = True
    sys.exit(int(failed))
