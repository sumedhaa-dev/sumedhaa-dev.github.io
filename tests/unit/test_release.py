import unittest

from scripts.deployment.release import release_plan


class ReleaseTests(unittest.TestCase):
    def test_numbering(self):
        self.assertEqual(release_plan(['preview'], [], 'First'), ('v1.0.0', None, True))
        tags = ['v1.10.9', 'v1.9.10', 'v2.0.0-beta', 'v01.10.9']
        for subject, expected in [('Fix', 'v1.10.10'), ('[minor] Map', 'v1.11.0'),
                                  ('[major] Redesign', 'v2.0.0')]:
            self.assertEqual(release_plan(tags, [], subject), (expected, 'v1.10.9', True))

    def test_superseded_version(self):
        with self.assertRaises(ValueError):
            release_plan(['v1.0.0', 'v1.0.1'], ['v1.0.0'], 'Old')
