import unittest
from io import BytesIO
from unittest.mock import patch

from scripts.deployment.smoke import digest, verify_live


@patch('scripts.deployment.smoke.print', new=lambda *args: None)
class SmokeTests(unittest.TestCase):
    @patch('scripts.deployment.smoke.urlopen')
    def test_stale_homepage_blocks_release(self, fetch):
        fetch.return_value = BytesIO(b'old')
        with self.assertRaises(SystemExit):
            verify_live('https://example.org/', {'': digest(b'new')}, attempts=1)

    @patch('scripts.deployment.smoke.time.sleep')
    @patch('scripts.deployment.smoke.urlopen')
    def test_retry_only_missing_files(self, fetch, sleep):
        fetch.side_effect = [BytesIO(b'home'), OSError('offline'), BytesIO(b'css')]
        verify_live('https://example.org/', {'': digest(b'home'), 'main.css': digest(b'css')})
        self.assertEqual(fetch.call_count, 3)
        self.assertEqual(fetch.call_args.args[0], 'https://example.org/main.css')
        sleep.assert_called_once()
