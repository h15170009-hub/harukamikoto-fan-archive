"""Browser regression test; requires Playwright + Chromium. No live YouTube requests."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import csv, io, os, json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/music-archive.html'
mock='window.YT={Player:function(el,options){window.mockPlayerEvents=options.events;this.destroy=()=>el.remove();}};window.onYouTubeIframeAPIReady?.();'
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in (1366,390):
        page=browser.new_page(viewport={'width':width,'height':850}); errors=[]; requests=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:requests.append(r.url))
        def route(r):
            if r.request.url.startswith('http://127.0.0.1:'):
                from urllib.parse import urlsplit
                import mimetypes
                f=ROOT/urlsplit(r.request.url).path.lstrip('/')
                if f.is_file():r.fulfill(status=200,content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream',body=f.read_bytes())
                else:r.fulfill(status=404,body='')
            elif r.request.url=='https://www.youtube.com/iframe_api':r.fulfill(content_type='application/javascript',body=mock)
            else:r.fulfill(status=200,content_type='text/html',body='')
        page.route('**/*',route)
        html=(ROOT/'music-archive.html').read_text(encoding='utf-8')
        # Sandbox Chromium disallows loopback navigations, so use a test-only DOM harness.
        # Inject fetch and local-preview flag, leaving actual application logic unchanged.
        files={f.name:f.read_text(encoding='utf-8-sig') for f in (ROOT/'data').iterdir() if f.is_file()}
        # Fixture tests must not depend on the live archive dataset.
        files['music_archive.csv']='URL,配信タイトル,配信日,開始位置,曲名,歌手名\n'
        prefix='<script>window.mockRequests=[];window.mockFiles='+json.dumps(files,ensure_ascii=False)+';window.fetch=async u=>{window.mockRequests.push(String(u));const x=window.mockFiles[String(u).split("/").pop().split("?")[0]];return {ok:x!==undefined,text:async()=>x,json:async()=>JSON.parse(x)}};'+mock+'</script>'
        html=html.replace('</head>',prefix+'</head>',1).replace("const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)||location.protocol==='file:';","const local=true;")
        music=(ROOT/'music.html').read_text(encoding='utf-8').replace('</head>',prefix+'</head>',1)
        page.set_content(music,wait_until='domcontentloaded')
        assert page.locator('#originals').is_visible() and page.locator('#covers').is_visible() and page.locator('#music-archive').count()==0
        assert not page.evaluate("window.mockRequests.some(r=>r.includes('music_archive.csv'))")
        for t in ('fan-select','entertainment','music-videos'):
            page.locator('#music-tab-'+t).click();assert page.locator('#'+t).is_visible()
        assert page.locator('.music-archive-link').get_attribute('href')=='music-archive.html'
        page.set_content(html,wait_until='domcontentloaded')
        assert page.locator('#music-archive').is_visible()
        page.wait_for_function("!document.querySelector('#ma-search').disabled")
        assert page.locator('#ma-player').is_visible() == (width > 780)
        assert page.locator('#ma-search').bounding_box()['y'] < 700
        assert '準備中' in page.locator('#ma-songs').inner_text()
        # optional actual research file only for private local tests; no research data bundled.
        actual=os.environ.get('MIKOTO_TEST_CSV')
        if actual:
            page.locator('#ma-file').set_input_files(actual)
            page.wait_for_function("document.querySelectorAll('.ma-song-button').length>1000")
            count=page.locator('.ma-song-button').count()
            assert count==1169,count
            # Each field must find matching records and not unrelated rows.
            for term,expected in [('ちいさなやぼう','小さな野望'),('じゅうおうせな','小さな野望'),('ふぁいてぃんぐまいうぇい','Fighting My Way'),('よあそび','アイドル')]:
                page.locator('#ma-search').fill(term)
                assert expected in page.locator('.ma-song-button').evaluate_all('(buttons)=>buttons.map(b=>b.dataset.song)'), (term,expected)
            page.locator('#ma-search').fill('20251201')
            assert page.locator('.ma-song-button').count()>0
            page.locator('.ma-song-button').first.click()
            assert all(row[1]=='2025-12-01' for row in page.locator('.ma-record').evaluate_all('(rows)=>rows.map(r=>Array.from(r.children).map(c=>c.textContent))'))
            page.locator('#ma-search').fill('2025-12-01')
            assert page.locator('.ma-song-button').count()>0
            page.locator('#ma-search').fill('朝活')
            assert page.locator('.ma-song-button').count()>0
            page.locator('.ma-song-button').first.click()
            assert all('朝活' in row[0] for row in page.locator('.ma-record').evaluate_all('(rows)=>rows.map(r=>Array.from(r.children).map(c=>c.textContent))'))
            page.locator('#ma-search').fill('小さな野望')
            page.locator('.ma-song-button').filter(has_text='小さな野望').click()
        else:
            b=io.StringIO();w=csv.writer(b);w.writerow(['URL','配信タイトル','配信日','開始位置','曲名','歌手名']);w.writerows([['https://www.youtube.com/watch?v=abcdefghijk','Test, "タイトル"','2025-01-01','00:01:30','テスト曲','テスト歌手'],['https://youtu.be/12345678901','Test 2','','01:02:03','テスト曲','']]+[['https://youtu.be/12345678901','Test','','00:00:30',f'曲{i}',''] for i in range(70)])
            page.locator('#ma-file').set_input_files({'name':'test.csv','mimeType':'text/csv','buffer':b.getvalue().encode('utf-8-sig')})
            page.wait_for_function("document.querySelectorAll('.ma-song-button').length===71")
            for query in ['てすと','TEST','20250101','テスト歌手']:
                page.locator('#ma-search').fill(query);assert page.locator('.ma-song-button').count()>=1
                page.locator('.ma-song-button').filter(has_text='テスト曲').click()
                if query in ['20250101','テスト歌手']: assert page.locator('.ma-record').count()==1
            page.locator('#ma-search').fill('てすと');assert page.locator('.ma-song-button').count()==1
            page.locator('.ma-song-button').click()
        assert page.locator('.ma-columns span').all_text_contents()==['枠タイトル','配信日','曲名','歌手']
        page.locator('.ma-record').first.click()
        frame=page.locator('#ma-youtube-player');assert 'start=' in frame.get_attribute('src')
        assert page.locator("#ma-player").is_visible()
        if not actual:assert 'start=90' in frame.get_attribute('src')
        assert 't=' in page.locator('#ma-external').get_attribute('href')
        page.wait_for_function('!!window.mockPlayerEvents');page.evaluate('window.mockPlayerEvents.onError({data:150})')
        assert '150' in page.locator('#ma-error').inner_text()
        assert page.locator('#ma-external').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1')
        if width==1366 and os.environ.get('MIKOTO_SCREENSHOT'): page.screenshot(path=os.environ['MIKOTO_SCREENSHOT'])
        page.set_content(music,wait_until='domcontentloaded');assert page.locator('#ma-youtube-player').count()==0
        page.set_content(html,wait_until='domcontentloaded')
        page.wait_for_function("!document.querySelector('#ma-search').disabled")
        b=io.StringIO();w=csv.writer(b);w.writerow(['URL','配信タイトル','配信日','開始位置','曲名','歌手名','曲名（ひらがな）','歌手名（ひらがな）']);w.writerows([
            ['https://youtu.be/abcdefghijk','朝活歌枠','2025-12-01','00:00:30','青と夏','Mrs. GREEN APPLE','あおとなつ','みせすぐりーんあっぷる'],
            ['https://youtu.be/abcdefghijk','夜歌枠','2025-12-02','00:00:40','青と夏','Mrs. GREEN APPLE','あおとなつ','みせすぐりーんあっぷる'],
            ['https://youtu.be/12345678901','夜歌枠','2025-12-01','00:01:30','アイドル','YOASOBI','あいどる','よあそび']])
        page.locator('#ma-file').set_input_files({'name':'and-or.csv','mimeType':'text/csv','buffer':b.getvalue().encode('utf-8-sig')})
        page.wait_for_function("document.querySelectorAll('.ma-song-button').length===2 && [...document.querySelectorAll('.ma-song-button')].every(e=>['青と夏','アイドル'].includes(e.dataset.song))")
        assert sorted(page.locator('.ma-song-button').all_text_contents())==sorted(['青と夏（2回）','アイドル（1回）'])
        page.locator('#ma-search').fill('あおとなつ　20251201  朝活')
        assert page.locator('.ma-song-button').all_text_contents()==['青と夏（1回）']
        page.locator('.ma-song-button').click();assert page.locator('.ma-record').count()==1
        page.locator('#ma-search').fill('朝活 20251202');assert page.locator('.ma-song-button').count()==0 # not across separate performances
        page.locator('#ma-search').fill('あおとなつ よあそび');assert page.locator('.ma-song-button').count()==0
        page.locator('#ma-filters summary').click()
        page.locator('#ma-mode label').filter(has_text='OR').click();assert page.locator('.ma-song-button').count()==2
        page.locator('#ma-search').fill('朝活 よあそび');assert page.locator('.ma-song-button').count()==2
        page.locator('.ma-song-button').filter(has_text='青と夏').click();assert page.locator('.ma-record').count()==1
        page.locator('#ma-mode label').filter(has_text='AND').click();assert page.locator('.ma-song-button').count()==0
        page.locator('#ma-search').fill('　 ');assert page.locator('.ma-song-button').count()==2
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1')
        # Extended search: exclusion has priority, dates inclusive, sorting uses matched rows.
        page.locator('#ma-search').fill('あおとなつ よあそび -朝活')
        assert page.locator('.ma-song-button').count()==0
        page.locator('#ma-mode label').filter(has_text='OR').click()
        assert page.locator('.ma-song-button').count()==2
        page.locator('.ma-song-button').filter(has_text='青と夏').click()
        assert page.locator('.ma-record').count()==1 and '夜歌枠' in page.locator('.ma-record').inner_text()
        assert '2曲 / 2件' in page.locator('#ma-count').inner_text()
        page.locator('#ma-search').fill('－朝活')
        assert '2曲 / 2件' in page.locator('#ma-count').inner_text()
        page.locator('#ma-clear').click()
        assert '2曲 / 3件' in page.locator('#ma-count').inner_text()
        assert page.locator('#ma-mode input[value=and]').is_checked()
        page.locator('#ma-sort').select_option('count-desc')
        assert page.locator('.ma-song-button').all_text_contents()==['青と夏（2回）','アイドル（1回）']
        page.locator('#ma-sort').select_option('count-asc')
        assert page.locator('.ma-song-button').all_text_contents()==['アイドル（1回）','青と夏（2回）']
        page.locator('#ma-sort').select_option('latest')
        assert page.locator('.ma-song-button').all_text_contents()==['青と夏（2回）','アイドル（1回）']
        page.locator('#ma-sort').select_option('oldest')
        assert page.locator('.ma-song-button').all_text_contents()==['アイドル（1回）','青と夏（2回）']
        if not page.locator('#ma-from').is_visible(): page.locator('#ma-filters summary').click()
        page.locator('#ma-from').fill('2025-12-02')
        assert page.locator('.ma-song-button').all_text_contents()==['青と夏（1回）']
        assert '1曲 / 1件' in page.locator('#ma-count').inner_text()
        page.locator('#ma-to').fill('2025-12-01')
        assert '開始日は終了日以前' in page.locator('#ma-songs').inner_text()
        page.locator('#ma-from').fill('2025-12-01')
        assert '2曲 / 2件' in page.locator('#ma-count').inner_text()
        page.locator('#ma-search').fill('2025-12-01 -朝活')
        assert page.locator('.ma-song-button').all_text_contents()==['アイドル（1回）']
        page.locator('#ma-clear').click()
        assert page.locator('#ma-from').input_value()=='' and page.locator('#ma-to').input_value()==''
        assert page.locator('#ma-sort').input_value()=='name' and '2曲 / 3件' in page.locator('#ma-count').inner_text()
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1')
        assert not errors,errors
        page.close();print(width,'MUSIC archive test passed')
    browser.close()
finally:server.shutdown()
