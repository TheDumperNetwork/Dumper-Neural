const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'forgotten-garden.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
let now=Date.UTC(2026,11,25); const DB=new Map(),storage={getItem:k=>DB.get(k)??null,setItem:(k,v)=>DB.set(k,v)};
function makeNode(){return{children:[],style:{},dataset:{},value:'',classList:{toggle(){}},setAttribute(){},replaceChildren(){this.children=[]},append(b){this.children.push(b)},click(){if(!this.disabled)this.onclick?.()},getContext(){return null}}}
function boot(){const nodes={},events={};const doc={body:makeNode(),hidden:false,getElementById(id){return nodes[id]??=makeNode()},createElement:makeNode,addEventListener(name,fn){events[name]=fn}};doc.getElementById('mode').value='standard';doc.getElementById('level').value='4';const ctx=vm.createContext({document:doc,localStorage:storage,Date:class extends Date{static now(){return now}},matchMedia:()=>({matches:true}),requestAnimationFrame(){},console,assert,events});vm.runInContext(source,ctx);return code=>vm.runInContext("{"+code+"}",ctx)}
let run=boot();
run(`
const d=fresh(), t=Date.now();
for(let i=0;i<5;i++){
 let due=i?d.items['4:0:name'].due:t;
 let v=review(d,4,0,false,true,due);
 assert.equal(v.due-due,INTERVALS[i]*DAY);assert.equal(v.stage,i)
}
let due=d.items['4:0:name'].due,v=review(d,4,0,false,true,t+100);assert.equal(v.due,due);assert.equal(v.stage,4);
v=review(d,4,0,false,false,due);assert.equal(v.stage,0);assert.equal(v.due-due,DAY);assert.equal(dueItems(d,4,due+DAY-1).length,0);assert.equal(dueItems(d,4,due+10*DAY).length,1);
assert.equal(d.items['4:0:name'].attempts,7);
assert.equal(matches({id:0,paired:false},' Atlas ',''),true);
assert.equal(matches({id:0,paired:true},'Atlas','wrong'),false);
assert.equal(matches({id:0,paired:true},'Atlas',catalog[0].seal),true);
for(const level of [4,8,12,20]){const b=batch(fresh(),level,'standard',1,t);assert.equal(b.length,level);assert.equal(new Set(b.map(x=>x.id)).size,level);assert.equal(b.every(x=>x.paired),level===20);assert.equal(batch(fresh(),level,'endless',2,t).length,Math.min(20,level+2));assert.ok(batch(fresh(),level,'endless',2,t).every(x=>x.paired))}
console.log('Review intervals, early review, missed-day handling, difficulty and matching PASS');
`);
for(const mode of ['standard','relaxed','endless'])for(const level of [4,8,12,20]){
 run(`$('mode').value='${mode}';$('level').value='${level}';setup();$('primary').click();assert.equal(phase,'study');assert.equal(entries.length,${level});assert.equal($('primary').disabled,true);
 for(const e of entries){wing=Math.floor(e.id/10);renderMap();$('plots').children[e.id%10].click()}
 assert.equal(visited.size,entries.length);$('primary').click();assert.equal(phase,'recall');$('pause').click();assert.equal($('question').hidden,true);$('pause').click();
 document.hidden=true;events.visibilitychange();assert.equal(paused,true);document.hidden=false;$('pause').click();
 let first=current;submit(false);assert.equal(queue.some(x=>x.id===first.id),true);let due=getItem(data,level,first.id,first.paired).due;
 $('primary').click();while(phase==='recall'){const c=catalog[current.id];$('name').value=c.name;$('seal').value=c.seal;$('answer').onsubmit({preventDefault(){}});$('primary').click()}
 assert.equal(phase,'done');assert.equal(attempts,entries.length+1);assert.equal(hits,entries.length);assert.equal(getItem(data,level,first.id,first.paired).due,due);assert.ok(data.bests[bestKey(level,mode)]>0);
 if(mode==='endless'){$('primary').click();assert.equal(stage,2);assert.equal(entries.length,Math.min(20,level+2));assert.ok(entries.every(x=>x.paired))}
 $('restart').click();assert.equal(stage,1);assert.equal(score,0);assert.equal(phase,'study');$('settings').click();assert.equal(phase,'ready');`);
 console.log(mode,level,'PASS')
}
now+=31*86400000;
run=boot();
for(const level of [4,8,12,20]){
 run(`$('mode').value='daily';$('level').value='${level}';setup();assert.ok(dueItems(data,level,Date.now()).length);$('primary').click();assert.equal(phase,'recall');while(phase==='recall'){submit(true);$('primary').click()}assert.equal(phase,'done');assert.ok(data.bests[bestKey(level,mode)]>0)`);
 console.log('daily',level,'PASS')
}
run=boot();run("assert.ok(Object.keys(data.restored).length>0);assert.equal(Object.keys(data.bests).length,16);console.log('Reload, 16 independent best records PASS')");

const menu=fs.readFileSync(path.join(root,'menu.html'),'utf8');
for(const file of ['neural-grid.html','airspace.html','silent-samurai.html','forgotten-garden.html']){assert.ok(menu.includes('href=\"'+file+'\"'));assert.ok(fs.existsSync(path.join(root,file)))}
for(const file of ['index.html','menu.html','reflections.html','neural-grid.html','airspace.html','silent-samurai.html','forgotten-garden.html']){const html=fs.readFileSync(path.join(root,file),'utf8');for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);}
console.log('All runtime scripts parse and training links resolve PASS');
