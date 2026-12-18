// Simon 4.10.2, sampled seams and marks from bench.json. See NOTICE.txt.
// Geometry uses drawing coordinates (millimetres, +y down) until DXF export.
// This is one explicit assembly hypothesis: two pleats, equal attachment
// lengths, no extra placket overlap compensation. Review before cutting.
import {bounds} from './exchange.js'

function requireThat(ok,message) { if(!ok) throw Error(message) }
function parameter(value,lo,hi,label) {
  requireThat(Number.isFinite(value) && value>=lo && value<=hi,label+'须在 '+lo+' 至 '+hi+' mm 之间')
  return value
}
const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v)
const arc=path=>path.reduce((a,p,i)=>i?a+distance(p,path[i-1]):a,0)
const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]
const same=(a,b)=>distance(a,b)<1e-6
const close=path=>[...path,path[0].slice()]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
const next=(a,i)=>a[(i+1)%a.length]

// Intersections of adjacent parallel offsets. At an inside bend, an offset
// can consume a short source segment. Remove that segment, then re-intersect
// the surviving support lines. Only the two reviewed Simon profiles use this.
function allowance(path,mm) {
  requireThat(same(path[0],path.at(-1)),'净样未闭合')
  const points=path.slice(0,-1)
  const sign=Math.sign(points.reduce((s,p,i)=>s+cross(p,next(points,i)),0))
  let edges=points.map((p,i)=>{
    const q=next(points,i),l=distance(p,q)
    requireThat(l>1e-6 && sign,'缝份轮廓存在退化线段')
    const dx=(q[0]-p[0])/l,dy=(q[1]-p[1])/l
    return {a:[p[0]+sign*mm*dy,p[1]-sign*mm*dx],v:[dx,dy]}
  })
  for(let attempt=0;attempt<32 && edges.length>=3;attempt++){
    const cut=edges.map(({a,v},i)=>{
      const b=edges[(i+edges.length-1)%edges.length]
      const den=cross(v,b.v)
      if(Math.abs(den)<1e-9)return a
      const n=cross(sub(b.a,a),b.v)/den
      requireThat(Math.abs(n)<mm*4,'缝份转角过尖，需人工复核')
      return [a[0]+n*v[0],a[1]+n*v[1]]
    })
    const ok=edges.filter(({v},i)=>dot(sub(next(cut,i),cut[i]),v)>1e-6)
    if(ok.length===edges.length)return close(cut)
    edges=ok
  }
  throw Error('无法构造稳定的缝份线')
}

function atDistance(lines,d) {
  for(const [a,b] of lines){
    const length=distance(a,b)
    if(d<=length+1e-8)return mix(a,b,d/length)
    d-=length
  }
  throw Error('对位点超出接缝')
}
function station(lines,p) {
  let sum=0
  for(const [a,b] of lines){
    const length=distance(a,b)
    if(Math.abs(distance(p,a)+distance(p,b)-length)<1e-7)return sum+distance(p,a)
    sum+=length
  }
  throw Error('对位点未落在接缝上')
}

function identify(parts) {
  const get=key=>parts.find(p=>p.key==='simon.'+key)
  const sleeve=get('sleeve'),cuff=get('cuff'),under=get('sleevePlacketUnderlap')
  requireThat(parts.length===10 && sleeve && cuff && under,'需要 Simon 长袖衬衫完整开源原型')
  requireThat(cuff.qty===4 && cuff.interfacing===2 && cuff.pts.length===7,'请复核袖克夫面料和衬料裁数')
  const kind=sleeve.mark_types
  const slit=kind.indexOf('placketCut')
  const pleats=kind.map((tag,i)=>tag==='pleats'?i:-1).filter(i=>i>=0)
  const index=q=>sleeve.pts.findIndex(v=>same(v,q))
  const start=index(sleeve.cap.at(-1))+1
  requireThat(start>1 && slit>=0 && pleats.length===6,'无法定位袖口、双褶或开衩')
  const slitAt=index(sleeve.marks[slit][0])
  const folds=[0,3].map(j=>{
    const a=pleats[j],b=pleats[j+2],first=index(sleeve.marks[a][0]),last=index(sleeve.marks[b][0])
    requireThat(first>start && last===first+1 && Math.abs(sleeve.pts[first][1]-sleeve.pts[last][1])<1e-5,
      '请核对两个褶位的边线')
    return {first,last,marks:pleats.slice(j,j+3)}
  })
  requireThat(start<slitAt && slitAt<folds[0].first && folds[0].last<folds[1].first,'袖口工艺线顺序异常')
  return {start,slit,slitAt,folds,sleeve,cuff,under}
}

