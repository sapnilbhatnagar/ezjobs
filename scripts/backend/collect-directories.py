"""Extract provider IDs from pinned public datasets. No supplied URL is fetched."""
import csv
import io
import json
import re
import sys
import tarfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlsplit

# Only fixed public board hosts and roots. Application URLs, custom domains,
# tracking links and job paths cannot be converted into fetch destinations.
HOSTS = {
    'job-boards.greenhouse.io': 'greenhouse', 'boards.greenhouse.io': 'greenhouse',
    'jobs.ashbyhq.com': 'ashby', 'jobs.lever.co': 'lever',
    'jobs.eu.lever.co': 'lever', 'apply.workable.com': 'workable',
    'careers.smartrecruiters.com': 'smartrecruiters', 'jobs.smartrecruiters.com': 'smartrecruiters'
}
SUFFIXES = {'breezy.hr':'breezy', 'recruitee.com':'recruitee', 'teamtailor.com':'teamtailor'}


def board(url):
    if not url.isascii() or any(c.isspace() for c in url):
        return None
    try:
        parts = urlsplit(url)
    except ValueError:
        return None
    if parts.scheme != 'https' or parts.query or parts.fragment:
        return None
    host = parts.netloc.lower()
    token = parts.path.strip('/')
    personio = re.fullmatch(r'([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\.jobs\.personio\.(de|com)', host)
    if personio:
        if token not in ('', 'jobs', 'xml'):
            return None
        return 'personio', ('com/' if personio[2] == 'com' else '') + personio[1]
    if host in HOSTS:
        provider = HOSTS[host]
    else:
        name, _, suffix = host.partition('.')
        if suffix not in SUFFIXES or token not in ('', 'jobs'):
            return None
        provider, token = SUFFIXES[suffix], name
    if not re.fullmatch('[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}', token):
        return None
    if token.lower() in ('api','embed','www','boards','jobs','careers','demo','apply','login'):
        return None
    return provider, ('eu/' if host == 'jobs.eu.lever.co' else '') + token


def collect(archive, directory, additional, output):
    pool = defaultdict(dict)
    urls = set()
    total = Counter()

    def consume(rows, field, source):
        for row in rows:
            raw = (row.get(field) or '').strip()
            if not raw.startswith('https://') or len(raw) > 1024:
                continue
            total[source] += 1
            urls.add(raw.rstrip('/'))
            b = board(raw)
            if b:
                provider, token = b
                pool[provider].setdefault(token.lower(),token)

    remaining = 30000000
    with tarfile.open(archive, mode='r:gz') as tar:
        for file in tar:
            if not file.isfile() or not re.fullmatch(r'[^/]+/ats-companies/[a-zA-Z0-9_-]+\.csv', file.name):
                continue
            remaining -= file.size
            if remaining < 0:
                raise ValueError('Directory exceeds CSV budget')
            with io.TextIOWrapper(tar.extractfile(file), encoding='utf-8-sig') as stream:
                consume(csv.DictReader(stream), 'url', 'stapply')
    with open(directory, newline='', encoding='utf-8-sig') as stream:
        consume(csv.DictReader(stream), 'canonical_url', 'latmay')
    with open(additional, newline='', encoding='utf-8-sig') as stream:
        consume(csv.DictReader(stream), 'board_url', 'storesignal')
    if len(total) != 3 or not pool:
        raise ValueError('Incomplete inputs')
    result = {k: list(v.values()) for k,v in pool.items()}
    print(dict(total), 'distinct HTTPS URLs',len(urls),'board roots', {k:len(v) for k,v in result.items()})
    Path(output).write_text(json.dumps(result, separators=(',',':')))


if __name__ == '__main__':
    collect(*sys.argv[1:])
