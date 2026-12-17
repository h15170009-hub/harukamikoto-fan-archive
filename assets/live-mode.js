/* HARUKA MIKOTO FAN ARCHIVE / LIVE MODE — public runtime.
 * Only the separate Worker holds the YouTube API key.
 */
(function(){
'use strict';
const API_ENDPOINT='https://mikoto-live-status.h15170009.workers.dev/api/live-status';
const UPCOMING_WINDOW_MS=15*60*1000;
const LATE_WINDOW_MS=3*60*60*1000;
const MAX_AGE_MS=7*60*1000;
const ID=/^[A-Za-z0-9_-]{11}$/;
const time=value=>typeof value==='string'?Date.parse(value):NaN;
const validVideo=v=>v && ID.test(v.id||'') && typeof v.title==='string';
function displayMode(payload,now=Date.now()){
  if(!payload || payload.version!==1 || !Number.isFinite(time(payload.checkedAt)))return 'unknown';
  const age=now-time(payload.checkedAt);
  if(age>MAX_AGE_MS || age < -120000)return 'unknown';
  if(payload.state==='live' && validVideo(payload.video) && Number.isFinite(time(payload.video.startedAt)))return 'live';
  if(payload.state==='upcoming' && validVideo(payload.video)){
    const left=time(payload.video.scheduledAt)-now;
    if(Number.isFinite(left)&&left<=UPCOMING_WINDOW_MS&&left>=-LATE_WINDOW_MS)return 'upcoming';
    return 'idle';
  }
  return payload.state==='idle'?'idle':'unknown';
}
function countdownLabel(scheduledAt,now=Date.now()){
  const left=time(scheduledAt)-now;
  if(!Number.isFinite(left))return '';
  if(left<=0)return '開始待ち';
  const sec=Math.ceil(left/1000);
  const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;
  return '開始まで '+(h?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
function confirmedEnded(payload,lastLive,now=Date.now()){
  if(!lastLive || displayMode(payload,now)==='unknown')return false;
  const end=payload.lastEnded;
  return !!(end&&end.id===lastLive.id&&Number.isFinite(time(end.endedAt))&&time(end.endedAt)>=time(lastLive.startedAt));
}
if(typeof module!=='undefined'&&module.exports){
  module.exports={displayMode,countdownLabel,confirmedEnded,UPCOMING_WINDOW_MS,MAX_AGE_MS};return;
}
if(!document.body || !document.querySelector('.site-header'))return;
const STRIP="<div class=\"live-strip\" id=\"mikoto-lm-live-strip\" aria-label=\"配信状況\">\n <div class=\"container live-strip-inner\">\n  <div class=\"live-strip-status\"><span class=\"live-strip-dot\" aria-hidden=\"true\"></span><span id=\"mikoto-lm-live-badge\">LIVE</span></div>\n  <div class=\"live-strip-copy\"><strong id=\"mikoto-lm-live-status\" role=\"status\" aria-live=\"polite\">春歌みこと 配信中！</strong><span id=\"mikoto-lm-live-title\"></span></div>\n  <div class=\"live-eq\" aria-hidden=\"true\"><i></i><i></i><i></i><i></i></div>\n  <a class=\"live-strip-link\" href=\"https://www.youtube.com/@mikoto_songs/live\" target=\"_blank\" rel=\"noopener noreferrer\">YouTubeへ ↗</a>\n  <button type=\"button\" class=\"live-effects-toggle\" aria-pressed=\"false\">演出 OFF</button>\n </div>\n</div>\n";
const AMBIENT="<div class=\"live-ambient\" aria-hidden=\"true\"><div class=\"live-edge\"></div></div>\n";
const INTRO="<div class=\"live-intro\" id=\"mikoto-lm-live-intro\" data-mode=\"start\" aria-hidden=\"true\">\n <div class=\"live-beams\" aria-hidden=\"true\"><i style=\"--x:8%;--d:.05s;--offset:-15%\"></i><i style=\"--x:27%;--d:.12s;--offset:-10%\"></i><i style=\"--x:50%;--d:0s;--offset:0%\"></i><i style=\"--x:73%;--d:.15s;--offset:10%\"></i><i style=\"--x:92%;--d:.08s;--offset:15%\"></i></div>\n <div class=\"live-intro-ring\" aria-hidden=\"true\"></div>\n <div class=\"festival-decor\" aria-hidden=\"true\"><div class=\"festival-horizon\"></div><div class=\"festival-ribbon top\"></div><div class=\"festival-ribbon bottom\"></div><div class=\"festival-confetti\"><i class=\"spark\" style=\"--x:0.06%;--w:11px;--h:11px;--c:#ff477c;--rad:1px;--t:2.24s;--d:0.26s;--drift:-137px;--spin:-530deg\"></i><i style=\"--x:1.99%;--w:6px;--h:12px;--c:#ffb52d;--rad:1px;--t:3.59s;--d:0.27s;--drift:-93px;--spin:-950deg\"></i><i style=\"--x:4.14%;--w:12px;--h:15px;--c:#fff761;--rad:0px;--t:2.58s;--d:0.48s;--drift:17px;--spin:388deg\"></i><i style=\"--x:2.01%;--w:12px;--h:16px;--c:#5cf9a2;--rad:1px;--t:3.34s;--d:0.28s;--drift:-92px;--spin:-926deg\"></i><i style=\"--x:6.13%;--w:9px;--h:12px;--c:#40e9ff;--rad:0px;--t:3.13s;--d:0.63s;--drift:61px;--spin:969deg\"></i><i class=\"spark\" style=\"--x:4.74%;--w:10px;--h:18px;--c:#8576ff;--rad:50%;--t:2.99s;--d:0.31s;--drift:48px;--spin:-968deg\"></i><i style=\"--x:8.19%;--w:12px;--h:13px;--c:#ec5bff;--rad:50%;--t:2.43s;--d:0.40s;--drift:-3px;--spin:-592deg\"></i><i style=\"--x:6.39%;--w:11px;--h:8px;--c:#ffffff;--rad:1px;--t:2.84s;--d:0.15s;--drift:-127px;--spin:-828deg\"></i><i style=\"--x:9.03%;--w:7px;--h:19px;--c:#ff477c;--rad:0px;--t:3.13s;--d:0.26s;--drift:-124px;--spin:1079deg\"></i><i style=\"--x:8.25%;--w:5px;--h:9px;--c:#ffb52d;--rad:0px;--t:2.41s;--d:0.23s;--drift:-114px;--spin:661deg\"></i><i class=\"spark\" style=\"--x:9.58%;--w:7px;--h:15px;--c:#fff761;--rad:0px;--t:3.43s;--d:0.14s;--drift:9px;--spin:-403deg\"></i><i style=\"--x:11.50%;--w:12px;--h:13px;--c:#5cf9a2;--rad:50%;--t:2.73s;--d:0.07s;--drift:-150px;--spin:793deg\"></i><i style=\"--x:11.10%;--w:12px;--h:16px;--c:#40e9ff;--rad:0px;--t:2.11s;--d:0.05s;--drift:-117px;--spin:-982deg\"></i><i style=\"--x:13.27%;--w:9px;--h:10px;--c:#8576ff;--rad:1px;--t:2.54s;--d:0.28s;--drift:-64px;--spin:717deg\"></i><i style=\"--x:14.09%;--w:7px;--h:9px;--c:#ec5bff;--rad:0px;--t:3.35s;--d:0.23s;--drift:15px;--spin:436deg\"></i><i class=\"spark\" style=\"--x:15.45%;--w:6px;--h:10px;--c:#ffffff;--rad:1px;--t:2.84s;--d:0.19s;--drift:-118px;--spin:1005deg\"></i><i style=\"--x:17.92%;--w:11px;--h:10px;--c:#ff477c;--rad:50%;--t:2.40s;--d:0.41s;--drift:66px;--spin:-905deg\"></i><i style=\"--x:16.08%;--w:9px;--h:12px;--c:#ffb52d;--rad:0px;--t:3.46s;--d:0.41s;--drift:-42px;--spin:-499deg\"></i><i style=\"--x:17.56%;--w:11px;--h:12px;--c:#fff761;--rad:1px;--t:3.07s;--d:0.45s;--drift:68px;--spin:467deg\"></i><i style=\"--x:18.64%;--w:5px;--h:14px;--c:#5cf9a2;--rad:0px;--t:2.45s;--d:0.64s;--drift:-45px;--spin:752deg\"></i><i class=\"spark\" style=\"--x:21.65%;--w:9px;--h:10px;--c:#40e9ff;--rad:50%;--t:3.33s;--d:0.21s;--drift:92px;--spin:-444deg\"></i><i style=\"--x:20.98%;--w:8px;--h:15px;--c:#8576ff;--rad:50%;--t:2.83s;--d:0.37s;--drift:14px;--spin:1048deg\"></i><i style=\"--x:23.82%;--w:5px;--h:11px;--c:#ec5bff;--rad:50%;--t:2.47s;--d:0.46s;--drift:-5px;--spin:867deg\"></i><i style=\"--x:23.42%;--w:10px;--h:17px;--c:#ffffff;--rad:50%;--t:3.34s;--d:0.48s;--drift:65px;--spin:-707deg\"></i><i style=\"--x:24.46%;--w:9px;--h:18px;--c:#ff477c;--rad:50%;--t:2.26s;--d:0.19s;--drift:33px;--spin:-589deg\"></i><i class=\"spark\" style=\"--x:24.25%;--w:10px;--h:9px;--c:#ffb52d;--rad:0px;--t:2.98s;--d:0.59s;--drift:54px;--spin:520deg\"></i><i style=\"--x:27.62%;--w:10px;--h:12px;--c:#fff761;--rad:1px;--t:2.34s;--d:0.17s;--drift:89px;--spin:622deg\"></i><i style=\"--x:27.04%;--w:11px;--h:18px;--c:#5cf9a2;--rad:0px;--t:3.49s;--d:0.48s;--drift:-36px;--spin:-733deg\"></i><i style=\"--x:29.15%;--w:8px;--h:11px;--c:#40e9ff;--rad:1px;--t:3.34s;--d:0.64s;--drift:149px;--spin:-495deg\"></i><i style=\"--x:29.44%;--w:7px;--h:8px;--c:#8576ff;--rad:1px;--t:2.62s;--d:0.06s;--drift:16px;--spin:488deg\"></i><i class=\"spark\" style=\"--x:31.24%;--w:6px;--h:8px;--c:#ec5bff;--rad:1px;--t:2.94s;--d:0.43s;--drift:61px;--spin:409deg\"></i><i style=\"--x:31.54%;--w:10px;--h:16px;--c:#ffffff;--rad:0px;--t:2.84s;--d:0.16s;--drift:-77px;--spin:623deg\"></i><i style=\"--x:30.92%;--w:9px;--h:15px;--c:#ff477c;--rad:1px;--t:3.59s;--d:0.16s;--drift:-101px;--spin:1007deg\"></i><i style=\"--x:34.60%;--w:11px;--h:8px;--c:#ffb52d;--rad:0px;--t:2.27s;--d:0.17s;--drift:63px;--spin:725deg\"></i><i style=\"--x:34.51%;--w:12px;--h:9px;--c:#fff761;--rad:0px;--t:2.93s;--d:0.37s;--drift:-33px;--spin:391deg\"></i><i class=\"spark\" style=\"--x:36.59%;--w:9px;--h:9px;--c:#5cf9a2;--rad:0px;--t:2.67s;--d:0.19s;--drift:39px;--spin:1056deg\"></i><i style=\"--x:36.39%;--w:7px;--h:18px;--c:#40e9ff;--rad:50%;--t:2.73s;--d:0.52s;--drift:-109px;--spin:-792deg\"></i><i style=\"--x:37.97%;--w:6px;--h:11px;--c:#8576ff;--rad:1px;--t:2.24s;--d:0.29s;--drift:-124px;--spin:449deg\"></i><i style=\"--x:38.00%;--w:6px;--h:12px;--c:#ec5bff;--rad:0px;--t:3.07s;--d:0.39s;--drift:17px;--spin:680deg\"></i><i style=\"--x:38.96%;--w:10px;--h:11px;--c:#ffffff;--rad:1px;--t:2.79s;--d:0.66s;--drift:-52px;--spin:-727deg\"></i><i class=\"spark\" style=\"--x:42.02%;--w:6px;--h:18px;--c:#ff477c;--rad:50%;--t:2.28s;--d:0.41s;--drift:133px;--spin:837deg\"></i><i style=\"--x:40.17%;--w:6px;--h:10px;--c:#ffb52d;--rad:50%;--t:2.18s;--d:0.62s;--drift:-113px;--spin:592deg\"></i><i style=\"--x:42.67%;--w:5px;--h:18px;--c:#fff761;--rad:0px;--t:2.23s;--d:0.23s;--drift:-70px;--spin:-923deg\"></i><i style=\"--x:45.15%;--w:10px;--h:14px;--c:#5cf9a2;--rad:1px;--t:3.13s;--d:0.10s;--drift:-49px;--spin:-908deg\"></i><i style=\"--x:44.02%;--w:11px;--h:18px;--c:#40e9ff;--rad:1px;--t:3.18s;--d:0.48s;--drift:-8px;--spin:756deg\"></i><i class=\"spark\" style=\"--x:45.14%;--w:11px;--h:9px;--c:#8576ff;--rad:50%;--t:2.19s;--d:0.33s;--drift:-1px;--spin:-666deg\"></i><i style=\"--x:45.43%;--w:8px;--h:11px;--c:#ec5bff;--rad:1px;--t:2.36s;--d:0.20s;--drift:55px;--spin:-557deg\"></i><i style=\"--x:47.97%;--w:10px;--h:17px;--c:#ffffff;--rad:0px;--t:3.18s;--d:0.41s;--drift:77px;--spin:-1047deg\"></i><i style=\"--x:48.53%;--w:5px;--h:9px;--c:#ff477c;--rad:1px;--t:2.12s;--d:0.21s;--drift:-92px;--spin:445deg\"></i><i style=\"--x:51.04%;--w:9px;--h:9px;--c:#ffb52d;--rad:1px;--t:2.87s;--d:0.30s;--drift:-69px;--spin:-360deg\"></i><i class=\"spark\" style=\"--x:50.08%;--w:12px;--h:16px;--c:#fff761;--rad:0px;--t:3.10s;--d:0.54s;--drift:-134px;--spin:431deg\"></i><i style=\"--x:52.70%;--w:5px;--h:15px;--c:#5cf9a2;--rad:50%;--t:2.68s;--d:0.51s;--drift:-20px;--spin:-950deg\"></i><i style=\"--x:50.86%;--w:6px;--h:17px;--c:#40e9ff;--rad:50%;--t:2.91s;--d:0.29s;--drift:-42px;--spin:-737deg\"></i><i style=\"--x:52.25%;--w:10px;--h:18px;--c:#8576ff;--rad:1px;--t:2.78s;--d:0.55s;--drift:72px;--spin:1028deg\"></i><i style=\"--x:54.56%;--w:7px;--h:9px;--c:#ec5bff;--rad:0px;--t:3.55s;--d:0.52s;--drift:123px;--spin:997deg\"></i><i class=\"spark\" style=\"--x:56.89%;--w:10px;--h:13px;--c:#ffffff;--rad:1px;--t:3.26s;--d:0.21s;--drift:89px;--spin:852deg\"></i><i style=\"--x:55.86%;--w:8px;--h:18px;--c:#ff477c;--rad:1px;--t:2.85s;--d:0.63s;--drift:83px;--spin:-395deg\"></i><i style=\"--x:57.98%;--w:5px;--h:17px;--c:#ffb52d;--rad:0px;--t:2.38s;--d:0.08s;--drift:102px;--spin:-954deg\"></i><i style=\"--x:59.45%;--w:8px;--h:18px;--c:#fff761;--rad:50%;--t:3.29s;--d:0.06s;--drift:39px;--spin:397deg\"></i><i style=\"--x:60.62%;--w:9px;--h:14px;--c:#5cf9a2;--rad:1px;--t:2.84s;--d:0.60s;--drift:2px;--spin:-738deg\"></i><i class=\"spark\" style=\"--x:60.77%;--w:12px;--h:18px;--c:#40e9ff;--rad:1px;--t:2.44s;--d:0.62s;--drift:-51px;--spin:964deg\"></i><i style=\"--x:61.98%;--w:10px;--h:10px;--c:#8576ff;--rad:50%;--t:2.19s;--d:0.33s;--drift:-62px;--spin:-691deg\"></i><i style=\"--x:62.18%;--w:10px;--h:15px;--c:#ec5bff;--rad:50%;--t:3.32s;--d:0.56s;--drift:-39px;--spin:-474deg\"></i><i style=\"--x:62.14%;--w:8px;--h:10px;--c:#ffffff;--rad:50%;--t:2.60s;--d:0.62s;--drift:-133px;--spin:-874deg\"></i><i style=\"--x:62.98%;--w:11px;--h:14px;--c:#ff477c;--rad:1px;--t:3.32s;--d:0.09s;--drift:85px;--spin:-511deg\"></i><i class=\"spark\" style=\"--x:67.10%;--w:8px;--h:10px;--c:#ffb52d;--rad:50%;--t:2.97s;--d:0.59s;--drift:-108px;--spin:720deg\"></i><i style=\"--x:67.26%;--w:10px;--h:13px;--c:#fff761;--rad:50%;--t:2.35s;--d:0.47s;--drift:-108px;--spin:-684deg\"></i><i style=\"--x:68.30%;--w:9px;--h:13px;--c:#5cf9a2;--rad:1px;--t:3.26s;--d:0.48s;--drift:77px;--spin:-973deg\"></i><i style=\"--x:69.43%;--w:7px;--h:13px;--c:#40e9ff;--rad:1px;--t:2.16s;--d:0.62s;--drift:-71px;--spin:527deg\"></i><i style=\"--x:71.03%;--w:6px;--h:17px;--c:#8576ff;--rad:1px;--t:3.59s;--d:0.51s;--drift:-81px;--spin:961deg\"></i><i class=\"spark\" style=\"--x:71.88%;--w:10px;--h:13px;--c:#ec5bff;--rad:0px;--t:3.14s;--d:0.23s;--drift:93px;--spin:787deg\"></i><i style=\"--x:72.48%;--w:11px;--h:18px;--c:#ffffff;--rad:0px;--t:2.21s;--d:0.12s;--drift:19px;--spin:373deg\"></i><i style=\"--x:73.41%;--w:9px;--h:14px;--c:#ff477c;--rad:1px;--t:3.19s;--d:0.55s;--drift:129px;--spin:-505deg\"></i><i style=\"--x:75.01%;--w:6px;--h:9px;--c:#ffb52d;--rad:1px;--t:2.72s;--d:0.23s;--drift:88px;--spin:483deg\"></i><i style=\"--x:75.89%;--w:12px;--h:18px;--c:#fff761;--rad:50%;--t:3.04s;--d:0.32s;--drift:-99px;--spin:959deg\"></i><i class=\"spark\" style=\"--x:75.30%;--w:6px;--h:16px;--c:#5cf9a2;--rad:0px;--t:2.55s;--d:0.36s;--drift:-141px;--spin:999deg\"></i><i style=\"--x:75.52%;--w:6px;--h:10px;--c:#40e9ff;--rad:50%;--t:3.24s;--d:0.14s;--drift:51px;--spin:701deg\"></i><i style=\"--x:76.42%;--w:9px;--h:18px;--c:#8576ff;--rad:1px;--t:2.44s;--d:0.54s;--drift:37px;--spin:1022deg\"></i><i style=\"--x:79.24%;--w:6px;--h:16px;--c:#ec5bff;--rad:1px;--t:2.21s;--d:0.15s;--drift:-81px;--spin:867deg\"></i><i style=\"--x:77.88%;--w:11px;--h:19px;--c:#ffffff;--rad:0px;--t:2.77s;--d:0.06s;--drift:-156px;--spin:-595deg\"></i><i class=\"spark\" style=\"--x:80.71%;--w:9px;--h:15px;--c:#ff477c;--rad:1px;--t:2.36s;--d:0.44s;--drift:27px;--spin:1020deg\"></i><i style=\"--x:81.55%;--w:9px;--h:9px;--c:#ffb52d;--rad:1px;--t:2.69s;--d:0.27s;--drift:-32px;--spin:1079deg\"></i><i style=\"--x:81.97%;--w:10px;--h:11px;--c:#fff761;--rad:1px;--t:3.50s;--d:0.50s;--drift:127px;--spin:-413deg\"></i><i style=\"--x:83.31%;--w:5px;--h:19px;--c:#5cf9a2;--rad:50%;--t:2.45s;--d:0.31s;--drift:-108px;--spin:-604deg\"></i><i style=\"--x:85.51%;--w:9px;--h:13px;--c:#40e9ff;--rad:1px;--t:2.57s;--d:0.25s;--drift:-31px;--spin:700deg\"></i><i class=\"spark\" style=\"--x:86.30%;--w:8px;--h:18px;--c:#8576ff;--rad:50%;--t:2.31s;--d:0.37s;--drift:-73px;--spin:-963deg\"></i><i style=\"--x:85.89%;--w:5px;--h:15px;--c:#ec5bff;--rad:1px;--t:2.44s;--d:0.23s;--drift:-116px;--spin:756deg\"></i><i style=\"--x:87.33%;--w:9px;--h:15px;--c:#ffffff;--rad:50%;--t:3.06s;--d:0.48s;--drift:81px;--spin:-943deg\"></i><i style=\"--x:88.41%;--w:7px;--h:9px;--c:#ff477c;--rad:1px;--t:3.30s;--d:0.54s;--drift:-62px;--spin:-655deg\"></i><i style=\"--x:89.86%;--w:5px;--h:9px;--c:#ffb52d;--rad:50%;--t:3.56s;--d:0.25s;--drift:-29px;--spin:527deg\"></i><i class=\"spark\" style=\"--x:91.12%;--w:9px;--h:11px;--c:#fff761;--rad:50%;--t:3.30s;--d:0.57s;--drift:54px;--spin:-620deg\"></i><i style=\"--x:91.16%;--w:8px;--h:14px;--c:#5cf9a2;--rad:1px;--t:2.37s;--d:0.59s;--drift:31px;--spin:-885deg\"></i><i style=\"--x:93.85%;--w:6px;--h:16px;--c:#40e9ff;--rad:1px;--t:2.41s;--d:0.40s;--drift:159px;--spin:658deg\"></i><i style=\"--x:94.93%;--w:12px;--h:11px;--c:#8576ff;--rad:1px;--t:2.96s;--d:0.04s;--drift:21px;--spin:1038deg\"></i><i style=\"--x:94.93%;--w:9px;--h:10px;--c:#ec5bff;--rad:50%;--t:3.50s;--d:0.21s;--drift:101px;--spin:-461deg\"></i><i class=\"spark\" style=\"--x:94.91%;--w:11px;--h:17px;--c:#ffffff;--rad:1px;--t:3.57s;--d:0.62s;--drift:-127px;--spin:-386deg\"></i><i style=\"--x:97.86%;--w:5px;--h:10px;--c:#ff477c;--rad:0px;--t:3.48s;--d:0.34s;--drift:11px;--spin:438deg\"></i><i style=\"--x:98.22%;--w:6px;--h:16px;--c:#ffb52d;--rad:50%;--t:2.65s;--d:0.19s;--drift:-145px;--spin:-890deg\"></i><i style=\"--x:99.26%;--w:6px;--h:8px;--c:#fff761;--rad:50%;--t:2.88s;--d:0.24s;--drift:4px;--spin:456deg\"></i><i style=\"--x:98.99%;--w:12px;--h:15px;--c:#5cf9a2;--rad:50%;--t:2.53s;--d:0.04s;--drift:100px;--spin:-720deg\"></i></div></div>\n <div class=\"live-intro-content\"><div class=\"festival-pill\">リア充タイム、開幕！</div><div class=\"live-intro-mark\" aria-hidden=\"true\">M!</div><div class=\"live-intro-label\" id=\"mikoto-lm-intro-headline\">LIVE START!</div><div class=\"live-intro-sub\" id=\"mikoto-lm-intro-sub\">春歌みこと 配信開始！</div><div class=\"live-intro-small\">HARUKA MIKOTO FAN ARCHIVE</div></div>\n <button type=\"button\" class=\"live-intro-skip\" id=\"mikoto-lm-intro-skip\">スキップ</button>\n</div>\n";
const $=id=>document.getElementById(id);
const body=document.body;
const header=document.querySelector('.site-header');
header.insertAdjacentHTML('afterend',STRIP);
const strip=$('mikoto-lm-live-strip'), toggle=strip.querySelector('.live-effects-toggle'), link=strip.querySelector('.live-strip-link');
let embedded=false;
try{embedded=window.parent!==window&&window.parent.location.origin===location.origin&&location.origin!=='null'}catch(_){}
let payload=null, effectsOff=false, lastLive=null, introTimer=0, introOrigin=null;
let pendingEnd=false, pendingStart=null, inFlight=false;
const seenMemory=new Set();
const safeGet=(area,key)=>{try{return window[area].getItem(key)}catch(_){return null}};
const safeSet=(area,key,val)=>{try{window[area].setItem(key,val)}catch(_){}};
const seenKey=id=>'mikoto-live-seen:'+id;
const seen=id=>seenMemory.has(id)||safeGet('sessionStorage',seenKey(id))==='1';
const markSeen=id=>{seenMemory.add(id);safeSet('sessionStorage',seenKey(id),'1')};
effectsOff=safeGet('localStorage','mikoto-live-effects-off')==='1';
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const setText=(node,text)=>{if(node.textContent!==text)node.textContent=text};
const frame=()=>document.getElementById('mikoto-site-frame');
let intro=null;
if(!embedded){
 body.insertAdjacentHTML('beforeend',AMBIENT+INTRO);
 intro=$('mikoto-lm-live-intro');
}
function syncEffects(){
 body.classList.toggle('effects-off',effectsOff);
 setText(toggle,effectsOff?'演出 ON':'演出 OFF');
 toggle.setAttribute('aria-pressed',String(effectsOff));
 if(effectsOff)stopIntro();
}
function stopIntro(){
 if(introTimer){clearTimeout(introTimer);introTimer=0}
 if(!intro)return;
 intro.classList.remove('active');intro.setAttribute('aria-hidden','true');
 if(introOrigin&&document.activeElement===$('mikoto-lm-intro-skip')&&introOrigin.isConnected)introOrigin.focus({preventScroll:true});
 introOrigin=null;
}
function playIntro(mode){
 if(!intro||effectsOff||reduced()||document.hidden)return;
 stopIntro();
 introOrigin=document.activeElement;
 intro.dataset.mode=mode;
 setText($('mikoto-lm-intro-headline'),mode==='end'?'THANK YOU!':'LIVE START!');
 setText($('mikoto-lm-intro-sub'),mode==='end'?'配信おつかれさまでした！':'春歌みこと 配信開始！');
 void intro.offsetWidth;
 intro.setAttribute('aria-hidden','false');intro.classList.add('active');
 $('mikoto-lm-intro-skip').focus({preventScroll:true});
 introTimer=setTimeout(stopIntro,mode==='start'?4250:2550);
}
function postToFrame(){
 const f=frame();
 if(f&&!f.hidden&&f.contentWindow){
  f.contentWindow.postMessage({type:'MIKOTO_LIVE_STATUS_V1',payload,effectsOff},location.origin);
 }
}
function render(){
 const mode=displayMode(payload);
 body.dataset.live=mode;
 // Use textContent for every untrusted YouTube title.
 if(mode==='live'||mode==='upcoming'){
  const v=payload.video;
  setText($('mikoto-lm-live-badge'),mode==='live'?'LIVE':'UP NEXT');
  setText($('mikoto-lm-live-status'),mode==='live'?'春歌みこと 配信中！':'春歌みこと 配信予定');
  setText($('mikoto-lm-live-title'),mode==='live'?v.title:countdownLabel(v.scheduledAt)+' ｜ '+v.title);
  link.href='https://www.youtube.com/watch?v='+v.id;
  link.setAttribute('aria-label',mode==='live'?'YouTubeで現在の配信を見る':'YouTubeで配信待機所を開く');
 }
 if(embedded)return;
 if(mode==='live'){
  const v=payload.video;
  lastLive=v;pendingEnd=false;
  if(!seen(v.id)){pendingStart=v.id}
  if(effectsOff||reduced()){markSeen(v.id);pendingStart=null}
 }else{
  // Never announce the end after a connection error or stale response.
  if(confirmedEnded(payload,lastLive)){pendingEnd=true;lastLive=null}
  pendingStart=null;
 }
 // HOME already has a welcome curtain. Do not layer two opening effects.
 const entering=document.documentElement.classList.contains('mikoto-home-entering')&&!document.documentElement.classList.contains('mikoto-subpage-active');
 if(!document.hidden&&!entering){
  if(pendingStart&&mode==='live'&&!seen(pendingStart)){
   markSeen(pendingStart);pendingStart=null;playIntro('start');
  }else if(pendingEnd){pendingEnd=false;playIntro('end')}
 }
}
function changeEffects(value){
 effectsOff=!!value; safeSet('localStorage','mikoto-live-effects-off',effectsOff?'1':'0');
 if(effectsOff&&displayMode(payload)==='live')markSeen(payload.video.id);
 syncEffects();render();postToFrame();
}
syncEffects();
toggle.addEventListener('click',()=>{
 if(embedded)window.parent.postMessage({type:'MIKOTO_LIVE_TOGGLE_V1',value:!effectsOff},location.origin);
 else changeEffects(!effectsOff);
});
if(embedded){
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==window.parent||e.data?.type!=='MIKOTO_LIVE_STATUS_V1')return;
  payload=e.data.payload;effectsOff=!!e.data.effectsOff;syncEffects();render();
 });
 const ask=()=>window.parent.postMessage({type:'MIKOTO_LIVE_REQUEST_V1'},location.origin);
 ask();setTimeout(ask,1000);setInterval(render,1000);
 return;
}
$('mikoto-lm-intro-skip').addEventListener('click',stopIntro);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&intro.classList.contains('active'))stopIntro()});
window.addEventListener('message',e=>{
 const f=frame();
 if(e.origin!==location.origin||!f||e.source!==f.contentWindow)return;
 if(e.data?.type==='MIKOTO_LIVE_REQUEST_V1')postToFrame();
 if(e.data?.type==='MIKOTO_LIVE_TOGGLE_V1')changeEffects(e.data.value===true);
});
frame()?.addEventListener('load',postToFrame);
window.addEventListener('storage',e=>{if(e.key==='mikoto-live-effects-off'){effectsOff=e.newValue==='1';syncEffects();render();postToFrame()}});
async function refresh(){
 if(inFlight||document.hidden||!/^https?:$/.test(location.protocol))return;
 inFlight=true;const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8000);
 try{
  const result=await fetch(API_ENDPOINT,{credentials:'omit',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}});
  if(!result.ok)throw new Error('status unavailable');
  const data=await result.json();
  if(data?.version!==1||!['live','upcoming','idle'].includes(data.state))throw new Error('invalid status');
  payload=data;render();postToFrame();
 }catch(_){
  // Keep a fresh last-known value only; render() automatically hides stale data.
  render();postToFrame();
 }finally{clearTimeout(timer);inFlight=false}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopIntro();else{render();refresh()}});
window.addEventListener('pageshow',refresh);
setInterval(()=>{render();},1000);
setInterval(refresh,60000);
refresh();
})();
