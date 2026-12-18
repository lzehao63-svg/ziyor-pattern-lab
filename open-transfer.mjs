// Offline replay of the published FreeSewing subset (see WHOLE-NOTICE.txt).
// node open-transfer.mjs [--full] [--check]  (Node 20+, no dependencies)
// This does not fit a model or use any other group in the data bundle.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const raw=JSON.parse(readFileSync(new URL('whole-data.json',import.meta.url)))
const db=JSON.parse(gunzipSync(Buffer.from(raw,'base64'))).open
const output=new URL('open-transfer.json',import.meta.url)
const full=process.argv.includes('--full')
const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0)
const family=x=>x.design==='Simone'?'Simon':x.design
const unique=a=>[...new Set(a)]
const samples=db.ids.map(id=>db.items[id])
const designs=unique(samples.map(x=>x.design))
const groups=unique(samples.map(family))
const bodies=unique(samples.map(x=>x.body))
assert.equal(db.mode,'open')
assert.equal(unique(db.ids).length,samples.length)
assert.ok(samples.every(x=>x.kind==='open' && /^FS-/.test(x.id)))
const checks={attempted:0,retained:0,recipes:0,matchedOutlines:0,dimensionEligible:0}

function aligned(points,scale=[1,1],rotation=0){
  const q=points.map(([a,b])=>{
    const x=Math.round(a*scale[0]*1e6)*1e-6,y=Math.round(b*scale[1]*1e6)*1e-6
    return [[x,y],[-y,x],[-x,-y],[y,-x]][rotation]
  })
  const xs=q.map(p=>p[0]),ys=q.map(p=>p[1])
  const l=Math.min(...xs),r=Math.max(...xs),u=Math.min(...ys),d=Math.max(...ys)
  return {w:r-l,h:d-u,points:q.map(([x,y])=>[x-(l+r)/2,y-(u+d)/2])}
}
// Densify to at most 3 mm, walking each source point to the closest exact
// destination segment. This mirrors the published metric at the stored pose.
function directed(a,b){
  const segments=b.map(([x,y],i)=>{
    const end=b[(i+1)%b.length],dx=end[0]-x,dy=end[1]-y
    return {x,y,dx,dy,inv:1/(dx*dx+dy*dy||1)}
  })
  let max=0
  for(let i=0;i<a.length;i++){
    const [x,y]=a[i],q=a[(i+1)%a.length],dx=q[0]-x,dy=q[1]-y
    const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/3))
    for(let k=0;k<count;k++){
      const px=x+dx*k/count,py=y+dy*k/count
      let best=Infinity
      for(const s of segments){
        const u=px-s.x,v=py-s.y,t=Math.max(0,Math.min(1,(u*s.dx+v*s.dy)*s.inv))
        const ex=u-t*s.dx,ey=v-t*s.dy
        best=Math.min(best,ex*ex+ey*ey)
        if(best<=max)break
      }
      max=Math.max(best,max)
    }
  }
  return Math.sqrt(max)
}
const references=Object.fromEntries(db.ids.map(id=>[id,db.bank[id].map(p=>aligned(p.pts))]))
function verify(id,result){
  const ref=db.bank[id],pred=db.bank[result.donor],pairs=result.pairs
  checks.recipes++
  assert.equal(result.scale.length,pred.length)
  for(const [side,all] of [['r',ref],['p',pred]]){
    assert.deepEqual(pairs.map(p=>p[side]).filter(j=>j>=0).sort((a,b)=>a-b),all.map((_,i)=>i))
  }
  const s={n:pairs.length,ref:ref.length,pred:pred.length,missing:0,extra:0,match:0,geo:0,ok:0,dsum:0}
  for(const p of pairs){
    assert.ok(p.r>=0 || p.p>=0)
    if(p.r<0){s.extra++;continue}
    if(p.p<0){s.missing++;continue}
    s.match++
    checks.matchedOutlines++
    const a=ref[p.r],b=pred[p.p],r=references[id][p.r],q=aligned(b.pts,result.scale[p.p],p.rot)
    const w=q.w-r.w,h=q.h-r.h
    assert.ok(Math.abs(w-p.w)<.00051 && Math.abs(h-p.h)<.00051)
    const eligible=Math.max(Math.abs(w),Math.abs(h))<=5.00051
    if(eligible)checks.dimensionEligible++
    let distance=p.d
    if(full || eligible){
      distance=Math.max(directed(r.points,q.points),directed(q.points,r.points))
      assert.ok(Math.abs(distance-p.d)<.00051,`${id} ${p.r} ${distance} ${p.d}`)
    }
    const geo=Math.max(Math.abs(w),Math.abs(h),distance)<=5+1e-9
    const ok=geo && !!(a.qty && a.qty===b.qty) && a.role===b.role && a.roleDetail===b.roleDetail && a.valid && b.valid
    assert.equal(geo,p.geo)
    assert.equal(ok,p.ok)
    s.geo+=Number(geo)
    s.ok+=Number(ok)
    s.dsum+=p.d
  }
  assert.equal(s.n,s.match+s.missing+s.extra)
  s.all=Number(s.ok===s.n && s.n>0)
  for(const k of Object.keys(s))assert.ok(Math.abs(s[k]-result.stats[k])<1e-6,id+' '+k)
  return s
}

