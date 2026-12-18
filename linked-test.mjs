// node linked-test.mjs
// Optional independent read/edit/write check: node linked-test.mjs --cad python3
// The Python executable must have ezdxf and Shapely 2 installed.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {linkSimon,linkedDxf} from './linked.js'

const styles=JSON.parse(readFileSync(new URL('./bench.json',import.meta.url))).styles
const style=styles.find(s=>s.id==='Simon'),original=JSON.stringify(style)
const reference=style.sets['开源纸样']
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`)
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const length=p=>p.slice(1).reduce((s,b,i)=>s+dist(p[i],b),0)

assert.throws(()=>linkSimon(styles.find(s=>s.id!=='Simon')))
for(const bad of [{delta:NaN},{delta:31},{delta:-31},{sa:16},{sa:0},{pleat:19},{pleat:45}])
  assert.throws(()=>linkSimon(style,bad))
const defaults=linkSimon(style)
assert.deepEqual(defaults.rounds.map(stage=>stage.ok),[false,false,true])
assert.equal(linkedDxf(defaults),linkedDxf(defaults.rounds[2]))
near(defaults.rounds[0].values.gap,24.30036,.00001)
near(defaults.rounds[1].values.gap,4.37396,.00001)
assert.ok(defaults.values.gap<1e-6)
const directory=process.argv.includes('--cad')?mkdtempSync(join(tmpdir(),'ziyor-link-')):null
let files=0,edits=0
try {
  for(const delta of [-30,0,20,30])for(const pleat of [20,31.5,44])for(const sa of [6,10,15]) {
    const result=linkSimon(style,{delta,pleat,sa})
    assert.equal(result.rounds.length,3)
    assert.ok(result.ok)
    for(const [i,r] of result.rounds.entries()){
      const {parts,values,checks}=r
      assert.equal(parts.length,10)
      for(const [j,p] of parts.entries()) {
        if(j!==3 && j!==7)assert.deepEqual(p,reference[j])
        assert.deepEqual(p.pts[0],p.pts.at(-1))
      }
      const sleeve=parts[3],cuff=parts[7]
      assert.equal(cuff.qty,4)
      assert.equal(cuff.interfacing,2)
      // Independent measurements from the returned point arrays.
      const capEnd=sleeve.pts.findIndex(p=>dist(p,sleeve.cap.at(-1))<1e-6)
      assert.ok(capEnd>1)
      assert.deepEqual(sleeve.pts.slice(1,capEnd+1),reference[3].pts.slice(1,capEnd+1))
      const hem=sleeve.pts.slice(capEnd+1),slit=sleeve.marks[sleeve.mark_types.indexOf('placketCut')]
      assert.ok(hem.some(p=>dist(p,slit[0])<1e-6))
      near(length(slit),length(parts[9].pts.slice(0,2)))
      near(length(hem),values.sleeve)
      const folds=sleeve.marks.filter((_,j)=>sleeve.mark_types[j]==='pleats')
      for(const k of [0,3]){
        for(const mark of [folds[k],folds[k+2]])assert.ok(hem.some(p=>dist(p,mark[0])<1e-6))
        near(dist(folds[k][0],folds[k+1][0]),dist(folds[k+1][0],folds[k+2][0]))
      }
      const takeup=dist(folds[0][0],folds[2][0])+dist(folds[3][0],folds[5][0])
      near(takeup,i?pleat:31.5)
      near(length(hem)-takeup,values.net)
      near(dist(cuff.pts[1],cuff.pts[2]),241.5+delta)
      near(cuff.marks[0][0][0]-reference[7].marks[0][0][0],delta)
      assert.deepEqual(cuff.marks[1],reference[7].marks[1])
      if(i===2)near(length(hem)-takeup,dist(cuff.pts[1],cuff.pts[2]))
      assert.equal(checks.length,4)
      assert.equal(checks.every(c=>c.gap<=c.limit),r.ok)
      for(const p of [sleeve,cuff]){
        assert.deepEqual(p.cut[0],p.cut.at(-1))
        assert.equal(p.notches.length,2)
      }
      const text=linkedDxf(r)
      assert.ok(!text.includes('INSERT') && !text.includes('NaN') && !text.includes('undefined'))
      assert.ok(text.endsWith('0\r\nEOF\r\n'))
      for(const [pattern,num] of [['POLYLINE\r\n8\r\nNET',10],['POLYLINE\r\n8\r\nCUT_REVIEW',2],
        ['POINT\r\n8\r\nMATCH',4],['LINE\r\n8\r\nPLEATS',6],['LINE\r\n8\r\nSLIT',1]])
        assert.equal(text.split(pattern).length-1,num)
      files++
      if(directory)writeFileSync(join(directory,files+'-'+sa+'.dxf'),text)
    }
    edits++
  }
  assert.equal(JSON.stringify(style),original)
  console.log('Simon',edits,'parameter combinations,',files,'stages and exports OK')
  if(directory){
    const python=process.argv[process.argv.indexOf('--cad')+1]||'python3'
    const check=spawnSync(python,['-c',String.raw`
import sys,io,ezdxf
from shapely.geometry import Polygon
from pathlib import Path
count=0
worst=0.
def outlines(m,layer):
    return [p for p in m.query("POLYLINE") if p.dxf.layer==layer]
def points(m):
    return outlines(m,'NET')+outlines(m,'CUT_REVIEW')
for path in Path(sys.argv[1]).glob("*.dxf"):
    d=ezdxf.readfile(path)
    audit=d.audit()
    assert not audit.errors and not audit.fixes
    m=d.modelspace()
    assert not m.query("INSERT") and d.header['$INSUNITS']==4
    assert all(not l.is_locked() for l in d.layers)
    assert len(outlines(m,'NET'))==10 and len(outlines(m,'CUT_REVIEW'))==2
    assert all(p.is_closed for p in points(m))
    original=[list(p.points()) for p in points(m)]
    polygons=[Polygon(v) for v in original]
    assert all(p.is_valid and min(p.bounds)>0 for p in polygons)
    sa=float(path.stem.split('-')[1])
    for cut,net in [(polygons[10],polygons[3]),(polygons[11],polygons[7])]:
        assert cut.contains(net)
        worst=max(worst,abs(cut.exterior.distance(net.exterior)-sa))
    for contour in points(m):
        v=contour.vertices[0]
        v.dxf.location=v.dxf.location+(1,0,0)
    stream=io.StringIO()
    d.write(stream)
    stream.seek(0)
    after=points(ezdxf.read(stream).modelspace())
    assert len(after)==len(original)
    for before,poly in zip(original,after):
        before[0]=before[0]+(1,0,0)
        actual=list(poly.points())
        assert len(actual)==len(before)
        assert max(a.distance(b) for a,b in zip(before,actual))<1e-7
        count+=1
assert count==int(sys.argv[2])*12 and worst<1e-5
print("DXF vertex edits:",count,"max offset error:",worst,"mm")
`,directory,String(files)],{stdio:'inherit'})
    if(check.error)throw check.error
    assert.equal(check.status,0)
  }
} finally {
  if(directory)rmSync(directory,{recursive:true,force:true})
}
