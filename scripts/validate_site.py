#!/usr/bin/env python3
"""Sanity checks for Github Pages package; runs on each deployment."""
import argparse, csv, json, re, sys
from html.parser import HTMLParser
import xml.etree.ElementTree as ET
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument('--site',type=Path,required=True)
a=p.parse_args()
root=a.site
pages=['index.html','about.html','charm.html','guide.html','history.html','music.html','music-archive.html','birthday.html','kotomi.html','kotomi-about.html']
required=[*pages,'data/weekly_picks.json','data/cover_top3.json','data/music_archive.csv','sitemap.xml','robots.txt','assets/ogp/ogp.png','assets/live-mode.css','assets/live-mode.js',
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
with (root/'data/music_archive.csv').open(encoding='utf-8-sig',newline='') as stream:
    rows=csv.reader(stream)
    header=next(rows,None)
    base_header=['URL','配信タイトル','配信日','開始位置','曲名','歌手名']
    if header not in (base_header,base_header+['曲名（ひらがな）','歌手名（ひらがな）']):
        raise ValueError('Invalid music_archive.csv header')
    from datetime import date
    seen=set()
    invalid=missing_artist=missing_kana=0
    for line,row in enumerate(rows,2):
        if not any(row): continue
        try:
            if len(row)!=len(header): raise ValueError('column count')
            url,title,day,time,song,artist=(c.strip() for c in row[:6])
            date.fromisoformat(day)
            if not title or not song or not re.fullmatch(r'\d+:[0-5]\d:[0-5]\d',time):
                raise ValueError('title, song or time')
            if (url,time) in seen: raise ValueError('duplicate start')
            seen.add((url,time))
            missing_artist+=not artist
            missing_kana+=len(row)>6 and not row[6].strip()
        except ValueError as error:
            invalid+=1
            if invalid<=10: print(f'::warning::music_archive.csv row {line}: {error}')
    print(f'Archive: {len(seen)} starts, {invalid} to check, {missing_artist} missing artists, {missing_kana} missing song readings')
for pg in pages:
    html=(root/pg).read_text(encoding='utf-8')
    for ref in re.findall(r'(?:src|href)=["\'](assets/[^"\']+)["\']',html):
        # Every referenced local image must be included in build.
        if not (root/ref).is_file():
            raise ValueError(f'Broken local asset: {pg} -> {ref}')
for pg in pages:
    html=(root/pg).read_text(encoding='utf-8')
    visible=not pg.startswith('kotomi')
    for asset in ['assets/live-mode.css','assets/live-mode.js']:
        if (asset in html)!=visible:
            raise ValueError(f'LIVE MODE inclusion mismatch: {pg} -> {asset}')
for pg, target in [('history.html','kotomi.html'), ('kotomi.html','kotomi-about.html'), ('kotomi-about.html','kotomi.html')]:
    html=(root/pg).read_text(encoding='utf-8')
    if not re.search(r'href=["\']'+re.escape(target)+r'["\']',html):
        raise ValueError(f'Missing hidden page link: {pg} -> {target}')
print('Site validation passed:',len(pages),'pages and JSONs present')

# SEO: verify the published sitemap and metadata on every deployment.
class SeoHead(HTMLParser):
    def __init__(self):
        super().__init__(); self.in_head=False; self.meta={}; self.canonical=[]; self.title=[]; self.ld=[]; self.capture=None
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if tag=='head': self.in_head=True
        if not self.in_head: return
        if tag=='title': self.capture='title'; self.title.append('')
        if tag=='script' and attrs.get('type')=='application/ld+json': self.capture='ld'; self.ld.append('')
        if tag=='meta':
            key=attrs.get('name') or attrs.get('property')
            if key: self.meta.setdefault(key,[]).append(attrs.get('content',''))
        if tag=='link' and attrs.get('rel')=='canonical': self.canonical.append(attrs.get('href'))
    def handle_data(self, data):
        if self.capture=='title': self.title[-1]+=data
        elif self.capture=='ld': self.ld[-1]+=data
    def handle_endtag(self, tag):
        if tag in ('title','script'): self.capture=None
        if tag=='head': self.in_head=False

base='https://harukamikoto-fan-archive.com/'
public=[p for p in pages if not p.startswith('kotomi')]
expected={p:base+('' if p=='index.html' else p) for p in public}
ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
sitemap=ET.parse(root/'sitemap.xml')
locs=[e.text for e in sitemap.findall('s:url/s:loc',ns)]
if len(locs)!=len(expected) or set(locs)!=set(expected.values()):
    raise ValueError('Unexpected sitemap URLs')
robots=(root/'robots.txt').read_text(encoding='utf-8').splitlines()
if robots!=['User-agent: *','Allow: /','','Sitemap: '+base+'sitemap.xml']:
    raise ValueError('Unexpected robots.txt rules')
seen_titles=set(); seen_descriptions=set()
for pg in pages:
    h=SeoHead(); h.feed((root/pg).read_text(encoding='utf-8'))
    if pg in expected:
        if h.canonical!=[expected[pg]] or h.meta.get('og:url')!=[expected[pg]]:
            raise ValueError(f'Canonical/OG URL mismatch: {pg}')
        if h.meta.get('robots')!=['index,follow'] or len(h.meta.get('description',[]))!=1 or not h.meta['description'][0]:
            raise ValueError(f'Invalid SEO metadata: {pg}')
        title=h.title[0] if len(h.title)==1 else ''
        desc=h.meta['description'][0]
        if not title or title in seen_titles or desc in seen_descriptions or '春歌みこと' not in title:
            raise ValueError(f'Missing or duplicated title/description: {pg}')
        seen_titles.add(title); seen_descriptions.add(desc)
        for key, value in [('og:title',title),('twitter:title',title),('og:description',desc),('twitter:description',desc),('og:image',base+'assets/ogp/ogp.png'),('twitter:image',base+'assets/ogp/ogp.png')]:
            if h.meta.get(key)!=[value]: raise ValueError(f'Invalid {key}: {pg}')
        if len(h.ld)!=1: raise ValueError(f'Missing or duplicated JSON-LD: {pg}')
        graph=json.loads(h.ld[0])['@graph']
        page_node=next((n for n in graph if n.get('url')==expected[pg] and n.get('@id')==expected[pg]+'#webpage'),None)
        if not page_node or page_node.get('isPartOf',{}).get('@id')!=base+'#website' or page_node.get('description')!=desc:
            raise ValueError(f'Invalid WebPage JSON-LD: {pg}')
        if pg=='index.html' and not any(n.get('@type')=='WebSite' and n.get('url')==base and n.get('@id')==base+'#website' for n in graph):
            raise ValueError('Missing WebSite JSON-LD')
        if 'h15170009-hub.github.io/harukamikoto-fan-archive/' in (root/pg).read_text(encoding='utf-8'):
            raise ValueError(f'Legacy URL remains: {pg}')
    elif 'noindex' not in ','.join(h.meta.get('robots',[])):
        raise ValueError(f'Missing noindex: {pg}')
print('SEO validation passed: 8 canonical URLs, unique titles/descriptions, OGP, JSON-LD, sitemap, robots.txt, 2 hidden pages excluded')
