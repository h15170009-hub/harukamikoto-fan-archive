const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../music.html'),'utf8');
const tabScript=html.match(/<script id="music-tabs-script">([\s\S]*?)<\/script>/)[1];
function el(name='div'){
 return {name,attrs:{},children:[],hidden:false,events:{},dataset:{},classList:{add(){}},
 setAttribute(k,v){this.attrs[k]=String(v)},getAttribute(k){return this.attrs[k]},
 append(...kids){this.children.push(...kids)},replaceChildren(...kids){this.children=kids},
 addEventListener(key,cb){this.events[key]=cb},focus(){this.focused=true},scrollIntoView(){this.scrolled=true}};
}
const ids=['music-videos','fan-select','entertainment'];
const tabs=ids.map(id=>{let t=el('a');t.setAttribute('href','#'+id);return t;});
const sections=Object.fromEntries([...ids,'originals','covers'].map(id=>[id,{...el(),id}]));
const list=el();list.querySelectorAll=()=>tabs;
const location={hash:''};const listeners={};
const sandbox={document:{getElementById:(key)=>key==='music-tabs'?list:sections[key]},
 location,history:{replaceState(_a,_b,url){location.hash=url}},window:{addEventListener(k,cb){listeners[k]=cb}},requestAnimationFrame:fn=>fn()};
vm.runInNewContext(tabScript,sandbox);
function visible(id){for (let key of ids)assert.equal(sections[key].hidden,key!==id);assert.equal(tabs[ids.indexOf(id)].getAttribute('aria-selected'),'true');}
visible('music-videos');
tabs[1].events.click({preventDefault(){}});visible('fan-select');assert.equal(location.hash,'#fan-select');
tabs[1].events.keydown({key:'ArrowRight',preventDefault(){}});visible('entertainment');
for (const hash of ['#originals','#covers','#music-videos','#fan-select','#entertainment','']){
 location.hash=hash;listeners.hashchange();visible(['#fan-select','#entertainment'].includes(hash)?hash.slice(1):'music-videos');
}
assert.ok(sections.originals.scrolled&&sections.covers.scrolled);
const cardScript=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(x=>x.includes('const entertainmentGrid='));
const dataScript=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(x=>x.includes('window.MIKOTO_PLAYLIST_DATA ='));
const actual=JSON.parse(html.match(/<script type="application\/json" id="entertainment-data">([\s\S]*?)<\/script>/)[1]);
const mock=[{id:'ABCDEFGHIJK',title:'Fixture',category:'PROJECT',note:'Note'},{id:'ABCDEFGHIJK',title:'Duplicate'},{id:'bad',title:'Invalid'},{type:'shorts',title:'Shorts'},{type:'shorts',title:'Duplicate shorts'}];
assert.equal(actual.length,9);
assert.deepEqual(actual.filter(v=>v.id).map(v=>v.id).sort(),['7CuQMoZxh6s','9xCyhqXmlNU','KsvRdTnR9tQ','3ySVul3xMes','xcSK4gb5ioI','BNFWSxe5qGs','7PAxw0SKJSE','sLvSWEpWq58'].sort());
for(const [fixture,count] of [[[],0],[mock,2],[actual,9]]){
 const nodes=Object.fromEntries(['entertainment-grid','entertainment-empty','entertainment-message','entertainment-data','music-original-grid','music-cover-grid','music-covers-dynamic-description','music-cover-fallback'].map(id=>[id,el()]));
 nodes['entertainment-data'].textContent=JSON.stringify(fixture);
 const c={window:{},location:{protocol:'file:'},document:{getElementById:id=>nodes[id]||null,createElement:el,querySelectorAll:()=>[]},URL};
 vm.runInNewContext(dataScript,c);vm.runInNewContext(cardScript,c);
 assert.equal(nodes['music-cover-grid'].children.length,3);
 const items=nodes['entertainment-grid'].children;
 assert.equal(items.filter(x=>x.name==='article').length,count);
 assert.equal(nodes['entertainment-empty'].hidden,count>0);
 if(fixture===mock){const cards=nodes['entertainment-grid'].children;assert.equal(cards[0].children[0].children[2].href,'https://www.youtube.com/watch?v=ABCDEFGHIJK');assert.equal(cards[0].children[1].children[1].textContent,'Fixture');assert.equal(cards[1].children[0].href,'https://www.youtube.com/@mikoto_songs/shorts');}
 if(fixture===actual){
  const cards=items.filter(x=>x.name==='article');
  assert.deepEqual(items.filter(x=>x.name==='p').map(x=>x.children[0].textContent),['PICK UP','CHALLENGE','VARIETY','DAILY LIFE','VIRTUAL']);
  assert.equal(actual[0].id,'KsvRdTnR9tQ');
  assert.equal(actual.at(-1).type,'shorts');
  for(let i=0;i<actual.length;i++){
   const v=actual[i],card=cards[i],expected=v.type==='shorts'?'https://www.youtube.com/@mikoto_songs/shorts':v.type==='live'?'https://www.youtube.com/live/'+v.id:'https://www.youtube.com/watch?v='+v.id;
   assert.equal(card.children[1].children[1].textContent,v.title);
   assert.equal(card.children[1].children[2].textContent,v.note);
   if(v.type!=='shorts'){
   assert.equal(card.children[1].children[3].children[0].textContent,'ファンのひとこと');
   assert.equal(card.children[1].children[3].children[1].textContent,v.highlight);
   }
   assert.equal(v.type==='shorts'?card.children[0].href:card.children[0].children[2].href,expected);
   assert.equal(card.children[1].children.at(-1).href,expected);
  }
 }
}
console.log('ACTIVITIES tabs, old hashes, existing covers, deduplication and all 9 selected links passed');
