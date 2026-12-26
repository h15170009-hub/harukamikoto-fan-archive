"""Browser DOM test: mock YouTube API data, no real network access."""
from pathlib import Path
import sys, json
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import update_youtube_data as sync
from test_youtube_sync import fixture_request, WEEKLY,COVERS

root=Path(__file__).resolve().parents[1]
config={'weekly':{'playlistId':WEEKLY,'limit':3},'covers':{'playlistId':COVERS,'limit':3}}
data=sync.build_data(config,'mock-only-key',fixture_request,'2026-12-07T00:00:00Z')
import os, mimetypes
from urllib.parse import urlsplit
def route_request(route):
    u=urlsplit(route.request.url)
    if u.hostname=='preview.test':
        if u.path in ('/data/weekly_picks.json','/data/cover_top3.json'):
            return route.fulfill(json=data[u.path.split('/')[-1]])
        f=root/u.path.lstrip('/')
        if f.is_file() and f.resolve().is_relative_to(root):
            return route.fulfill(path=f,content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    route.abort()
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in (1280,390):
        page=browser.new_page(viewport={'width':width,'height':820})
        page.route('**/*',route_request)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        for name in ('index.html','music.html'):
            page.goto('https://preview.test/'+name,wait_until='domcontentloaded')
            if name=='index.html':
                page.wait_for_function('document.querySelectorAll("#home-weekly-videos .is-ready").length===3')
                titles=page.locator('#home-weekly-videos h4').all_text_contents()
                assert len(titles)==3 and titles[0].startswith('TEST:'), titles
                assert '3本を自動表示' in page.locator('#home-weekly-status').inner_text()
                print(width,'HOME three mock titles:',titles)
            else:
                page.wait_for_function('document.querySelector("#music-covers-dynamic-description").textContent.includes("集計日")')
                titles=page.locator('#music-cover-grid .music-video-info h3').all_text_contents()
                counts=page.locator('#music-cover-grid .music-video-views').all_text_contents()
                assert titles==['TEST: ffffffffff_','TEST: eeeeeeeeeee','TEST: ddddddddddd'],titles
                assert counts[0].startswith('9,999'),counts
                print(width,'MUSIC ranked three titles:',titles,counts)
        if errors: print('Browser JS errors:',errors)
        assert not errors,errors
        page.close()
    browser.close()
print('Browser DOM test passed with FAKE data; real YouTube API not yet verified.')