// Redistribute only the free spans of the cuff edge. The two straight
// take-up intervals remain explicit, rather than scaling the complete sleeve.
function shapeSleeve(spec,span,pleat) {
  const {sleeve,start,folds,slit,slitAt}=spec
  const hem=sleeve.pts.slice(start)
  const left=hem.at(-1)[0],right=hem[0][0],mid=(left+right)/2
  const original=folds.reduce((sum,f)=>sum+distance(sleeve.pts[f.first],sleeve.pts[f.last]),0)
  const scale=(span-pleat)/(right-left-original)
  requireThat(scale>0,'收褶量超出可用袖口')
  const pts=sleeve.pts.map(p=>p.slice())
  let x=mid+span/2
  pts[start][0]=x
  for(let i=start+1;i<pts.length;i++){
    x-=folds.some(f=>f.last===i)?pleat/2:(sleeve.pts[i-1][0]-sleeve.pts[i][0])*scale
    pts[i][0]=x
  }
  pts[0]=pts.at(-1).slice()
  const marks=sleeve.marks.slice()
  function move(i,q) {
    const original=sleeve.marks[i]
    marks[i]=original.map(([a,b])=>[q[0]+a-original[0][0],q[1]+b-original[0][1]])
  }
  move(slit,pts[slitAt])
  for(const f of folds)f.marks.forEach((n,j)=>move(n,mix(pts[f.first],pts[f.last],j/2)))
  return {...sleeve,pts,marks}
}

// Cuff right edge moves as a unit. Maintain bevel sizes and button offsets.
function shapeCuff(cuff,delta){
  const shifted=([x,y])=>[x+delta,y]
  const pts=cuff.pts.map((p,j)=>j>=2 && j<=4?shifted(p):p.slice())
  const marks=cuff.marks.map(line=>line[0][0]>cuff.pts[2][0]/2?line.map(shifted):line)
  return {...cuff,pts,marks}
}
function sew(spec,sleeve,cuff,sa){
  const {start,folds,slitAt,slit}=spec
  const raw=sleeve.pts.slice(start)
  const pleat=folds.reduce((t,f)=>t+distance(sleeve.marks[f.marks[0]][0],sleeve.marks[f.marks[2]][0]),0)
  // Walk around the closed sleeve from the slit, omitting the folded spans.
  // The underarm seam joins the two ends of this polyline without a bridge.
  const left=[],right=[]
  for(let j=start;j<sleeve.pts.length-1;j++){
    if(!folds.some(f=>f.first===j))(j>=slitAt?left:right).push([sleeve.pts[j],sleeve.pts[j+1]])
  }
  const route=left.concat(right)
  const total=arc(raw),net=total-pleat,w=distance(cuff.pts[1],cuff.pts[2])
  const placket=arc(sleeve.marks[slit])
  return {route,values:{cuff:w,sleeve:total,pleat,net,gap:Math.abs(net-w),sa,placket}}
}
function correction(spec,pleat,cuff,sa){
  let lo=170,hi=355
  for(let i=0;i<32;i++){
    const width=(lo+hi)/2
    const {values:v}=sew(spec,shapeSleeve(spec,width,pleat),cuff,sa)
    if(v.net<v.cuff)lo=width
    else hi=width
  }
  return shapeSleeve(spec,(lo+hi)/2,pleat)
}
function stage(base,spec,sleeve,cuff,sa,label,reason) {
  const {values,route}=sew(spec,sleeve,cuff,sa)
  const stations=[.125,.875]
  const a=stations.map(u=>atDistance(route,u*values.net))
  const b=stations.map(u=>mix(cuff.pts[1],cuff.pts[2],u))
  const sn={...sleeve,cut:allowance(sleeve.pts,sa),notches:a}
  const cn={...cuff,cut:allowance(cuff.pts,sa),notches:b}
  const parts=base.map(p=>p===spec.sleeve?sn:p===spec.cuff?cn:p)
  const check=(label,gap,limit)=>({label,gap,limit,ok:gap<=limit})
  const checks=[
    check('袖口收褶后与袖克夫',values.gap,2),
    check('两处对位点最大差',Math.max(...a.map((p,i)=>Math.abs(station(route,p)-distance(cuff.pts[1],b[i])))),2),
    check('开衩与小袖衩',Math.abs(values.placket-distance(spec.under.pts[0],spec.under.pts[1])),2),
    check('袖底两侧缝长',Math.abs(distance(sn.pts[0],sn.pts[1])-distance(sn.pts[spec.start-1],sn.pts[spec.start])),2)
  ]
  return {label,reason,parts,values,checks,ok:checks.every(c=>c.ok)}
}

