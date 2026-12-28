"""Import one reviewed photo on macOS. Only the verified WebP enters the repository."""
import argparse
from pathlib import Path
import re
import subprocess
import tempfile

from photo_guard import check_webp

root = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('source', type=Path)
parser.add_argument('section', choices=['dance', 'travel', 'home', 'story', 'newsletter', 'resume'])
parser.add_argument('slug')
args = parser.parse_args()
source = args.source.expanduser().resolve(strict=True)
if source.is_relative_to(root) or not source.is_file():
    parser.error('Choose an original file outside this repository.')
if not re.fullmatch('[a-z][a-z0-9]*(?:-[a-z0-9]+)*', args.slug):
    parser.error('Use a descriptive lowercase name such as stage-portrait.')
dest = root / 'assets' / 'images' / args.section / (args.slug + '.webp')
if not dest.resolve().is_relative_to(root) or dest.exists():
    parser.error('Choose a new filename within the photo library.')

# Isolated temporary site keeps originals and intermediate metadata out of Hugo caches.
with tempfile.TemporaryDirectory() as folder:
    work = Path(folder)
    for name in ('assets', 'layouts', 'content'):
        (work/name).mkdir()
    subprocess.run(['swift', '-module-cache-path', str(work/'modules'), str(root/'scripts/privacy/prepare-photo.swift'), str(source),
                    str(work/'assets/input.png')], check=True)
    (work/'hugo.toml').write_text('disableKinds = ["taxonomy","term","RSS","sitemap"]')
    (work/'layouts/index.html').write_text(
        '{{ $p := (resources.Get "input.png").Fit "1600x1600 webp q88" }}{{ $p.RelPermalink }}')
    subprocess.run(['hugo', '--quiet', '--cacheDir', str(work/'cache')], cwd=work, check=True)
    exported, = (work/'public').glob('*.webp')
    data = exported.read_bytes()
    width, height = check_webp(data)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open('xb') as output:
        output.write(data)
    print(f'{dest.relative_to(root)}  {width}×{height}  {len(data)//1024} KiB')
