#!/usr/bin/env python3
"""Sanity checks for Github Pages package; runs on each deployment."""
import argparse, json, re, sys
from html.parser import HTMLParser
import xml.etree.ElementTree as ET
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

# SEO: verify the published sitemap and metadata on every deployment.
class SeoHead(HTMLParser):
    def __init__(self):
        super().__init__(); self.in_head=False; self.meta={}; self.canonical=[]
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if tag=='head': self.in_head=True
        if not self.in_head: return
        if tag=='meta':
            key=attrs.get('name') or attrs.get('property')
            if key: self.meta.setdefault(key,[]).append(attrs.get('content',''))
        if tag=='link' and attrs.get('rel')=='canonical': self.canonical.append(attrs.get('href'))
    def handle_endtag(self, tag):
        if tag=='head': self.in_head=False

base='https://h15170009-hub.github.io/harukamikoto-fan-archive/'
public=[p for p in pages if not p.startswith('kotomi')]
expected={p:base+('' if p=='index.html' else p) for p in public}
ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
sitemap=ET.parse(root/'sitemap.xml')
locs=[e.text for e in sitemap.findall('s:url/s:loc',ns)]
if len(locs)!=len(expected) or set(locs)!=set(expected.values()):
    raise ValueError('Unexpected sitemap URLs')
for pg in pages:
    h=SeoHead(); h.feed((root/pg).read_text(encoding='utf-8'))
    if pg in expected:
        if h.canonical!=[expected[pg]] or h.meta.get('og:url')!=[expected[pg]]:
            raise ValueError(f'Canonical/OG URL mismatch: {pg}')
        if h.meta.get('robots')!=['index,follow'] or len(h.meta.get('description',[]))!=1 or not h.meta['description'][0]:
            raise ValueError(f'Invalid SEO metadata: {pg}')
    elif 'noindex' not in ','.join(h.meta.get('robots',[])):
        raise ValueError(f'Missing noindex: {pg}')
print('SEO validation passed: 7 canonical URLs, 2 hidden pages excluded')
