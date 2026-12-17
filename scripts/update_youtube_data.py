#!/usr/bin/env python3
"""Sync two public playlists with YouTube Data API v3; no API key enters the site.

Run by GitHub Actions with YOUTUBE_API_KEY stored in GitHub Actions secrets.
This code uses only Python's standard library. JSON files are changed only after
both playlists are fetched and validated successfully; errors preserve old data.
"""
from __future__ import annotations
import datetime as dt
import json
import os
from pathlib import Path
import re
import sys
import tempfile
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT = Path(__file__).resolve().parents[1]
CONFIG_FILE = ROOT / 'config' / 'playlists.json'
DATA_DIR = ROOT / 'data'
VIDEO_ID = re.compile(r'^[A-Za-z0-9_-]{11}$')
PLAYLIST_ID = re.compile(r'^[A-Za-z0-9_-]{12,100}$')
BASE_URL = 'https://www.googleapis.com/youtube/v3/'
MAX_PAGES = 150  # Never silently rank a truncated playlist.

class SyncError(Exception):
    pass


def youtube_get(endpoint: str, params: dict, key: str) -> dict:
    # The YouTube API key appears only in the outbound HTTPS request; never log URLs.
    qs = urlencode({**params, 'key': key})
    try:
        with urlopen(Request(BASE_URL + endpoint + '?' + qs,
                             headers={'Accept':'application/json','User-Agent':'MIKOTO-FAN-ARCHIVE/1.0'}), timeout=25) as response:
            return json.load(response)
    except HTTPError as exc:
        # Do not stringify HTTPError: it can leak the API key through its URL.
        raise SyncError(f'YouTube API HTTP {exc.code} ({endpoint}). Check key, API enablement and quota.') from None
    except (URLError, OSError, ValueError, json.JSONDecodeError):
        raise SyncError(f'Unable to fetch valid YouTube API response ({endpoint}).') from None


def playlist_video_ids(playlist_id: str, key: str, request=youtube_get) -> list[str]:
    items = []
    token = None
    pages = 0
    seen_tokens = set()
    while True:
        pages += 1
        if pages > MAX_PAGES:
            raise SyncError(f'Playlist exceeds {MAX_PAGES * 50} entries; full ranking cannot be guaranteed.')
        params = {'part':'contentDetails', 'playlistId':playlist_id, 'maxResults':50}
        if token:
            params['pageToken'] = token
        result = request('playlistItems', params, key)
        for entry in result.get('items', []):
            vid = entry.get('contentDetails', {}).get('videoId', '')
            if VIDEO_ID.fullmatch(str(vid)):
                items.append(vid)
        new_token = result.get('nextPageToken')
        if not new_token:
            break
        if new_token in seen_tokens:
            raise SyncError('YouTube playlist pagination loop detected.')
        seen_tokens.add(new_token)
        token = new_token
    # Preserve playlist order, while de-duplicating individual YouTube videos.
    return list(dict.fromkeys(items))


def video_details(ids: list[str], key: str, request=youtube_get) -> dict[str,dict]:
    result = {}
    for i in range(0, len(ids), 50):
        batch = ids[i:i+50]
        payload = request('videos', {'part':'snippet,statistics,status', 'id':','.join(batch), 'maxResults':50}, key)
        for obj in payload.get('items', []):
            vid = obj.get('id', '')
            stat = obj.get('statistics', {})
            status = obj.get('status', {})
            # Deleted/private videos, videos without view count, and non-embeddable videos are not promoted.
            if vid not in batch or status.get('privacyStatus') not in (None,'public') or status.get('embeddable') is False:
                continue
            try:
                views = int(stat['viewCount'])
            except (ValueError, KeyError, TypeError):
                continue
            if views < 0:
                continue
            sn = obj.get('snippet', {})
            title = str(sn.get('title') or '').strip()
            if not title or title in ('Deleted video', 'Private video'):
                continue
            thumbs = sn.get('thumbnails', {})
            thumbnail = next((thumbs[k].get('url') for k in ('high','medium','default') if thumbs.get(k, {}).get('url')), None)
            result[vid] = {
                'id':vid, 'title':title,
                'thumbnail':thumbnail or f'https://i.ytimg.com/vi/{vid}/hqdefault.jpg',
                'viewCount':views,
            }
    return result


def build_data(config: dict, key: str, request=youtube_get, when: str | None=None) -> dict[str,dict]:
    now = when or dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z')
    for name in ('weekly', 'covers'):
        settings = config[name]
        if not PLAYLIST_ID.fullmatch(settings['playlistId']):
            raise SyncError(f'Invalid {name} playlist ID in config.')
        if settings.get('limit') != 3:
            raise SyncError(f'{name} limit must be 3.')
    weekly_id = config['weekly']['playlistId']
    cover_id = config['covers']['playlistId']
    weekly_ids = playlist_video_ids(weekly_id, key, request)
    cover_ids = playlist_video_ids(cover_id, key, request)
    details = video_details(list(dict.fromkeys(weekly_ids+cover_ids)), key, request)
    weekly = [details[x] for x in weekly_ids if x in details][:3]
    cover = [details[x] for x in cover_ids if x in details]
    cover.sort(key=lambda x:(-x['viewCount'], cover_ids.index(x['id'])))
    cover = cover[:3]
    if not weekly:
        raise SyncError('Weekly playlist has no available videos. Prior data preserved.')
    if len(cover)<3:
        raise SyncError('Cover playlist has fewer than 3 public, embeddable videos. Prior data preserved.')
    return {
        'weekly_picks.json': {'status':'ready','playlistId':weekly_id,'updatedAt':now, 'videos':weekly},
        'cover_top3.json': {'status':'ready','playlistId':cover_id,'updatedAt':now, 'videos':cover},
    }


def write_data(payloads:dict[str,dict], output_dir:Path=DATA_DIR):
    output_dir.mkdir(parents=True,exist_ok=True)
    # Build all JSON strings before writing; the prior successful files stay on API failure.
    data = {name:json.dumps(value,ensure_ascii=False,indent=2)+'\n' for name,value in payloads.items()}
    for name,content in data.items():
        # Atomic replacement per file. Failure to fetch can never partially update files.
        fd, filename = tempfile.mkstemp(prefix='.youtube-', dir=output_dir)
        try:
            with os.fdopen(fd,'w',encoding='utf-8') as out:
                out.write(content)
            os.replace(filename,output_dir/name)
        finally:
            if os.path.exists(filename):os.unlink(filename)


def main():
    key=os.environ.get('YOUTUBE_API_KEY','').strip()
    if not key:
        print('ERROR: YOUTUBE_API_KEY is missing. Add it as a repository Actions secret.',file=sys.stderr)
        return 2
    try:
        config=json.loads(CONFIG_FILE.read_text(encoding='utf-8'))
        payloads=build_data(config,key)
        write_data(payloads)
    except (SyncError, KeyError, OSError, ValueError) as exc:
        print('ERROR:',exc,file=sys.stderr)
        return 1
    print('Updated HOME weekly picks:',len(payloads['weekly_picks.json']['videos']))
    print('Updated ACTIVITIES cover TOP3:',len(payloads['cover_top3.json']['videos']))
    return 0

if __name__=='__main__':
    sys.exit(main())
