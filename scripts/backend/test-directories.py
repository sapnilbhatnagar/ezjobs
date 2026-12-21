"""Offline tests for extracting tenant IDs without visiting supplied URLs."""
from pathlib import Path
from runpy import run_path
import unittest

board = run_path(str(Path(__file__).with_name("collect-directories.py")))['board']


class DirectoryTests(unittest.TestCase):
    def test_board_roots(self):
        for url, result in [
            ('https://job-boards.greenhouse.io/Acme', ('greenhouse', 'Acme')),
            ('https://jobs.eu.lever.co/acme/', ('lever', 'eu/acme')),
            ('https://sample.teamtailor.com/jobs', ('teamtailor', 'sample')),
            ('https://test-site.breezy.hr/', ('breezy', 'test-site')),
            ('https://apply.workable.com/Acme/', ('workable', 'Acme')),
            ('https://careers.smartrecruiters.com/AcmeGroup', ('smartrecruiters', 'AcmeGroup')),
            ('https://acme.jobs.personio.de/', ('personio', 'acme')),
            ('https://acme.jobs.personio.com', ('personio', 'com/acme')),
        ]:
            self.assertEqual(board(url), result)

    def test_discard_application_links_and_noncanonical_hosts(self):
        for url in ['http://jobs.ashbyhq.com/org', 'https://jobs.lever.co/org/id',
                    'https://jobs.lever.co/org?utm_campaign=other', 'https://jobs.smartrecruiters.com/Acme/743999',
                    'https://other.example/jobs', 'https://jobs.ashbyhq.com/../app',
                    'https://bad@jobs.lever.co/acme','https://jobs.ashbyhq.com/%2f',
                    'https://acme.jobs.personio.de/job/123', 'https://a.b.jobs.personio.de/',
                    'https://www.recruitee.com/', 'https://jobs.lever.co.other.org/org']:
            self.assertIsNone(board(url))


if __name__ == '__main__':
    unittest.main()
