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
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium' if Path('/usr/lib/chromium/chromium').is_file() else None,args=['--no-sandbox'])
    for width in (1280,390):
        page=browser.new_page(viewport={'width':width,'height':820})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        def serve(route):
            path=route.request.url.removeprefix('https://preview.test/')
            if path in ('index.html','music.html'):
                route.fulfill(path=root/path,content_type='text/html; charset=utf-8')
            elif path in ('data/weekly_picks.json','data/cover_top3.json'):
                route.fulfill(json=data[path.split('/')[-1]])
            else:
                route.abort()
        page.route('**/*',serve)
        for name in ('index.html','music.html'):
            page.goto('https://preview.test/'+name,wait_until='domcontentloaded')
            if name=='index.html':
                page.wait_for_function('document.querySelectorAll("#home-weekly-videos .is-ready").length===3')
                titles=page.locator('#home-weekly-videos h4').all_text_contents()
                assert len(titles)==3 and titles[0].startswith('TEST:'), titles
                assert '公式プレイリストから自動表示中' in page.locator('#home-weekly-status').inner_text()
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
