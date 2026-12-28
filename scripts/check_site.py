"""Validate a production Hugo artifact without contacting third-party sites."""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree


def css_urls(text):
    return re.findall(r"""url\(\s*['"]?([^'")\s]+)""", text)


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.ids = set()
        self.urls = []
        self.errors = []
        self.meta = {}
        self.canonical = None
        self.headings = 0
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            if a['id'] in self.ids:
                self.errors.append(f"duplicate id {a['id']}")
            self.ids.add(a['id'])
        if tag == 'meta':
            self.meta[a.get('name')] = a.get('content', '')
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonical = a.get('href')
        if tag == 'img' and 'alt' not in a:
            self.errors.append('image without alt attribute')
        if tag == 'h1':
            self.headings += 1
        self.urls.extend(a[k] for k in ('src', 'href', 'data-moon', 'poster') if a.get(k))
        self.urls.extend(css_urls(a.get('style', '')))


def check(root):
    files = {'/' + p.relative_to(root).as_posix(): p for p in root.rglob('*') if p.is_file()}
    pages = {key: Page(p.read_text(encoding='utf-8')) for key, p in files.items()
             if p.suffix == '.html'}
    base = pages['/index.html'].canonical
    if not base or not base.startswith('https://'):
        raise SystemExit('Expected a production HTTPS homepage canonical URL')
    for key in ('/404.html', '/robots.txt', '/sitemap.xml', '/index.xml'):
        if key not in files:
            yield f'Missing {key}'
    for key, path in files.items():
        if path.suffix == '.xml':
            ElementTree.parse(path)
        if key in pages:
            page = pages[key]
            yield from (f'{key}: {message}' for message in page.errors)
            if key == '/404.html':
                if 'noindex' not in page.meta.get('robots', ''):
                    yield '404 must be excluded from indexing'
            else:
                expected = urljoin(base, key.removesuffix('index.html'))
                if page.canonical != expected or not page.meta.get('description'):
                    yield f'{key}: check canonical URL and description'
                if page.headings != 1:
                    yield f'{key}: expected one h1'
            urls = page.urls
        elif path.suffix == '.css':
            urls = css_urls(path.read_text(encoding='utf-8'))
        else:
            continue
        for url in urls:
            target = urlsplit(urljoin(urljoin(base, key), url))
            if target.scheme in ('tel', 'mailto', 'data'):
                continue
            if target.scheme != 'https' or target.hostname in ('localhost', '127.0.0.1'):
                yield f'{key}: unexpected URL {url}'
                continue
            if target.netloc != urlsplit(base).netloc:
                continue
            dest = unquote(target.path)
            if dest.endswith('/'):
                dest += 'index.html'
            if dest not in files:
                yield f'{key}: missing {url}'
            elif target.fragment and dest in pages and unquote(target.fragment) not in pages[dest].ids:
                yield f'{key}: missing anchor {url}'


if __name__ == '__main__':
    errors = sorted(set(check(Path(sys.argv[1]))))
    if errors:
        raise SystemExit('\n'.join(errors))
    print('Production metadata, internal links, assets and XML passed.')
