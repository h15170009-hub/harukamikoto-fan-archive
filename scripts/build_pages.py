#!/usr/bin/env python3
"""Build only the chosen publication mode; never publish repository sources."""
import argparse
from datetime import datetime, timedelta, timezone
from pathlib import Path
import json
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
JST = timezone(timedelta(hours=9))
PAGES = ('index.html','about.html','charm.html','guide.html','history.html','music.html','music-archive.html','birthday.html','kotomi.html','kotomi-about.html')


def publication(config, now):
    if not isinstance(config, dict) or set(config) != {'mode', 'launch_at'}:
        raise ValueError('publication.json must contain mode and launch_at')
    mode = config['mode']
    if mode not in ('auto', 'preparing', 'live'):
        raise ValueError('Unknown publication mode: '+str(mode))
    launch = datetime.fromisoformat(config['launch_at'])
    if launch.utcoffset() is None or now.utcoffset() is None:
        raise ValueError('Timezone is required')
    return ('live' if now >= launch else 'preparing') if mode == 'auto' else mode, launch.astimezone(JST)


def build(source, output, now):
    source, output = Path(source).resolve(), Path(output).resolve()
    config = json.loads((source/'config/publication.json').read_text(encoding='utf-8-sig'))
    mode, launch = publication(config, now)
    print(f'config/publication.json: {config["mode"]} -> {mode} at {now.astimezone(JST).isoformat()}', flush=True)
    # A fresh directory prevents a previous live build leaking into preparing mode.
    if output.exists():
        if not output.is_dir() or any(output.iterdir()):
            raise ValueError('Output directory must be empty or absent: '+str(output))
    else:
        output.mkdir(parents=True)
    if mode == 'live':
        for file in (*PAGES, 'sitemap.xml', 'robots.txt'):
            shutil.copy2(source/file, output/file)
        for directory in ('assets', 'data'):
            shutil.copytree(source/directory, output/directory)
    else:
        template = (source/'templates/preparing.html').read_text(encoding='utf-8')
        upcoming = now < launch
        date_box = (f'<div class="datebox"><time class="date" datetime="{launch.isoformat()}">'
                    f'{launch:%Y.%m.%d}</time><span class="open">GRAND OPEN / {launch:%H:%M} JST</span></div>') if upcoming else ''
        html = (template.replace('{{STATUS_JA}}', '公開準備中' if upcoming else 'メンテナンス中')
                .replace('{{STATUS_EN}}', 'COMING SOON' if upcoming else 'MAINTENANCE')
                .replace('{{DATE_BOX}}', date_box)
                .replace('{{MESSAGE}}', 'ただいま正式公開に向けて準備中です。<br>公開まで、どうぞお楽しみに！' if upcoming
                         else 'ただいまサイトのメンテナンス中です。<br>再開までお待ちください。'))
        (output/'index.html').write_text(html.replace('{{BACK_LINK}}',''), encoding='utf-8')
        (output/'404.html').write_text(html.replace('{{BACK_LINK}}','<a class="back" href="/">トップページへ戻る</a>'), encoding='utf-8')
        # Permit crawlers to read noindex and missing-page HTTP statuses.
        (output/'robots.txt').write_text('User-agent: *\nAllow: /\n', encoding='utf-8')
    # Existing optional Google HTML verification files remain available in both modes.
    for file in source.glob('google*.html'):
        if file.is_file() and re.fullmatch(r'google[0-9a-fA-F]+\.html', file.name):
            shutil.copy2(file, output/file.name)
    (output/'.nojekyll').touch()
    if mode == 'live':
        subprocess.run([sys.executable, str(source/'scripts/validate_site.py'), '--site', str(output)], check=True)
    else:
        expected = {'index.html','404.html','robots.txt','.nojekyll'}
        for file in output.iterdir():
            if file.name not in expected and not (file.is_file() and re.fullmatch(r'google[0-9a-fA-F]+\.html', file.name)):
                raise ValueError('Unexpected preparing-mode output: '+file.name)
        for file in ('index.html','404.html'):
            html = (output/file).read_text(encoding='utf-8')
            if '<meta name="robots" content="noindex,nofollow">' not in html or '{{' in html:
                raise ValueError('Invalid preparing page: '+file)
    print(f'Publication mode: {mode} (configured: {config["mode"]}; launch: {launch.isoformat()})', flush=True)
    return mode


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    build(ROOT, args.output, datetime.now(timezone.utc))
