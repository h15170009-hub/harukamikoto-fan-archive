// Browser-independent test of the production DOM controller with a minimal DOM.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const js=fs.readFileSync(path.join(__dirname,'../assets/live-mode.js'),'utf8');
const listeners=new Map(),elements=new Map(),timers=new Map(),local=new Map(),session=new Map();
let i=0,active=null,fetchCount=0,status=null;
function node(id){
 const handlers=new Map(),cls=new Set();
 const el={id,handlers,attrs:{},dataset:{},textContent:'',isConnected:true,offsetWidth:1,
 classList:{contains:k=>cls.has(k),add:k=>cls.add(k),remove:k=>cls.delete(k),toggle(k,v){if(v===undefined)v=!cls.has(k);v?cls.add(k):cls.delete(k);return v}},
 setAttribute(k,v){this.attrs[k]=v},focus(){active=this},addEventListener(k,f){handlers.set(k,f)},
 querySelector(s){return node(s)},insertAdjacentHTML(_,markup){for(const m of markup.matchAll(/id="([^"]+)"/g))node(m[1])}};
 return elements.get(id)|| (elements.set(id,el),el);
}
const storage=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)});
const body=node('body'),root=node('root'),head=node('header'),frame=node('mikoto-site-frame');
frame.hidden=false;frame.contentWindow={messages:[],postMessage(m){this.messages.push(m)}};
const document={body,documentElement:root,getElementById:k=>elements.get(k)||null,querySelector:()=>head,hidden:false,get activeElement(){return active},addEventListener:(k,f)=>listeners.set(k,f)};
const location={origin:'https://example.test',protocol:'https:'};
const win={location,localStorage:storage(local),sessionStorage:storage(session),matchMedia:()=>({matches:false}),addEventListener:(k,f)=>listeners.set(k,f)};win.parent=win;
const id='7CuQMoZxh6s',ts=Date.now();
const data=(state,video,lastEnded=null)=>({version:1,state,video,lastEnded,checkedAt:new Date().toISOString()});
const v={id,title:'<script> not HTML',startedAt:new Date(ts-5000).toISOString(),scheduledAt:new Date(ts+60000).toISOString()};
status=data('upcoming',v);
const context={window:win,location,document,Date,AbortController,fetch:async()=>{fetchCount++;return{ok:true,json:async()=>status}},setTimeout:(f,ms)=>{timers.set(++i,{f,ms});return i},clearTimeout:i=>timers.delete(i),setInterval:(f,ms)=>{timers.set(++i,{f,ms});return i}};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 vm.runInNewContext(js,context);
 await flush();
 assert.equal(body.dataset.live,'upcoming');
 assert.match(node('mikoto-lm-live-title').textContent,/開始まで/);
 assert.equal(frame.contentWindow.messages.at(-1).payload.state,'upcoming');
 const refresh=[...timers.values()].find(t=>t.ms===60000).f;
 status=data('live',v);await refresh();
 assert.equal(body.dataset.live,'live');
 assert.equal(node('mikoto-lm-live-title').textContent,v.title);
 assert(node('mikoto-lm-live-intro').classList.contains('active'));
 assert([...timers.values()].some(t=>t.ms===4250));
 node('mikoto-lm-intro-skip').handlers.get('click')();
 assert(!node('mikoto-lm-live-intro').classList.contains('active'));
 await refresh();assert(!node('mikoto-lm-live-intro').classList.contains('active'),'start must not repeat');
 // Child frame requests receive the same cached state; no extra API request.
 const before=fetchCount;
 listeners.get('message')({origin:location.origin,source:frame.contentWindow,data:{type:'MIKOTO_LIVE_REQUEST_V1'}});
 assert.equal(fetchCount,before);
 listeners.get('message')({origin:location.origin,source:frame.contentWindow,data:{type:'MIKOTO_LIVE_TOGGLE_V1',value:true}});
 assert(body.classList.contains('effects-off'));
 listeners.get('message')({origin:location.origin,source:frame.contentWindow,data:{type:'MIKOTO_LIVE_TOGGLE_V1',value:false}});
 assert(!body.classList.contains('effects-off'));
 status=data('idle',null,{id,endedAt:new Date().toISOString()});
 await refresh();
 assert.equal(body.dataset.live,'idle');
 assert.equal(node('mikoto-lm-intro-headline').textContent,'THANK YOU!');
 assert([...timers.values()].some(t=>t.ms===2550));
 console.log('PASS production runtime: broadcast links, one-time start, skip, frame synchronization, toggle, confirmed end');
})().catch(e=>{console.error(e);process.exitCode=1});
