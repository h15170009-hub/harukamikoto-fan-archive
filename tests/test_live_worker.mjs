import assert from 'node:assert/strict';
import {refresh,handle,KEY,extractVideos} from '../worker-live-status/worker.mjs';
const id='7CuQMoZxh6s',id2='dY9A6CwcGc8',channelId='UC'+'a'.repeat(22),uploads='UU'+'a'.repeat(22);
const t=Date.parse('2026-12-18T00:00:00Z'),iso=x=>new Date(x).toISOString();
const storage=new Map();
let calls=[],writes=0,phase='upcoming',failVideos=false,failSearch=false;
const env={LIVE_STATUS:{async get(k){return storage.has(k)?JSON.parse(storage.get(k)):null},async put(k,v){writes++;storage.set(k,v)}}};
function video(vid,phase,channel=channelId,privacy='public'){
 const d={scheduledStartTime:iso(t+10*60000)};
 if(phase==='live'||phase==='ended')d.actualStartTime=iso(t+120000);
 if(phase==='ended')d.actualEndTime=iso(t+240000);
 return {id:vid,snippet:{title:'歌枠 <script>',channelId:channel,liveBroadcastContent:phase==='ended'?'none':phase},status:{privacyStatus:privacy},liveStreamingDetails:d};
}
const request=async(_env,method,params)=>{
 calls.push({method,params});
 if(method==='channels')return [{id:channelId,contentDetails:{relatedPlaylists:{uploads}}}];
 if(method==='playlistItems')return []; // upcoming is not guaranteed to appear in uploads
 if(method==='search'){
  if(failSearch)throw Error('search unavailable');
  return params.eventType==='upcoming'?[{id:{videoId:id}}]:[];
 }
 if(method==='videos'){
  if(failVideos)throw Error('details unavailable');
  assert(params.id.includes(id),'known upcoming/live ID must be checked again');
  return [video(id,phase),video(id2,'live','UC'+'b'.repeat(22)),video(id2,'live',channelId,'unlisted')];
 }
 throw Error('Unexpected route');
};
let result=await refresh(env,t,request);
assert.equal(result.state,'upcoming');assert.equal(result.video.id,id);assert.equal(writes,1);
assert.equal(calls.filter(x=>x.method==='search').length,2);
calls=[];phase='live';result=await refresh(env,t+120000,request);
assert.equal(result.state,'live');assert.equal(result.video.startedAt,iso(t+120000));assert.equal(writes,2);
assert.equal(calls.filter(x=>x.method==='search').length,0);
const getter=()=>new Request('https://example.test/api/live-status');
const before=calls.length;
let res=await handle(getter(),env,t+130000);assert.equal(res.status,200);assert.equal((await res.json()).state,'live');assert.equal(calls.length,before);
assert.equal(res.headers.get('Access-Control-Allow-Origin'),'*');
phase='ended';result=await refresh(env,t+240000,request);
assert.equal(result.state,'idle');assert.equal(result.lastEnded.id,id);assert.equal(result.lastEnded.endedAt,iso(t+240000));
assert.equal((await handle(getter(),env,t+240000+420001)).status,503);
assert.equal((await handle(new Request('https://example.test/api/live-status',{method:'POST'}),env,t)).status,405);
assert.equal((await handle(new Request('https://example.test/unknown'),env,t)).status,404);
assert.equal((await handle(getter(),{LIVE_STATUS:{get:async()=>null}},t)).status,503);
// An API failure preserves the timestamp and cannot falsely announce an end.
phase='live';storage.set(KEY,JSON.stringify({...JSON.parse(storage.get(KEY)),public:{version:1,state:'live',video:{id,title:'歌枠',startedAt:iso(t+120000)},checkedAt:iso(t+120000),lastEnded:null},candidates:[id]}));
failVideos=true;
await assert.rejects(refresh(env,t+360000,request),/Video details/);
assert.equal(JSON.parse(storage.get(KEY)).public.checkedAt,iso(t+120000));
assert.equal(JSON.parse(storage.get(KEY)).public.state,'live');
// Reject private and off-channel activity.
assert.equal(extractVideos([video(id2,'live','UC'+'b'.repeat(22)),video(id,'live',channelId,'private')],channelId,t+120000).live.length,0);
console.log('PASS live Worker: search, upcoming→live→confirmed end, quota isolation, stale/error handling, channel filtering');
