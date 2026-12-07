from pathlib import Path
import importlib.util
import json
import tempfile
import unittest

root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('sync',root/'scripts'/'update_youtube_data.py')
sync=importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync)

WEEKLY='PLH5YqDbnJYhFlowABgehNdtG1Vkd4U43j'
COVERS='PLH5YqDbnJYhH9zAjgDGXLmRh9oBA2cblq'
IDS=['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc','ddddddddddd','eeeeeeeeeee','ffffffffff_']

def fixture_request(endpoint, params, key):
    assert key=='mock-only-key'
    if endpoint=='playlistItems':
        if params['playlistId']==WEEKLY:
            if params.get('pageToken')=='page2':
                return {'items':[{'contentDetails':{'videoId':IDS[2]}}]}
            return {'items':[{'contentDetails':{'videoId':IDS[0]}},{'contentDetails':{'videoId':IDS[1]}}], 'nextPageToken':'page2'}
        if params['playlistId']==COVERS:
            return {'items':[{'contentDetails':{'videoId':x}} for x in (IDS[0],IDS[3],IDS[4],IDS[5])]}
    if endpoint=='videos':
        stats={IDS[0]:11,IDS[1]:999,IDS[2]:2,IDS[3]:17,IDS[4]:80,IDS[5]:9999}
        return {'items':[{'id':x,'snippet':{'title':f'TEST: {x}','thumbnails':{'high':{'url':f'https://i.ytimg.com/vi/{x}/hqdefault.jpg'}}},'statistics':{'viewCount':str(stats[x])},'status':{'embeddable':True,'privacyStatus':'public'}} for x in params['id'].split(',') if x in stats]}
    raise AssertionError('Unexpected YouTube endpoint')

class SyncTests(unittest.TestCase):
    def setUp(self):
        self.config={'weekly':{'playlistId':WEEKLY,'limit':3},'covers':{'playlistId':COVERS,'limit':3}}

    def test_fetch_pagination_and_rank(self):
        output=sync.build_data(self.config,'mock-only-key',fixture_request,'2026-12-07T00:00:00Z')
        self.assertEqual([v['id'] for v in output['weekly_picks.json']['videos']],IDS[:3])
        self.assertEqual([v['viewCount'] for v in output['cover_top3.json']['videos']],[9999,80,17])
        self.assertEqual(output['cover_top3.json']['playlistId'],COVERS)
        self.assertEqual(output['cover_top3.json']['status'],'ready')
        with tempfile.TemporaryDirectory() as directory:
            sync.write_data(output,Path(directory))
            saved=json.loads((Path(directory)/'cover_top3.json').read_text())
            self.assertEqual([v['id'] for v in saved['videos']],[IDS[5],IDS[4],IDS[3]])

    def test_failure_does_not_erase_previous_data(self):
        with tempfile.TemporaryDirectory() as directory:
            original='{"status":"ready","videos":["previous"]}\n'
            previous=Path(directory)/'weekly_picks.json'
            previous.write_text(original)
            def fail(*a): raise sync.SyncError('Test API unavailable')
            with self.assertRaises(sync.SyncError):
                sync.build_data(self.config,'mock-only-key',fail)
            self.assertEqual(previous.read_text(),original)

    def test_missing_fewer_than_three_covers_preserves_data(self):
        def few(endpoint,params,key):
            result=fixture_request(endpoint,params,key)
            if endpoint=='playlistItems' and params['playlistId']==COVERS:
                result['items']=result['items'][:2]
            return result
        with self.assertRaisesRegex(sync.SyncError,'fewer than 3'):
            sync.build_data(self.config,'mock-only-key',few)

    def test_private_video_skipped(self):
        def private(endpoint,params,key):
            result=fixture_request(endpoint,params,key)
            if endpoint=='videos':
                for item in result['items']:
                    if item['id']==IDS[1]:item['status']['privacyStatus']='private'
            return result
        out=sync.build_data(self.config,'mock-only-key',private)
        self.assertEqual([v['id'] for v in out['weekly_picks.json']['videos']],[IDS[0],IDS[2]])

if __name__=='__main__':unittest.main()