// All inputs in mm. A round has the same export shape as the final result.
export function linkSimon(style,{delta=20,pleat=31.5,sa=10}={}){
  parameter(delta,-30,30,'袖克夫改量')
  parameter(pleat,20,44,'双褶总收量')
  parameter(sa,6,15,'缝份')
  const base=style?.sets?.['开源纸样']
  requireThat(style?.id==='Simon' && Array.isArray(base),'请选择 Simon 长袖衬衫')
  const spec=identify(base),cuff=shapeCuff(spec.cuff,delta)
  const old=sew(spec,spec.sleeve,spec.cuff,sa).values
  const span=distance(spec.sleeve.pts[0],spec.sleeve.pts[spec.start])
  const linked=shapeSleeve(spec,span+delta+pleat-old.pleat,pleat)
  const rounds=[
    stage(base,spec,spec.sleeve,cuff,sa,'仅改袖克夫','先同步面衬轮廓和扣位，保留原袖片作对照。'),
    stage(base,spec,linked,cuff,sa,'联动袖口与褶','按改量调整袖口展开宽和两处褶位，保持袖山与开衩长度。'),
    stage(base,spec,correction(spec,pleat,cuff,sa),cuff,sa,'配缝复核','按实际折线弧长扣除双褶，二分求解袖口展宽，再核对剪口、开衩和袖底缝。')
  ]
  return {...rounds.at(-1),base,rounds}
}

