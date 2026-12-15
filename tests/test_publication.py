from datetime import datetime, timezone
from pathlib import Path
import importlib.util
import json
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('build_pages',ROOT/'scripts/build_pages.py')
bp=importlib.util.module_from_spec(spec)
spec.loader.exec_module(bp)
BEFORE=datetime.fromisoformat('2026-12-31T23:59:59+09:00')
AFTER=datetime.fromisoformat('2027-01-01T00:00:00+09:00')

class PublicationTests(unittest.TestCase):
    def test_modes_and_boundary(self):
        c={'mode':'auto','launch_at':'2027-01-01T00:00:00+09:00'}
        self.assertEqual(bp.publication(c, BEFORE)[0],'preparing')
        self.assertEqual(bp.publication(c, AFTER)[0],'live')
        self.assertEqual(bp.publication(c, AFTER.astimezone(timezone.utc))[0],'live')
        for mode, now in [('live', BEFORE),('preparing', AFTER)]:
            self.assertEqual(bp.publication({**c,'mode':mode}, now)[0],mode)
        with self.assertRaises(ValueError): bp.publication({**c,'mode':'typo'}, BEFORE)
        with self.assertRaises(ValueError): bp.publication({**c,'launch_at':'2027-01-01T00:00:00'}, BEFORE)

    def test_build_both_modes(self):
        with tempfile.TemporaryDirectory() as tmp:
            preparing=Path(tmp)/'preparing'
            live=Path(tmp)/'live'
            self.assertEqual(bp.build(ROOT, preparing, BEFORE),'preparing')
            self.assertEqual({p.name for p in preparing.iterdir()}, {'index.html','404.html','robots.txt','.nojekyll'})
            for p in ('index.html','404.html'):
                text=(preparing/p).read_text()
                self.assertIn('noindex,nofollow',text)
                self.assertIn('2027.01.01',text)
                self.assertNotIn('{{',text)
            self.assertEqual(bp.build(ROOT, live, AFTER),'live')
            for p in (*bp.PAGES,'robots.txt','sitemap.xml','data/weekly_picks.json','data/cover_top3.json','data/music_archive.csv'):
                self.assertEqual((ROOT/p).read_bytes(),(live/p).read_bytes())
            with self.assertRaises(ValueError): bp.build(ROOT, live, BEFORE)

    def test_manual_maintenance_after_launch(self):
        import shutil
        with tempfile.TemporaryDirectory() as tmp:
            source=Path(tmp)/'source'
            (source/'config').mkdir(parents=True)
            shutil.copytree(ROOT/'templates',source/'templates')
            (source/'config/publication.json').write_text(json.dumps({'mode':'preparing','launch_at':'2027-01-01T00:00:00+09:00'}))
            target=Path(tmp)/'output'
            self.assertEqual(bp.build(source,target,AFTER),'preparing')
            text=(target/'index.html').read_text()
            self.assertIn('MAINTENANCE',text)
            self.assertNotIn('GRAND OPEN',text)
            self.assertFalse((target/'sitemap.xml').exists())

if __name__=='__main__': unittest.main()
