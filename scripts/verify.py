"""Run local and CI release checks. Never reuse the preview server's public/."""
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True)


def verify(output, base_url, browser):
    if output.exists() and any(output.iterdir()):
        raise SystemExit(f'Choose an empty output directory: {output}')
    run(sys.executable, '-m', 'unittest', 'discover', '-s', 'tests')
    run(sys.executable, 'scripts/privacy/photo_guard.py', 'index')
    build = ['hugo', '--environment', 'production', '--minify', '--panicOnWarning',
             '--destination', str(output)]
    if base_url:
        build.extend(['--baseURL', base_url.rstrip('/') + '/'])
    run(*build)
    run(sys.executable, 'scripts/privacy/photo_guard.py', output)
    run(sys.executable, 'scripts/check_site.py', output)
    for kind in ['css', 'js', 'webp']:
        size = sum(path.stat().st_size for path in output.rglob(f'*.{kind}'))
        print(f'{kind}: {size / 1024:.1f} KiB across the site')
    if browser:
        run(sys.executable, 'tests/integration/browser.py', output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, help='Keep the checked build in an empty directory')
    parser.add_argument('--base-url', help='Override the production URL for GitHub Pages')
    parser.add_argument('--browser', action='store_true', help='Run desktop and mobile Chrome checks')
    args = parser.parse_args()
    if args.output:
        verify(args.output.resolve(), args.base_url, args.browser)
    else:
        with tempfile.TemporaryDirectory() as temp:
            verify(Path(temp), args.base_url, args.browser)
