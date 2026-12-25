const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'lighthouse-keeper.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const core=source.split('const $=')[0];
const sandbox={assert,console};
vm.runInNewContext(core+`
let seed=50219;
function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
let checks=0;
for(let cat=0;cat<4;cat++)for(let i=0;i<500;i++)for(const target of [false,true]){
 const signal=makeSignal(cat,target,rng);assert.equal(isTarget(cat,signal),target);assert.ok(signal.slot>=0&&signal.slot<3);checks++;
}
assert.equal(isTarget(3,{kind:"vessel",lamps:2,shape:"circle"}),false);
assert.equal(isTarget(3,{kind:"vessel",lamps:1,shape:"diamond"}),false);
assert.equal(isTarget(3,{kind:"vessel",lamps:2,shape:"diamond"}),true);
assert.equal(isTarget(1,{kind:"motion",direction:1}),false);
assert.equal(isTarget(2,{kind:"beacon",phase:0}),false);
console.log(checks+" target/distractor generations PASS");
assert.deepEqual(PROFILES.map(p=>p.seconds),[120,240,360,600]);
for(let i=1;i<4;i++){assert.ok(PROFILES[i].traffic>PROFILES[i-1].traffic);assert.ok(PROFILES[i].maxGap>PROFILES[i-1].maxGap);assert.ok(PROFILES[i].target<PROFILES[i-1].target);assert.ok(PROFILES[i].window<PROFILES[i-1].window);}
for(let i=0;i<4;i++){const p=profile(i,"endless",20),base=PROFILES[i];assert.ok(p.traffic>=base.traffic&&p.maxGap>=base.maxGap&&p.window<=base.window&&p.target<=base.target);assert.ok(p.window>=3.4);}
const db=new Map(),store={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
let sessions=0,events=0;
for(let lev=0;lev<4;lev++)for(const mode of MODES)for(let cat=0;cat<4;cat++){
 for(let rep=0;rep<3;rep++){
 const w=makeWatch(lev,mode,cat,rng);w.start();let lastId=0,lastEnd=0,expectedHits=0,expectedMiss=0,expectedFalse=0,expectedRT=0,starts=[];
 assert.equal(w.report(),"false");expectedFalse++;
 const limit=mode==="standard"?PROFILES[lev].seconds:300;
 for(let i=0;i<limit*4;i++){
  w.tick(.25);const snap=w.snapshot(),e=snap.event;
  if(e&&e.id!==lastId){assert.ok(e.start>=lastEnd+PROFILES[lev].minGap-1e-8);assert.ok(e.end>e.start);assert.equal(e.target,isTarget(cat,e.signal));assert.ok(e.end<=snap.duration);lastId=e.id;lastEnd=e.end;starts.push(e.start);events++;
   if(e.target){if(rep===1&&e.id%3===0){expectedMiss++;}else{assert.equal(w.report(),"hit");expectedHits++;expectedRT+=Math.round((snap.elapsed-e.start)*1000);}}
   else if(rep===1){assert.equal(w.report(),"false");expectedFalse++;}
  }
  if(i===50){const before=w.snapshot();w.pause();w.tick(500);assert.equal(w.snapshot().elapsed,before.elapsed);assert.deepEqual(w.snapshot().event,before.event);assert.equal(w.report(),"inactive");w.resume();}
 }
 if(mode==="standard"){assert.equal(w.snapshot().phase,"finished");assert.equal(w.snapshot().elapsed,limit);}
 else{const pending=w.snapshot().event;if(pending?.target&&!pending.hit&&rep===1&&pending.id%3===0)expectedMiss--;w.finish();}
 const s=w.getStats();assert.equal(s.phase,"finished");assert.equal(s.hits,expectedHits);assert.equal(s.misses,expectedMiss);assert.equal(s.falseAlarms,expectedFalse);assert.equal(s.rt,expectedHits?Math.round(expectedRT/expectedHits):null);
 assert.equal(s.windows.reduce((sum,x)=>sum+x.hits,0),s.hits);assert.equal(s.windows.reduce((sum,x)=>sum+x.misses,0),s.misses);assert.equal(s.windows.reduce((sum,x)=>sum+x.falseAlarms,0),s.falseAlarms);assert.ok(s.accuracy>=0&&s.accuracy<=100);
 if(starts.length>=3)assert.ok(new Set(starts.slice(1).map((x,i)=>(x-starts[i]).toFixed(3))).size>1);
 saveBest(store,lev,mode,cat,s);sessions++;
 }
}
const keys=Object.keys(readBests(store));assert.equal(keys.length,32);assert.ok(keys.every(k=>!k.includes("relaxed")));
assert.equal(saveBest(store,0,"standard",0,{phase:"finished",accuracy:100,hits:20,misses:0,complete:false,elapsed:60}),false);
assert.equal(saveBest(store,0,"endless",0,{phase:"finished",accuracy:100,hits:20,misses:0,elapsed:60}),false);
assert.equal(saveBest(store,0,"relaxed",0,{phase:"finished",accuracy:100,hits:20,misses:0,elapsed:600}),false);
assert.deepEqual(readBests({getItem:()=>"{malformed"}),{});
assert.equal(saveBest({getItem:()=>null,setItem(){throw Error("quota")}},0,"standard",0,{phase:"finished",accuracy:100,hits:3,misses:0,complete:true,elapsed:120}),false);
const w=makeWatch(0,"standard",0,()=>0);w.start();w.tick(5);assert.equal(w.snapshot().event.target,true);w.tick(.75);w.pause();w.tick(20);w.resume();w.tick(.25);assert.equal(w.report(),"hit");assert.equal(w.getStats().rt,1000);assert.equal(w.report(),"false");w.finish();assert.equal(w.getStats().misses,0);assert.equal(w.getStats().hits,1);
const a=makeWatch(0,"standard",0,()=>0);a.start();a.tick(5.5);a.finish();assert.equal(a.getStats().misses,0);
console.log(sessions+" simulated sessions, "+events+" scheduled events, all 48 configurations, timing, scoring and 32 independent score profiles PASS");
`,sandbox);
// Lightweight DOM/Canvas simulation: exercise integration without installing a browser.
let time=0,raf,hidden=false;
const nodes=new Map(),listeners={};
const gradient={addColorStop(){}};
const context=new Proxy({}, {get:(o,k)=>k==='createLinearGradient'?()=>gradient:()=>{},set:()=>true});
function node(id=''){return {id,selectedIndex:0,value:id==='mode'?'standard':id==='lighting'?'auto':'35',checked:false,disabled:false,hidden:false,style:{},children:[],clientWidth:390,tagName:'DIV',attrs:{},getContext:()=>context,setAttribute(k,v){this.attrs[k]=v},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},addEventListener(k,fn){this[k]=fn},click(){this.onclick?.()}}}
const doc={getElementById(id){if(!nodes.has(id))nodes.set(id,node(id));return nodes.get(id)},createElement:()=>node(),addEventListener(k,fn){(listeners[k]??=[]).push(fn)},get hidden(){return hidden},activeElement:{tagName:'BODY'}};
const memory=new Map();
vm.runInNewContext(source,{console,document:doc,performance:{now:()=>time},requestAnimationFrame:fn=>{raf=fn},matchMedia:()=>({matches:false}),localStorage:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},window:{},Math});
const get=id=>doc.getElementById(id);
get('start').click();assert.equal(get('detect').disabled,false);
time=1000;raf(time);assert.equal(get('elapsed').textContent,'0:01');
get('telescope').click();assert.equal(get('telescope').attrs['aria-pressed'],'true');
get('pause').click();time=8000;raf(time);assert.equal(get('elapsed').textContent,'0:01');assert.equal(get('detect').disabled,true);
get('pause').click();time=9000;raf(time);assert.equal(get('elapsed').textContent,'0:02');
hidden=true;listeners.visibilitychange.forEach(f=>f());assert.equal(get('pause').textContent,'Resume');hidden=false;listeners.visibilitychange.forEach(f=>f());
get('pause').click();get('finish').click();assert.equal(get('result').hidden,false);assert.equal(get('stage').textContent,'Ended');
get('restart').click();assert.equal(get('elapsed').textContent,'0:00');
console.log('Simulated DOM controls, Canvas drawing calls, automatic tab pause and restart PASS');
const menu=fs.readFileSync(path.join(root,'menu.html'),'utf8');
assert.ok(menu.includes('href="lighthouse-keeper.html"'));
for(const m of menu.matchAll(/href="([^"]+\.html)"/g))assert.ok(fs.existsSync(path.join(root,m[1])),m[1]);
for(const f of fs.readdirSync(root).filter(x=>x.endsWith('.html')))for(const m of fs.readFileSync(path.join(root,f),'utf8').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(m[1],{filename:f});
console.log('All runtime scripts parse and all nine training links resolve PASS');