// Open R12 entities rather than INSERT references: clicking an edge in a
// general CAD program selects one editable POLYLINE. Layers are descriptive,
// not AAMA semantics. Only the linked sleeve and cuff have offset outlines.
export function linkedDxf(result) {
  const {parts}=result
  requireThat(parts?.length===10,'需提供完整的 Simon 轮次')
  const num=x=>{
    requireThat(Number.isFinite(x) && Math.abs(x)<1e6,'坐标异常')
    return +x.toFixed(6)
  }
  const layouts=[
    [1,0,2,3],
    [4,5,6,7],
    [8,9]
  ]
  const locations=parts.map(p=>{
    const all=[...p.pts,...p.marks.flat(),...(p.cut||[]),...(p.notches||[])]
    const box=bounds(all)
    return {box,w:Math.max(280,box.w+65),h:box.h+85}
  })
  const rows=layouts.map(ids=>({
    ids,w:ids.reduce((sum,i)=>sum+locations[i].w,0),h:Math.max(...ids.map(i=>locations[i].h))
  }))
  const w=Math.ceil(100+Math.max(...rows.map(r=>r.w)))
  const h=Math.ceil(175+rows.reduce((sum,r)=>sum+r.h,0))
  const aspect=1.4,view=num(Math.max(w/aspect,h)*1.07)
  const data=[],write=(...values)=>data.push(...values)
  write(999,'ZiYor - SIMON / REVIEW ONLY - NOT FOR CUTTING',
    0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$INSUNITS',70,4,
    9,'$MEASUREMENT',70,1,9,'$INSBASE',10,0,20,0,30,0,
    9,'$EXTMIN',10,0,20,0,30,0,9,'$EXTMAX',10,w,20,h,30,0,
    9,'$LIMMIN',10,0,20,0,9,'$LIMMAX',10,w,20,h,
    9,'$VIEWCTR',10,w/2,20,h/2,9,'$VIEWSIZE',40,view,9,'$UCSICON',70,1,
    0,'ENDSEC',0,'SECTION',2,'TABLES',0,'TABLE',2,'VPORT',70,1,
    0,'VPORT',2,'*ACTIVE',70,0,10,0,20,0,11,1,21,1,12,w/2,22,h/2,
    13,0,23,0,14,1,24,1,15,10,25,10,16,0,26,0,36,1,
    17,0,27,0,37,0,40,view,41,aspect,42,50,43,0,44,0,50,0,51,0,
    71,0,72,1000,73,1,74,1,75,0,76,0,77,0,78,0,0,'ENDTAB')
  const colors={0:7,NET:7,CUT_REVIEW:4,GRAIN:3,FOLD:3,PLEATS:151,SLIT:30,BUTTON:6,MATCH:2,DETAIL:8,LABEL:7}
  write(0,'TABLE',2,'LAYER',70,Object.keys(colors).length)
  for(const [layer,color] of Object.entries(colors))write(0,'LAYER',2,layer,70,0,62,color,6,'CONTINUOUS')
  write(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES')
  function label(value,x,y,size) {
    write(0,'TEXT',8,'LABEL',10,num(x),20,num(h-y),30,0,40,size,1,value)
  }
  label('ZiYor     /     SIMON     /     MM     /     REVIEW ONLY - NO CUT',70,45,22)
  label('NET 10     /     CUT_REVIEW 2     /     SA '+num(result.values.sa)+' MM     /     F FABRIC     /     I INTERFACING',70,79,14)
  let top=110
  for(const row of rows){
    let left=(w-row.w)/2
    for(const i of row.ids){
      const p=parts[i],spot=locations[i]
      const offX=left+(spot.w-spot.box.w)/2-spot.box.l
      const offY=top+(row.h-spot.box.h-55)/2-spot.box.b
      const point=([u,v],n=10)=>write(n,num(offX+u),n+10,num(h-offY-v),n+20,0)
      const line=(a,b,layer)=>{
        write(0,'LINE',8,layer)
        point(a)
        point(b,11)
      }
      function poly(points,layer){
        const q=points.filter((v,j)=>!j||!same(v,points[j-1]))
        if(q.length<2)return
        const closed=q.length>3 && same(q[0],q.at(-1))
        if(closed)q.pop()
        if(q.length===2){line(q[0],q[1],layer);return}
        write(0,'POLYLINE',8,layer,66,1,10,0,20,0,30,0,70,+closed)
        for(const v of q){write(0,'VERTEX',8,layer);point(v);write(70,0)}
        write(0,'SEQEND',8,layer)
      }
      requireThat(same(p.pts[0],p.pts.at(-1)),'净样轮廓未闭合')
      poly(p.pts,'NET')
      if(p.cut)poly(p.cut,'CUT_REVIEW')
      p.marks.forEach((mark,j)=>{
        const tag=p.mark_types[j]
        const layer=/grainline/i.test(tag)?'GRAIN':/fold/i.test(tag)?'FOLD':
          tag==='placketCut'?'SLIT':tag==='pleats'?'PLEATS':/button/i.test(tag)?'BUTTON':'DETAIL'
        poly(mark,layer)
      })
      // A review notch is a station POINT with a visible cross. No blade depth.
      for(const [x,y] of p.notches||[]){
        write(0,'POINT',8,'MATCH')
        point([x,y])
        line([x-3,y],[x+3,y],'MATCH')
        line([x,y-3],[x,y+3],'MATCH')
      }
      const tag=String(i+1).padStart(2,'0')+' '+p.key.split('.').at(-1).toUpperCase()
      const qty=' F'+p.qty+(p.interfacing?' I'+p.interfacing:'')+(p.on_fold?' ON FOLD':'')
      label(tag+qty,left+19,top+row.h-20,10)
      left+=spot.w
    }
    top+=row.h
  }
  write(0,'ENDSEC',0,'EOF')
  return data.join('\r\n')+'\r\n'
}
