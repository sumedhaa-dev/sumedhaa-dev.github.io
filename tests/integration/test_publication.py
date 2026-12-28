import io
import os
import subprocess
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

from scripts.deployment.release import output, publish


class PublicationTests(unittest.TestCase):
    def test_local_tag_and_release_recovery(self):
        # Only local Git repositories. Replace the network-facing CLI with a recorder.
        with tempfile.TemporaryDirectory() as temp:
            original = os.getcwd()
            os.chdir(temp)
            try:
                self.exercise_release(Path(temp))
            finally:
                os.chdir(original)

    def exercise_release(self, folder):
        cli = folder / 'gh'
        cli.write_text("""#!/bin/sh
case "$1" in
  api) cat published ;;
  release) echo "$3" >> attempts; test -f permit || exit 1; echo "$3" >> published ;;
  *) exit 2 ;;
esac
""")
        cli.chmod(0o700)
        Path('published').touch()
        env = {'PATH': str(folder) + os.pathsep + os.environ['PATH'],
               'GITHUB_REF': 'refs/heads/hugo', 'GITHUB_SERVER_URL': 'https://example.org',
               'GITHUB_REPOSITORY': 'demo/site', 'GITHUB_RUN_ID': '42'}
        env.update(HOME=str(folder), GIT_CONFIG_NOSYSTEM='1')
        with patch.dict(os.environ, env, clear=True), redirect_stdout(io.StringIO()):
            output('git', 'init', '-q', '--bare', 'origin.git')
            output('git', 'init', '-q')
            output('git', 'remote', 'add', 'origin', str(folder / 'origin.git'))
            output('git', 'config', 'user.name', 'Tester')
            output('git', 'config', 'user.email', 'test@example.org')
            output('git', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'First', '--allow-empty')
            os.environ['GITHUB_SHA'] = output('git', 'rev-parse', 'HEAD')
            with self.assertRaises(subprocess.CalledProcessError):
                publish()
            self.assertEqual(output('git', 'cat-file', '-t', 'v1.0.0'), 'tag')
            self.assertEqual(output('git', '--git-dir=origin.git', 'rev-parse', 'v1.0.0^{}'),
                             os.environ['GITHUB_SHA'])
            Path('permit').touch()
            publish()
            publish()
            self.assertEqual(Path('attempts').read_text().splitlines(), ['v1.0.0', 'v1.0.0'])
            self.assertEqual(output('git', 'tag'), 'v1.0.0')
