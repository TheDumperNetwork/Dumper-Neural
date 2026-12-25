const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'clockwork.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const db=new Map(),storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
function element(){return {children:[],style:{},dataset:{},value:'',attrs:{},classList:{toggle(){},add(){}},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]},replaceChildren(){this.children=[]},append(n){this.children.push(n)},contains(){return false},querySelectorAll(){return[]},click(){if(!this.disabled)this.onclick?.()},getContext(){return null}}}
function boot(){const nodes={},events={};const document={body:element(),hidden:false,activeElement:null,getElementById(id){return nodes[id]??=element()},createElement:element,addEventListener(k,v){events[k]=v}};document.getElementById('mode').value='standard';document.getElementById('level').value='0';const c=vm.createContext({document,localStorage:storage,matchMedia:()=>({matches:true}),requestAnimationFrame(){},console,assert,events});vm.runInContext(source,c);return code=>vm.runInContext('{'+code+'}',c)}
let run=boot();
run(`
let seed=127;const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
let cases=0,gearAnswers=new Set();
function exhaustive(p){ // Independent exhaustive direction assignment on the driven connected component.
 const reached=new Set([0]);for(let i=0;i<p.points.length;i++)for(const [a,b] of p.edges){if(reached.has(a)||reached.has(b)){reached.add(a);reached.add(b)}}
 const ids=[...reached];let solutions=[];
 for(let m=0;m<2**ids.length;m++){const a=Array(p.points.length).fill(0);ids.forEach((id,i)=>a[id]=m&(1<<i)?1:-1);if(a[0]!==p.dir)continue;if(p.edges.every(([x,y])=>a[x]===-a[y]))solutions.push(a)}
 return !solutions.length?'jam':!reached.has(p.output)?'idle':solutions[0][p.output]===1?'cw':'ccw'
}
for(let l=0;l<4;l++)for(let i=0;i<250;i++){
 const p=generate('rotation',l,rng);assert.ok(validate(p));let found=0;
 for(let j=0;j<p.options.length;j++){const a=p.options[j].r;let matches=false;for(let shift=0;shift<a.length;shift++)if(a.every((v,k)=>v===p.ref[(k+shift)%a.length]))matches=true;if(matches){found++;assert.equal(j,p.answer)}}
 assert.equal(found,1);assert.notEqual(canon(p.ref),canon(mirror(p.ref)));cases++;
 const q=generate('assembly',l,rng);assert.ok(validate(q));let solution=q.parts.map(x=>({id:x.id,slot:q.slots.indexOf(x.id),angle:x.target}));assert.ok(solveAssembly(q,solution));assert.ok(!solveAssembly(q,q.initial));solution[0].angle=(solution[0].angle+1)%q.steps;assert.ok(!solveAssembly(q,solution));cases++;
 const g=generate('gears',l,rng);assert.ok(validate(g));assert.equal(g.answer,exhaustive(g));for(let a=0;a<g.points.length;a++)for(let b=a+1;b<g.points.length;b++)assert.ok(Math.hypot(g.points[a][0]-g.points[b][0],g.points[a][1]-g.points[b][1])>=.99999);gearAnswers.add(g.answer);cases++;
}
assert.equal(gearAnswers.size,4);assert.equal(cases,3000);
assert.deepEqual(Array.from(solveGears(3,[[0,1],[1,2]]).directions),[1,-1,1]);assert.equal(solveGears(3,[[0,1],[1,2],[2,0]]).jam,true);
assert.equal(effectiveLevel(0,'endless',1),0);assert.equal(effectiveLevel(0,'endless',4),1);assert.equal(effectiveLevel(1,'endless',100),3);assert.equal(effectiveLevel(1,'standard',100),1);
console.log('3,000 generated puzzles, unique rotations, assembly solutions, independently verified gear directions and all difficulty profiles PASS');
`);
for(const mode of ['standard','endless','relaxed'])for(let l=0;l<4;l++){
 run(`
 $('mode').value='${mode}';$('level').value='${l}';setup();$('primary').click();assert.equal(phase,'solve');
 function answerPuzzle(wantCorrect){
  if(puzzle.kind==='assembly'){for(const part of puzzle.parts){selected=part.id;let placed=placements.find(x=>x.id===selected);while(placed.angle!==part.target)doRotate(1);doSlot(puzzle.slots.indexOf(part.id))}if(!wantCorrect){selected=0;doRotate(1)}}
  else if(puzzle.kind==='rotation')actChoose(wantCorrect?puzzle.answer:(puzzle.answer+1)%puzzle.options.length);
  else actChoose(wantCorrect?puzzle.answer:['cw','ccw','idle','jam'].find(x=>x!==puzzle.answer));
  $('primary').click();assert.equal(phase,'review');assert.equal(correct,wantCorrect);assert.ok(feedback.length>10)
 }
 $('pause').click();assert.equal(paused,true);assert.equal($('primary').disabled,true);$('pause').click();
 document.hidden=true;events.visibilitychange();assert.equal(paused,true);document.hidden=false;$('pause').click();
 const typeSet=new Set();
 for(let i=0;i<(mode==='standard'?9:mode==='endless'?7:3);i++){
  typeSet.add(puzzle.kind);const wantCorrect=mode==='endless'?i<4:i!==1;answerPuzzle(wantCorrect);
  if(mode==='relaxed'&&i===1){const before=score,count=attempts;retry();assert.equal(phase,'experiment');assert.equal(score,before);assert.equal(attempts,count);if(puzzle.kind==='assembly'){for(const x of puzzle.parts){selected=x.id;let placed=placements.find(y=>y.id===selected);while(placed.angle!==x.target)doRotate(1);doSlot(puzzle.slots.indexOf(x.id))}}else actChoose(puzzle.answer);$('primary').click();assert.equal(phase,'review');assert.equal(score,before);assert.equal(attempts,count)}
  $('primary').click()
 }
 assert.equal(typeSet.size,3);assert.ok(score>0);assert.equal(data.best[level+':'+mode],score);
 if(mode!=='relaxed')assert.equal(phase,'done');if(mode==='endless')assert.equal(attempts-hits,3);
 $('restart').click();assert.equal(round,1);assert.equal(score,0);assert.equal(phase,'solve');$('settings').click();assert.equal(phase,'ready');
 `);
 console.log(mode,l,'PASS')
}
run=boot();run("assert.equal(Object.keys(data.best).length,12);console.log('Persistence and 12 mode/difficulty records PASS')");
const menu=fs.readFileSync(path.join(root,'menu.html'),'utf8');
for(const file of ['neural-grid.html','airspace.html','silent-samurai.html','forgotten-garden.html','clockwork.html']){assert.ok(menu.includes('href="'+file+'"'));assert.ok(fs.existsSync(path.join(root,file)))}
for(const file of fs.readdirSync(root).filter(x=>x.endsWith('.html'))){const html=fs.readFileSync(path.join(root,file),'utf8');for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);}
console.log('All runtime scripts parse and five training links resolve PASS');
