"""ACTIVITIES and global navigation regression, using local files + intercepted network."""
from pathlib import Path
from urllib.parse import urlsplit
import json, mimetypes, os, re
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
ORIGIN='https://mikoto-preview.test/'
PAGES=['index.html','about.html','charm.html','guide.html','history.html','music.html','music-archive.html','birthday.html','kotomi.html','kotomi-about.html']
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    for width in (1440,1024,900,800,768,721,720,390,320):
        page=browser.new_page(viewport={'width':width,'height':900},reduced_motion='reduce')
        page.on('pageerror',lambda e: print('JS error:',str(e)))
        fixture=False
        def route(r):
            if r.request.url.startswith(ORIGIN):
                path=ROOT/(urlsplit(r.request.url).path.lstrip('/') or 'index.html')
                if path.is_file():
                    if fixture and path.name=='music.html':
                        body=re.sub(r'(<script type="application/json" id="entertainment-data">)[\s\S]*?(</script>)',lambda m:m[1]+json.dumps([{'id':'ABCDEFGHIJK','title':'Test-only variety video','note':'Test note','category':'PROJECT'},{'id':'ABCDEFGHIJK','title':'Duplicate'},{'id':'bad','title':'Invalid'}])+m[2],path.read_text(),count=1)
                        r.fulfill(content_type='text/html',body=body)
                    else:
                        r.fulfill(status=200,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream',body=path.read_bytes())
                else:r.fulfill(status=404,body='')
            else:r.fulfill(status=200,content_type='text/plain',body='')
        page.route('**/*',route)
        for name in (PAGES if width in (1440,390,721,768,800,900,1024,320) else ['index.html','music.html']):
            page.goto(ORIGIN+name,wait_until='domcontentloaded')
            if not name.startswith('kotomi'):
                nav=page.locator('#site-nav')
                assert nav.locator('a[href="music.html"]').inner_text()=='ACTIVITIES',name
                assert nav.locator('a[href="music-archive.html"]').inner_text()=='MUSIC ARCHIVE',name
                if nav.is_visible():
                    bounds=nav.bounding_box()
                    assert bounds['x']+bounds['width']<=width+1,(name,width,bounds)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(width,name)
        if width not in (1440,390,320):
            page.close();continue
        page.goto(ORIGIN+'music.html',wait_until='domcontentloaded')
        assert page.locator('#music-videos').is_visible()
        assert page.locator('#originals').is_visible() and page.locator('#covers').is_visible()
        assert page.locator('#music-cover-grid article').count()==3
        assert page.locator('#music-tabs strong').all_text_contents()==['MUSIC VIDEOS','FAN SELECT','ENTERTAINMENT']
        assert page.locator('#music-tabs small').all_text_contents()==['楽曲・歌ってみた', 'ファン厳選', '企画・バラエティ']
        if os.environ.get('PREVIEW_DIR'):
            page.screenshot(path=str(Path(os.environ['PREVIEW_DIR'])/f'activities_{width}.png'),full_page=True)
        page.locator('#music-tab-fan-select').click()
        assert page.locator('#fan-select').is_visible() and not page.locator('#music-videos').is_visible()
        for key,count in [('energy',6),('cool',6),('cute',6),('emotional',6),('favorites',10)]:
            page.locator(f'[data-open-fan="{key}"]').click()
            assert page.locator('#fan-selection-items li').count()==count
            page.locator('#fan-selection-close-bottom').click()
        page.locator('#music-tab-entertainment').click()
        assert not page.locator('#entertainment-empty').is_visible()
        assert page.locator('#entertainment-grid article').count()==9
        assert page.locator('.entertainment-shorts-card a').first.get_attribute('href')=='https://www.youtube.com/@mikoto_songs/shorts'
        assert not page.locator('#fan-select').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        if os.environ.get('PREVIEW_DIR'):
            page.evaluate('scrollTo(0,0)')
            page.screenshot(path=str(Path(os.environ['PREVIEW_DIR'])/f'entertainment_{width}.png'),full_page=True)
        for hash_value,expected in [('originals','music-videos'),('covers','music-videos'),('fan-select','fan-select'),('entertainment','entertainment')]:
            page.goto(ORIGIN+'music.html#'+hash_value,wait_until='domcontentloaded')
            assert page.locator('#'+expected).is_visible(),hash_value
        page.goto(ORIGIN+'music.html#music-archive',wait_until='domcontentloaded')
        page.wait_for_url('**/music-archive.html')
        page.goto(ORIGIN+'index.html?page=music.html%23bad',wait_until='domcontentloaded')
        page.goto(ORIGIN+'index.html?page=music.html#fan-select',wait_until='domcontentloaded')
        frame=page.frame_locator('#mikoto-site-frame')
        frame.locator('#fan-select').wait_for(state='visible')
        page.goto(ORIGIN+'index.html?page=music.html#music-archive',wait_until='domcontentloaded')
        frame.locator('#music-archive').wait_for(state='visible')
        fixture=True
        page.goto(ORIGIN+'music.html?test=1#entertainment',wait_until='domcontentloaded')
        assert page.locator('#entertainment-grid article').count()==1
        assert page.locator('#entertainment-grid h3').inner_text()=='Test-only variety video'
        assert not page.locator('#entertainment-empty').is_visible()
        assert page.locator('#entertainment-grid .music-thumb-link').get_attribute('href')=='https://www.youtube.com/watch?v=ABCDEFGHIJK'
        page.close();print(width,'ACTIVITIES functionality passed')
    browser.close()
