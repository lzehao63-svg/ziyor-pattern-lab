/* Run with node engine-test.mjs. Reads only the public benchmark snapshot. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {defaults,generate,revise,evolve,learnRule,applyRule,methods,transferCheck} from './engine.js';
const styles=JSON.parse(fs.readFileSync(new URL('./bench.json',import.meta.url))).styles;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function metrics(p){
 let sum=0;
 for(let i=1;i<p.length;++i)sum+=distance(p[i-1],p[i]);
 return [distance(p[0],p.at(-1)),-Math.min(...p.map(z=>z[1])),sum];
}
function area(p){
 return Math.abs(p.slice(1).reduce((s,[x,y],i)=>s+p[i][0]*y-p[i][1]*x,0))/2;
}
// Independent broad-phase sweep followed by orientation checks.
const cross=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x);
function simple(p){
 const lines=p.slice(1).map((b,i)=>{
   const a=p[i];
   return {a,b,i,left:Math.min(a[0],b[0]),right:Math.max(a[0],b[0]),bottom:Math.min(a[1],b[1]),top:Math.max(a[1],b[1])};
 }).sort((a,b)=>a.left-b.left);
 for(let i=0;i<lines.length;++i){
  const l=lines[i];
  for(let j=i+1;j<lines.length&&lines[j].left<=l.right;++j){
   const r=lines[j];
   if(Math.abs(r.i-l.i)===1||Math.abs(r.i-l.i)===p.length-2||l.top<r.bottom||l.bottom>r.top)continue;
   if(cross(l.a,l.b,r.a)*cross(l.a,l.b,r.b)<=0 && cross(r.a,r.b,l.a)*cross(r.a,r.b,l.b)<=0)return false;
  }
 }
 return true;
}
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<=t, a+' vs '+b);
let count=0,nCases=0,rounds=0,blocked=0,short=0;
function inspect(s,obj,input){
 const {parts,cap,values,sleeveIndex,truth,ref,refParts}=obj;
 const src=s.sets['开源纸样'];
 assert.equal(parts.length,src.length);
 for(const list of [parts,refParts]){
  if(!list)continue;
  assert.equal(list.length,src.length);
  list.forEach((part,k)=>{
    assert.equal(part.mark_types.length,part.marks.length);
    assert.equal(part.key,src[k].key);
    assert.equal(part.qty,src[k].qty);
    assert.ok(part.marks.flat(2).every(Number.isFinite));
    const pts=part.pts;
    assert.deepEqual(pts[0],pts.at(-1));
    assert.ok(pts.flat().every(Number.isFinite));
    assert.ok(area(pts)>1);
    assert.ok(simple(pts),s.id+' / '+part.key+' self-intersection '+JSON.stringify(input));
    count++;
  });
  const h=q=>Math.max(...q.map(p=>p[1]));
  close(h(list[0].pts),h(src[0].pts)+10*(input.length-defaults(s).length));
  close(h(list[sleeveIndex].pts),h(src[sleeveIndex].pts)+10*(input.sleeve-defaults(s).sleeve));
 }
 const v=parts[sleeveIndex];
 assert.equal(v.cap.length,cap.length);
 v.cap.forEach(([x,y],i)=>{
   close(x-values[0]/2,cap[i][0]);
   close(y-values[1],cap[i][1]);
 });
 metrics(cap).forEach((x,i)=>close(x,values[i]));
 metrics(ref).forEach((x,i)=>close(x,truth[i]));
}
assert.equal(styles.length,4);
const source=JSON.stringify(styles);
for(const s of styles){
 const base=defaults(s), d=generate(s,base);
 d.truth.forEach((x,i)=>close(x,s.truth[i],.002));
 // Reference changes cannot directly choose model predictions.
 const edited=structuredClone(s);
 edited.truth=[1,2,3];edited.ref=[];
 assert.deepEqual(generate(edited,base).cap,d.cap);
 const inputs=[base];
 for(const k of Object.keys(base)){
   for(const f of [.8,1.2])inputs.push({...base,[k]:base[k]*f});
 }
 for(let i=0;i<16;i++)inputs.push(Object.fromEntries(Object.entries(base).map(([k,v],j)=>[k,v*(i&(1<<j)?1.2:.8)])));
 for(const input of inputs){
   for(let m=0;m<methods.length;m++){
    let obj;
    try { obj=generate(s,input,m) }
    catch(e){if(s.id!=='Teagan'||input.sleeve>=base.sleeve||!/袖长不足/.test(e.message))throw e;short++;continue}
    inspect(s,obj,input);
    nCases++;
    if(m===4)close(obj.values[2],obj.features.front+obj.features.back,.025);
    if(input===base)obj.cap.forEach((p,i)=>close(distance(p,s.candidates[m][i]),0,.00001));
    if(m!==4&&input!==base)continue;
    const {ref,cap,truth,values}=obj;
    if(!obj.refParts){blocked++;continue}
    const errs=q=>q.map((x,i)=>Math.abs(x-truth[i]));
    let prev=errs(values).reduce((a,b)=>a+b)/3,worst=Math.max(...errs(values));
    const history=evolve(s,input,m,cap,truth);
    assert.equal(history.length,4);
    for(const r of history){
      const err=errs(r.values);
      close(r.mae,err.reduce((a,b)=>a+b)/3);
      assert.ok(r.mae<=prev+1e-8);
      assert.ok(Math.max(...err)<=worst+1e-6);
      assert.equal(r.rejected+Number(r.kept),r.tried);
      assert.ok(r.reason);
      inspect(s,revise(s,input,m,r.cap),input);
      rounds++;
      prev=r.mae;worst=Math.max(...err);
    }
    const guard=learnRule(cap,history.at(-1).cap,'guard');
    const recovery=applyRule(cap,JSON.parse(JSON.stringify(guard)));
    recovery.forEach((pt,i)=>close(distance(pt,history.at(-1).cap[i]),0));
    const far=cap.map(([x,y])=>[x*1.4,y*1.4]);
    assert.deepEqual(applyRule(far,guard),far);
    if(input===base){
      const check=transferCheck(s,m,guard,styles);
      assert.equal(check.n,3);
      assert.ok(check.rows.every(row=>row.id!==s.id));
      assert.ok(check.applied<=3 && check.hitsAfter<=9 && check.hitsBefore<=9);
      if(m===4 && s.id==='Simon'){
        assert.equal(check.applied,1);
        assert.equal(check.hitsBefore,3);
        assert.equal(check.hitsAfter,5);
      }
    }
    const rule=learnRule(cap,history.at(-1).cap);
    const next=applyRule(cap,JSON.parse(JSON.stringify(rule)));
    const applied=revise(s,input,m,next);
    inspect(s,applied,input);
    close(applied.values[0],metrics(history.at(-1).cap)[0]);
    close(applied.values[1],metrics(history.at(-1).cap)[1]);
   }
 }
 assert.throws(()=>evolve(s,base,4,d.cap,[600,100,300]));
 assert.throws(()=>generate(s,{...base,sleeve:NaN}));
 assert.throws(()=>generate(s,{...base,length:0}));
 assert.throws(()=>revise(s,base,4,[[0,0]]));
 assert.ok(evolve(s,base,4,d.cap,d.values).every(r=>!r.kept));
}
assert.equal(source,JSON.stringify(styles));
console.log({nCases,rounds,polygonsChecked:count,noReferenceInShortSleeve:blocked,refusedShortSleeve:short});
