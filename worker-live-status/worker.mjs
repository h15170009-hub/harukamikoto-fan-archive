/* Separate Cloudflare Worker, no birthday database or routes are changed. */
const KEY='mikoto-live-snapshot-v1';
const VIDEO=/^[A-Za-z0-9_-]{11}$/;
const CHANNEL=/^UC[A-Za-z0-9_-]{22}$/;
const PLAYLIST=/^UU[A-Za-z0-9_-]{22}$/;
const MAX_AGE=7*60*1000;
const LIVE_DISCOVERY=30*60*1000;
const UPCOMING_DISCOVERY=60*60*1000;
const DAY=24*60*60*1000;
const time=v=>typeof v==='string'?Date.parse(v):NaN;
const iso=now=>new Date(now).toISOString();
const validId=id=>typeof id==='string'&&VIDEO.test(id);
const unique=ids=>[...new Set(ids.filter(validId))];
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Allow-Headers':'Accept','X-Content-Type-Options':'nosniff'};
function reply(value,status=200){
  return new Response(JSON.stringify(value),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8','Cache-Control':status===200?'public, max-age=30':'no-store'}});
}
async function youtube(env,endpoint,params){
  if(!env.YOUTUBE_API_KEY)throw new Error('Missing YOUTUBE_API_KEY');
  const url=new URL('https://www.googleapis.com/youtube/v3/'+endpoint);
  for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
  url.searchParams.set('key',env.YOUTUBE_API_KEY);
  let res;
  try{res=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)})}
  catch(_){throw new Error('YouTube request failed: '+endpoint)}
  if(!res.ok)throw new Error('YouTube HTTP '+res.status+': '+endpoint);
  const data=await res.json();
  if(!data||!Array.isArray(data.items))throw new Error('Invalid YouTube result: '+endpoint);
  return data.items;
}
function extractVideos(items,channelId,now){
  const live=[],upcoming=[],ended=[];
  for(const v of items){
    if(!validId(v.id)||v.snippet?.channelId!==channelId||v.status?.privacyStatus!=='public')continue;
    const s=v.snippet,d=v.liveStreamingDetails;
    if(!d)continue;
    const title=typeof s.title==='string'?s.title.trim().slice(0,300):'';
    if(!title)continue;
    const basic={id:v.id,title};
    if(Number.isFinite(time(d.actualEndTime))){
      ended.push({...basic,endedAt:d.actualEndTime});continue;
    }
    if(s.liveBroadcastContent==='live'&&Number.isFinite(time(d.actualStartTime))&&time(d.actualStartTime)<=now+120000){
      live.push({...basic,startedAt:d.actualStartTime});continue;
    }
    if(s.liveBroadcastContent==='upcoming'&&Number.isFinite(time(d.scheduledStartTime))){
      upcoming.push({...basic,scheduledAt:d.scheduledStartTime});
    }
  }
  live.sort((a,b)=>time(b.startedAt)-time(a.startedAt));
  upcoming.sort((a,b)=>time(a.scheduledAt)-time(b.scheduledAt));
  return {live,upcoming,ended};
}
async function refresh(env,now=Date.now(),request=youtube){
  if(!env.LIVE_STATUS)throw new Error('Missing LIVE_STATUS binding');
  const old=await env.LIVE_STATUS.get(KEY,'json')||{};
  let channelId=old.channelId,uploads=old.uploads;
  if(!CHANNEL.test(channelId||'')||!PLAYLIST.test(uploads||'')){
    const channels=await request(env,'channels',{part:'id,contentDetails',forHandle:env.YOUTUBE_HANDLE||'@mikoto_songs'});
    const c=channels[0];
    channelId=c?.id;uploads=c?.contentDetails?.relatedPlaylists?.uploads;
    if(!CHANNEL.test(channelId||'')||!PLAYLIST.test(uploads||''))throw new Error('Channel uploads not found');
  }
  // Query recent uploads and recheck known scheduled/live IDs every two minutes.
  // Upcoming/unscheduled streams may not be in uploads; periodic search supplements discovery.
  let recent=[],recentOk=false;
  try{
    recent=(await request(env,'playlistItems',{part:'contentDetails',playlistId:uploads,maxResults:15})).map(v=>v.contentDetails?.videoId);recentOk=true;
  }catch(error){console.warn('Recent uploads check unavailable:',error.message)}
  let liveSearchAt=Number(old.liveSearchAt)||0,upcomingSearchAt=Number(old.upcomingSearchAt)||0;
  let liveFound=[],upcomingFound=[],searchOk=false;
  // Fixed UTC buckets; at most 48 live + 24 upcoming searches/day in a single Worker.
  // Save attempted bucket even on search failure to prevent rapid retries.
  if(Math.floor(now/LIVE_DISCOVERY)>Math.floor(liveSearchAt/LIVE_DISCOVERY)){
    liveSearchAt=now;
    try{liveFound=(await request(env,'search',{part:'snippet',channelId,type:'video',eventType:'live',maxResults:25})).map(v=>v.id?.videoId);searchOk=true}
    catch(error){console.warn('Live discovery unavailable:',error.message)}
  }
  if(Math.floor(now/UPCOMING_DISCOVERY)>Math.floor(upcomingSearchAt/UPCOMING_DISCOVERY)){
    upcomingSearchAt=now;
    try{upcomingFound=(await request(env,'search',{part:'snippet',channelId,type:'video',eventType:'upcoming',maxResults:25})).map(v=>v.id?.videoId);searchOk=true}
    catch(error){console.warn('Upcoming discovery unavailable:',error.message)}
  }
  const known=Array.isArray(old.candidates)?old.candidates:[];
  const ids=unique([old.public?.state==='live'?old.public.video?.id:null,...known,...liveFound,...upcomingFound,...recent]).slice(0,100);
  if(!ids.length&&!recentOk&&!searchOk){
    await env.LIVE_STATUS.put(KEY,JSON.stringify({...old,channelId,uploads,liveSearchAt,upcomingSearchAt}));
    throw new Error('All discovery checks unavailable');
  }
  // Do not advertise old data as freshly verified after a detailed API failure.
  let details=[];
  try{
    for(let i=0;i<ids.length;i+=50)details.push(...await request(env,'videos',{part:'snippet,status,liveStreamingDetails',id:ids.slice(i,i+50).join(',')}));
  }catch(error){
    await env.LIVE_STATUS.put(KEY,JSON.stringify({...old,channelId,uploads,liveSearchAt,upcomingSearchAt,candidates:ids}));
    throw new Error('Video details check failed');
  }
  const {live,upcoming,ended}=extractVideos(details,channelId,now);
  // Retain an end marker only when YouTube has actually reported an end for a previously tracked live ID.
  const previousLive=old.public?.state==='live'?old.public.video:old.trackedLive;
  const confirmed=previousLive?ended.find(v=>v.id===previousLive.id):null;
  const lastEnded=confirmed?{id:confirmed.id,endedAt:confirmed.endedAt}:
    (old.public?.lastEnded&&now-time(old.public.lastEnded.endedAt)<DAY?old.public.lastEnded:null);
  // Ignore clearly abandoned old schedules. If a stream is late, the client shows 開始待ち for up to 3h.
  const next=upcoming.find(v=>time(v.scheduledAt)>=now-3*60*60*1000);
  const current=live[0];
  const state=current?'live':next?'upcoming':'idle';
  const publicStatus={version:1,state,checkedAt:iso(now),video:current||next||null,lastEnded};
  const snapshot={channelId,uploads,liveSearchAt,upcomingSearchAt,
    candidates:unique([...live.map(v=>v.id),...upcoming.map(v=>v.id),previousLive&&!confirmed?previousLive.id:null]).slice(0,60),
    trackedLive:current||(!confirmed?previousLive:null)||null,public:publicStatus};
  await env.LIVE_STATUS.put(KEY,JSON.stringify(snapshot));
  return publicStatus;
}
async function handle(request,env,now=Date.now()){
  const path=new URL(request.url).pathname;
  if(path!=='/api/live-status')return reply({error:'not found'},404);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='GET')return reply({error:'method not allowed'},405);
  try{
    const data=(await env.LIVE_STATUS.get(KEY,'json'))?.public;
    if(!data || !Number.isFinite(time(data.checkedAt))||now-time(data.checkedAt)>MAX_AGE||time(data.checkedAt)>now+120000)return reply({version:1,state:'unknown'},503);
    // A GET never calls YouTube, preventing visitors from using up API quota.
    return reply(data);
  }catch(_){return reply({version:1,state:'unknown'},503)}
}
export {refresh,handle,extractVideos,KEY};
export default{
 fetch(request,env){return handle(request,env)},
 async scheduled(event,env,ctx){
  try{await refresh(env,event.scheduledTime||Date.now())}
  catch(error){console.warn('Live status sync failed:',error.message)}
 }
};
