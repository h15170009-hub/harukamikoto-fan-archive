const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const code=id=>html.split('<script id="'+id+'">')[1].split('</script>')[0];
function node(){
 const children={};
 return {classList:{add(){},remove(){}},firstChild:{},setAttribute(){},prepend(){},querySelector(key){return key==='img'?null:children[key]??=node()}};
}
async function run(payload,local=false){
 const cards=[node(),node(),node()], nodes={};
 const document={createElement:node,getElementById:key=>nodes[key]??=node()};
 document.getElementById('home-weekly-videos').querySelectorAll=()=>cards;
 vm.runInNewContext(code('weekly-picks-script'),{document,AbortController,setTimeout,clearTimeout,location:{protocol:local?'file:':'https:'},fetch:async()=>{if(!payload)throw Error();return {ok:true,json:async()=>payload}}});
 await new Promise(r=>setImmediate(r));
 assert.equal(new Set(cards.map(c=>c.querySelector('a').href)).size,3);
 return cards[0].querySelector('h4').textContent;
}
(async()=>{
 const good={playlistId:'PLH5YqDbnJYhFlowABgehNdtG1Vkd4U43j',status:'ready',videos:[1,2,3].map(i=>({title:'Song '+i,id:'abcdefghij'+i}))};
 assert.equal(await run(good),'Song 1');
 for(const payload of [null,{status:'pending'},{...good,videos:good.videos.slice(1)}])assert.match(await run(payload),/歌え！/);
 assert.match(await run(null,true),/歌え！/);
 let seen=false,starts=0;
 const window={clearTimeout(){},setTimeout(){},addEventListener(){},matchMedia:()=>({matches:false})};
 const document={documentElement:{classList:{contains:()=>false,remove(){},add(){starts++}}},addEventListener(){}};
 vm.runInNewContext(code('mikoto-home-entry-script'),{window,document,sessionStorage:{getItem:()=>seen,setItem(){seen=true}},URLSearchParams,location:{search:'',hash:''}});
 window.MIKOTO_HOME_INTRO.start();assert.equal(starts,1);
 window.MIKOTO_HOME_INTRO.start(true);assert.equal(starts,2);
 console.log('HOME playlist, fallback, intro and special return passed');
})().catch(e=>{console.error(e);process.exitCode=1});

// Exercise all JST boundaries, including a tab left open across midnight.
{
 const link=node();
 let now=Date.parse('2026-12-31T23:59:59+09:00'), callback;
 link.dataset={};
 vm.runInNewContext(code('birthday-promo-clock'),{
   document:{getElementById:()=>link,addEventListener(){}},window:{addEventListener(){}},
   Date:{parse:Date.parse,now:()=>now},clearTimeout(){},setTimeout(fn,ms){callback=()=>{now+=ms;fn()}}
 });
 assert.equal(link.hidden,true);
 callback();assert.equal(link.hidden,false);assert.match(link.querySelector('strong').textContent,/寄せ書き/);
 callback();assert.equal(now,Date.parse('2027-01-15T00:00:00+09:00'));assert.match(link.querySelector('strong').textContent,/お祝い/);
 callback();assert.equal(link.hidden,false);
 callback();assert.equal(now,Date.parse('2027-02-15T00:00:00+09:00'));assert.equal(link.hidden,true);
}
