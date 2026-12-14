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
# This browser test injects a fake fetch implementation into a test-only HTML copy.
prefix='<script>window.fetch=(url)=>Promise.resolve({ok:true,json:()=>Promise.resolve(window.__testData[String(url).includes("cover_top3")?"cover_top3.json":"weekly_picks.json"])}); window.__testData='+json.dumps(data,ensure_ascii=False)+';</script>'
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in (1280,390):
        page=browser.new_page(viewport={'width':width,'height':820})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        for name in ('index.html','music.html'):
            html=(root/name).read_text(encoding='utf-8')
            html=html.replace('<script>',prefix+'<script>',1)
            html=html.replace("location.protocol === 'http:' || location.protocol === 'https:'","true")
            html=html.replace("location.protocol==='https:'||location.protocol==='http:'","true")
            page.set_content(html,wait_until='domcontentloaded')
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
