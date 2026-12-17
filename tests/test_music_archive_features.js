// Exercise the actual embedded script against a small DOM adapter and the real CSV, without network access.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../music-archive.html'),'utf8');
const script=html.match(/<script id="music-archive-script">([\s\S]*?)<\/script>/)[1];
function el(tag='div'){
  return {tag,attrs:{},children:[],events:{},dataset:{},style:{},hidden:false,disabled:false,value:'',textContent:'',className:'',
    classList:{toggle(){}},setAttribute(k,v){this.attrs[k]=String(v)},getAttribute(k){return this.attrs[k]},
    append(...items){for(const x of items){if(x.tag==='fragment')this.children.push(...x.children);else this.children.push(x)}},replaceChildren(...items){this.children=[];this.append(...items)},
    addEventListener(k,fn){this.events[k]=fn},focus(){},scrollIntoView(){},querySelectorAll(selector){const result=[];for(const child of this.children){if(selector.startsWith('.')&&child.className.split(' ').includes(selector.slice(1)))result.push(child);result.push(...child.querySelectorAll(selector));}return result;},
    querySelector(selector){return this.querySelectorAll(selector)[0]||null},
  }
}
const nodes=Object.fromEntries([...html.matchAll(/\bid="(ma-[^"]+)"/g)].map(m=>[m[1],el()]));
const $=id=>nodes['ma-'+id];const root=el();root.hidden=true;
for(const id of ['random-scope','random-year','stat-year'])$(id).value='all';
$('random-mode').value='song';$('stat-type').value='song';$('sort').value='name';
const mode=el('input');mode.value='and';$('mode').querySelector=()=>mode;
const summary=el();$('filters').querySelector=()=>summary;
let reducedMotion=false,timerId=0;
const timers=new Map(),intervals=new Map(),saved=new Map();
const runTimers=()=>{for(const [id,fn] of [...timers]){if(timers.has(id)){timers.delete(id);fn();}}};
const sandbox={setInterval:fn=>{intervals.set(++timerId,fn);return timerId},clearInterval:id=>intervals.delete(id),localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id),document:{getElementById:id=>id==='music-archive'?root:nodes[id],createElement:el,createDocumentFragment:()=>el('fragment'),head:el()},URL,URLSearchParams,location:{hostname:'localhost',protocol:'http:',origin:'http://localhost'},window:{YT:{Player:function(){}},confirm:()=>true,addEventListener(){}},MutationObserver:class{observe(){}},matchMedia:q=>({matches:q.includes("prefers-reduced-motion")&&reducedMotion}),console};
sandbox.window.window=sandbox.window;
vm.runInNewContext(script.replace('if(!root.hidden)openArchive();','window.tests={load,getFilteredGroups,chooseRecord,discoveryPool,summarize,byYear,setView,addSetTrack,exportSetlist,importSetlist,replaceSetlist,editEnd,playingSetIndex,checkSetEnd,playSetTrack,getSetlist:()=>setlist,setPlayer:p=>{player=p;},getSerial:()=>serial};'),sandbox);
const t=sandbox.window.tests;
const fixture='URL,配信タイトル,配信日,開始位置,曲名,歌手名\nhttps://youtu.be/abcdefghijk,朝活,2024-01-01,00:01:00,A song,歌手A\nhttps://youtu.be/abcdefghijk,朝活,2024-01-01,00:02:00,A song,歌手A\nhttps://youtu.be/12345678901,夜歌枠,2025-02-01,00:03:00,B song,歌手B\nhttps://youtu.be/12345678901,夜歌枠,2025-02-01,00:04:00,A song,歌手A\nhttps://youtu.be/12345678901,夜歌枠,,00:05:00,C song,\nhttps://youtu.be/12345678901,夜歌枠,2025-02-01,00:03:00,B song,歌手B\nhttps://youtu.be/INVALID,xx,2025-01-01,00:00:00,invalid,X';
t.load(fixture);
assert.equal($('stat-records').textContent,'5');
assert.equal($('stat-songs').textContent,'3');
assert.equal($('stat-streams').textContent,'2');
assert.equal($('stat-artists').textContent,'2');
assert.equal($('stat-ranking').children.length,3);
assert.equal($('stat-ranking').children[0].children[1].attrs['aria-label'],'A songの歌唱履歴 3件');
assert.equal($('stat-years').children.length,3);
$('tab-stats').events.click();
assert.equal($('panel-stats').hidden,false);assert.equal($('panel-search').hidden,true);assert.equal($('player').hidden,true);
$('stat-year').value='2025';$('stat-year').events.change();
assert.equal($('stat-records').textContent,'2');assert.equal($('stat-songs').textContent,'2');
$('stat-type').value='artist';$('stat-type').events.change();
$('stat-ranking').children[0].children[1].events.click();
assert.equal($('panel-search').hidden,false);
assert.equal($('from').value,'2025-01-01');
assert.equal(t.getFilteredGroups().filtered.length,1);
assert.equal(t.getFilteredGroups().filtered[0].records.length,1);
$('clear').events.click();assert.equal(t.getFilteredGroups().filtered.length,3);
$('search').value='朝活 -夜歌枠';$('search').events.input();
assert.equal(t.getFilteredGroups().filtered[0].records.length,2);
$('from').value='2025-01-01';$('from').events.change();assert.equal(t.getFilteredGroups().filtered.length,0);
$('clear').events.click();
$('tab-discovery').events.click();
assert.equal($('panel-discovery').hidden,false);
$('random-scope').value='rare';$('random-scope').events.change();assert.equal(t.discoveryPool().length,2);
$('random-year').value='2025';$('random-year').events.change();assert.equal(t.discoveryPool().length,1);
$('random-pick').events.click();assert.equal($('gasha-stage').dataset.phase,'drawing');assert.equal($('random-result').hidden,true);assert.equal($('random-scope').disabled,true);assert.equal($('random-pick').textContent,'演出をスキップ');assert.equal(timers.size,1);
runTimers();assert.equal($('gasha-stage').dataset.phase,'revealed');assert.equal($('random-scope').disabled,false);assert.equal($('random-pick').textContent,'ガチャを回す');assert.equal($('random-song').textContent,'B song');assert.equal($('random-youtube').href,'https://www.youtube.com/watch?v=12345678901&t=180s');assert.equal($('random-result').hidden,false);
// Skipping resolves the same pending draw once; changing tabs also finalizes it.
$('random-pick').events.click();assert.equal(timers.size,1);$('random-pick').events.click();assert.equal(timers.size,0);assert.equal($('random-song').textContent,'B song');assert.equal($('random-result').hidden,false);
$('random-pick').events.click();$('tab-stats').events.click();assert.equal(timers.size,0);assert.equal($('random-result').hidden,false);$('tab-discovery').events.click();
reducedMotion=true;$('random-pick').events.click();assert.equal(timers.size,0);assert.equal($('random-result').hidden,false);assert.equal($('gasha-stage').dataset.phase,'revealed');reducedMotion=false;
$('random-play').events.click();assert.match($('screen').children[0].src,/start=180/);
$('random-history').events.click();assert.equal($('panel-search').hidden,false);assert.equal(t.getFilteredGroups().filtered.length,1);
$('clear').events.click();$('search').value='朝活';$('search').events.input();$('tab-discovery').events.click();$('random-scope').value='search';$('random-year').value='2024';$('random-year').events.change();assert.equal(t.discoveryPool()[0].records.length,2);
const pool=t.discoveryPool();const first=t.chooseRecord(pool,'record',null,()=>0);assert.notEqual(t.chooseRecord(pool,'record',first,()=>0).key,first.key);
$('random-pick').events.click();assert.equal(timers.size,1);$('random-year').value='2025';$('random-year').events.change();assert.equal(timers.size,0);assert.equal($('gasha-stage').dataset.phase,'idle');assert.equal($('random-pick').disabled,true);assert.equal($('random-result').hidden,true);
$('clear').events.click();$('stat-type').value='song';
// Setlist creation from actual search and gacha buttons.
$('search').value='A song';$('search').events.input();
const firstSong=$('songs').querySelectorAll('.ma-song-button')[0];firstSong.events.click();
const firstAdd=$('songs').querySelectorAll('.ma-set-add')[0];firstAdd.events.click();
assert.equal(t.getSetlist().tracks.length,1);assert.equal(saved.has('mikoto-setlist-v1'),true);
$('clear').events.click();$('tab-discovery').events.click();
$('random-scope').value='rare';$('random-year').value='2025';$('random-year').events.change();
$('random-pick').events.click();runTimers();$('random-add').events.click();
assert.equal(t.getSetlist().tracks.length,2);assert.equal(t.getSetlist().tracks[1].song,'B song');
$('tab-setlist').events.click();assert.equal($('panel-setlist').hidden,false);
const orderButtons=$('set-list').querySelectorAll('.ma-set-button');orderButtons.find(b=>b.attrs['aria-label']==='B songを上へ').events.click();assert.equal(t.getSetlist().tracks[0].song,'B song');$('set-list').querySelectorAll('.ma-set-button').find(b=>b.attrs['aria-label']==='B songを下へ').events.click();assert.equal(t.getSetlist().tracks[1].song,'B song');
$('set-name').value='=test, "セトリ"';$('set-name').events.input();
const end=t.getSetlist().tracks[0].start+10;
const endInput=$('set-list').querySelectorAll('.ma-set-end')[0];endInput.value='00:00:01';endInput.events.change();assert.equal(t.getSetlist().tracks[0].end,null);assert.equal(endInput.attrs['aria-invalid'],'true');
endInput.value='00:'+String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0');endInput.events.change();assert.equal(t.getSetlist().tracks[0].end,end);
const csv=t.exportSetlist(),roundtrip=t.importSetlist(csv);
assert.equal(roundtrip.name,'=test, "セトリ"');assert.equal(roundtrip.tracks[0].end,end);assert.equal(roundtrip.tracks[1].end,null);assert.equal(roundtrip.tracks[1].song,'B song');assert.throws(()=>t.importSetlist('bad,CSV'));assert.throws(()=>t.importSetlist(csv.replace('00:'+String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0'),'00:00:01')));
t.replaceSetlist(roundtrip);assert.equal(t.getSetlist().tracks.length,2);
$('set-play').events.click();assert.equal(t.playingSetIndex(),0);assert.equal($('set-prev').disabled,true);assert.equal($('set-next').disabled,false);
let now=end-1,state=1;let paused=false;const fakePlayer={getCurrentTime:()=>now,getPlayerState:()=>state,pauseVideo:()=>{paused=true},destroy(){}};
t.setPlayer(fakePlayer);let token=t.getSerial();t.checkSetEnd(token);assert.equal(t.playingSetIndex(),0);
now=end;state=2;t.checkSetEnd(token);assert.equal(t.playingSetIndex(),0);
state=1;t.checkSetEnd(token);assert.equal(t.playingSetIndex(),1);assert.match($('screen').children[0].src,/start=180/);assert.equal($('set-next').disabled,true);
t.setPlayer(fakePlayer);t.checkSetEnd(t.getSerial(),true);assert.equal(t.playingSetIndex(),1); // no end -> manual
$('set-prev').events.click();assert.equal(t.playingSetIndex(),0);
$('set-next').events.click();assert.equal(t.playingSetIndex(),1);
// Set current position and end final track, with no extra navigation.
now=190;state=1;t.setPlayer(fakePlayer);
const captures=$('set-list').querySelectorAll('.ma-set-button').filter(b=>b.textContent==='現在位置を終了に設定');captures[1].events.click();assert.equal(t.getSetlist().tracks[1].end,190);t.checkSetEnd(t.getSerial());assert.equal(t.playingSetIndex(),-1);assert.equal(paused,true);
$('set-new').events.click();assert.equal(t.getSetlist().tracks.length,0);
console.log('Setlist add, CSV roundtrip and validation, time capture, pause, previous/next, automatic transition and last-track stop passed');
$('clear').events.click();$('stat-type').value='song';
t.load(fs.readFileSync(path.join(__dirname,'../data/music_archive.csv'),'utf8'));
console.log('Actual dataset: ',['records','songs','streams','artists'].map(k=>$('stat-'+k).textContent).join(' / '));
const actualGroups=t.getFilteredGroups().filtered, actualSummary=t.summarize(actualGroups);
assert.ok(actualSummary.records>0);assert.equal($('stat-records').textContent,actualSummary.records.toLocaleString('ja-JP'));assert.equal($('stat-songs').textContent,actualSummary.songs.toLocaleString('ja-JP'));
const maxCount=Math.max(...actualGroups.map(g=>g.records.length));assert.ok($('stat-ranking').children[0].children[1].attrs['aria-label'].endsWith(' '+maxCount+'件'));
$('stat-type').value='rare';$('stat-type').events.change();assert.ok($('stat-ranking').children.length>0);
console.log('Music Archive stats, year filter, exact history, legacy search, random scope, no-repeat, empty state and playback link passed');
