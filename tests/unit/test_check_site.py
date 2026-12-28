import tempfile
import unittest
from pathlib import Path

from scripts.check_site import check


class SiteChecks(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        for name in ('index.xml', 'sitemap.xml'):
            (self.root / name).write_text('<root/>')
        (self.root / 'robots.txt').touch()
        (self.root / '404.html').write_text('<meta name="robots" content="noindex">')
        self.home = self.root / 'index.html'
        self.home.write_text('<link rel="canonical" href="https://example.org/">'
                             '<meta name="description" content="Test"><h1 id="top">Home</h1>')

    def errors(self, markup):
        self.home.write_text(self.home.read_text() + markup)
        return list(check(self.root))

    def test_valid_links(self):
        self.assertEqual(self.errors('<a href="#top">Top</a><a href="https://external.test/">Site</a>'), [])

    def test_missing_link_and_fragment(self):
        errors = self.errors('<a href="/missing/">Missing</a><a href="/#gone">Gone</a>')
        self.assertEqual(len(errors), 2)
        self.assertIn('missing anchor', errors[1])

    def test_missing_image_and_alt(self):
        self.assertEqual(len(self.errors('<img src="/absent.webp">')), 2)

    def test_css_relative_paths(self):
        (self.root / 'assets').mkdir()
        (self.root / 'assets/main.css').write_text('body{background:url(../missing.svg)}')
        self.assertIn('missing.svg', next(check(self.root)))

    def test_duplicate_id(self):
        self.assertIn('duplicate id', self.errors('<p id="top"></p>')[0])
