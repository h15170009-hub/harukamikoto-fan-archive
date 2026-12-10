#!/usr/bin/env python3
"""Sanity checks for Github Pages package; runs on each deployment."""
import argparse, json, re, sys
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument('--site',type=Path,required=True)
a=p.parse_args()
root=a.site
pages=['index.html','about.html','charm.html','guide.html','history.html','music.html','birthday.html','kotomi.html','kotomi-about.html']
required=[*pages,'data/weekly_picks.json','data/cover_top3.json',
          'assets/history/koaku_profile.webp','assets/history/lara_profile.webp',
          'assets/history/yukko_profile.webp','assets/history/kasumi_profile.webp',
          *[f'assets/fan-select/{name}.webp' for name in ('01_ENERGY','02_COOL','03_CUTE','04_EMOTIONAL','05_FANS_FAVORITES')]]
missing=[x for x in required if not (root/x).is_file()]
if missing:
    print('Missing publish files:',missing,file=sys.stderr);sys.exit(1)
for file in ('weekly_picks.json','cover_top3.json'):
    data=json.loads((root/'data'/file).read_text(encoding='utf-8'))
    if data['status'] not in ('ready','pending') or not isinstance(data['videos'],list):
        raise ValueError(f'Invalid data file: {file}')
for pg in pages:
    html=(root/pg).read_text(encoding='utf-8')
    for ref in re.findall(r'(?:src|href)=["\'](assets/[^"\']+)["\']',html):
        # Every referenced local image must be included in build.
        if not (root/ref).is_file():
            raise ValueError(f'Broken local asset: {pg} -> {ref}')
for pg, target in [('history.html','kotomi.html'), ('kotomi.html','kotomi-about.html'), ('kotomi-about.html','kotomi.html')]:
    html=(root/pg).read_text(encoding='utf-8')
    if not re.search(r'href=["\']'+re.escape(target)+r'["\']',html):
        raise ValueError(f'Missing hidden page link: {pg} -> {target}')
print('Site validation passed:',len(pages),'pages and JSONs present')