const folds=[]
const replay=samples.map(target=>{
  const train=samples.filter(v=>family(v)!==family(target) && v.body!==target.body).map(v=>v.id)
  const eligible=new Set(train)
  assert.equal(eligible.size,target.nTrain)
  assert.ok(!eligible.has(target.id))
  folds.push({id:target.id,nTrain:train.length,eligibleHash:hash(train)})
  const stats=target.results.map(r=>{
    assert.ok(eligible.has(r.donor))
    return verify(target.id,r)
  })
  assert.equal(target.rounds.length,db.summary.length)
  return target.rounds.map((x,i)=>{
    assert.ok(eligible.has(x.attempt),target.id+' attempt')
    assert.ok(eligible.has(target.results[x.result].donor),target.id+' donor')
    checks.attempted++
    checks.retained++
    const champion=target.rounds[x.champ]
    assert.equal(x.keep,x.champ===i)
    assert.equal(x.result,champion.result)
    if(i){
      const prev=target.rounds[i-1]
      if(!x.keep)assert.equal(x.champ,prev.champ)
      assert.ok(champion.val<=target.rounds[prev.champ].val)
    }else assert.equal(x.champ,0)
    return {...stats[x.result],kept:Number(x.keep),design:target.design}
  })
})
function aggregate(rows){
  const s={}
  for(const k of ['n','ref','pred','match','missing','extra','geo','ok','all','kept'])s[k]=sum(rows,r=>r[k])
  s.mean=s.match?Number((sum(rows,r=>r.dsum)/s.match).toFixed(3)):null
  s.count=rows.length
  return s
}
const rounds=db.summary.map((published,i)=>{
  const rows=replay.map(seq=>seq[i]),s=aggregate(rows)
  s.passedDesigns=designs.filter(d=>rows.filter(r=>r.design===d).every(r=>r.all)).length
  for(const k of Object.keys(s))assert.ok(s[k]===published[k] || k==='mean' && Math.abs(s.mean-published.mean)<=.00101,'round '+(i+1)+' '+k)
  return {round:i+1,...s}
})
const byDesign=designs.map(design=>{
  const series=replay.filter(seq=>seq[0].design===design)
  return {design,first:aggregate(series.map(seq=>seq[0])),last:aggregate(series.map(seq=>seq.at(-1)))}
})
const report={
  experiment:'FreeSewing 跨设计与人台留出记录复审',
  source:'whole-data.json → open',openSHA256:hash(db),archiveLock:db.lock,
  scope:'历史回放，未重新训练，非独立新款盲测。仅复核存档配对和方向，不重新求最优匹配。',
  split:'每个目标排除同设计族和同人台。Simon 与 Simone 合并为一个族。按公开字段重建可用库，核对每轮尝试和保留来源。存档未列历史内层训练成员，无法审计全部训练数据流。',
  metric:'严格分母含配对、漏片和多片。宽高差与轮廓双向最大距离均需 ≤5 mm，并核对细类、裁数及存档拓扑有效标记。整套须全部通过。mean 仅统计已配对片的最大差均值，单位 mm。',
  verification:'复算各配对的包围盒，重测所有宽高达标候选的轮廓。--full 可重测全部配对轮廓。均值使用存档的三位小数偏差。',
  samples:samples.length,designs:designs.length,families:groups.length,bodies:bodies.length,
  checks,folds,byDesign,rounds
}
const text=JSON.stringify(report,null,2)+'\n'
if(process.argv.includes('--check'))assert.equal(readFileSync(output,'utf8'),text)
else writeFileSync(output,text)
console.log(checks)
console.table(rounds.filter(x=>[1,5,24,32,46,64,128,256,512].includes(x.round)))
