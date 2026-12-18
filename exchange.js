// R12 ASCII apparel exchange profile. Net-only prototypes have a single outline.
// Do not invent offset lines, grading, machine notch depth or grain directions.
const ok=(yes,note)=>{if(!yes)throw Error(note)}
const fixed=x=>{ok(Number.isFinite(x)&&Math.abs(x)<1e7,'坐标异常');return +x.toFixed(6)}
const closeTo=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.00001
const clean=(s,n=17)=>String(s).toUpperCase().replace(/[^A-Z0-9_-]/g,'').slice(0,n)
const codeMap={frontRight:'FRONT_R',frontLeft:'FRONT_L',sleevePlacketOverlap:'PLACKET_A',sleevePlacketUnderlap:'PLACKET_B',collarStand:'COLLAR_STAND'}
export function bounds(points){
 let l=Infinity,r=-Infinity,t=-Infinity,b=Infinity
 for(const [x,y] of points){l=Math.min(l,x);r=Math.max(r,x);t=Math.max(t,y);b=Math.min(b,y)}
 return {l,r,t,b,w:r-l,h:t-b}
}
function tidy(line){
 const p=[]
 for(const xy of line){const q=xy.map(fixed);if(!p.length||!closeTo(p.at(-1),q))p.push(q)}
 if(p.length>1&&closeTo(p[0],p.at(-1)))p.pop()
 return p
}
function title(p,i){
 const base=p.key.split('.').at(-1)
 return 'P'+String(i+1).padStart(2,'0')+'_'+clean(codeMap[base]||base)
}
export function apparel(parts,style='PATTERN',size='BASE'){
 const out=[],a=(...args)=>out.push(...args),names=[],xy=([x,y],n=10)=>a(n,fixed(x),n+10,fixed(-y),n+20,0)
 const label=(str,x,y)=>{a(0,'TEXT',8,1);xy([x,y]);a(40,4,1,str)}
 const point=(p,layer)=>{a(0,'POINT',8,layer);xy(p)}
 const line=(p,q,layer)=>{a(0,'LINE',8,layer);xy(p);xy(q,11)}
 const poly=(ps,layer,closed)=>{
   a(0,'POLYLINE',8,layer,66,1,10,0,20,0,30,0,70,+closed)
   for(const p of ps){a(0,'VERTEX',8,layer);xy(p);a(70,0)}
   a(0,'SEQEND',8,layer)
 }
 ok(parts.length>0,'缺少可输出的裁片')
 const sz=clean(size,8)||'BASE'
 // Keep all local coordinates intact. Collect model-space limits while
 // writing the blocks, including auxiliary lines and room for text.
 let minX=0,maxX=0,minY=-55,maxY=0
 function include(x,y,pad=0){
   minX=Math.min(minX,x);maxX=Math.max(maxX,x+pad)
   minY=Math.min(minY,y);maxY=Math.max(maxY,y)
 }
 const ls=[0,1,2,3,6,7,8]
 a(0,'TABLE',2,'LAYER',70,ls.length)
 for(const n of ls)a(0,'LAYER',2,n,70,0,62,({1:7,2:6,3:8,6:2,7:3,8:4})[n]||7,6,'CONTINUOUS')
 a(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'BLOCKS')
 let x=0,y=0,row=0
 parts.forEach((p,i)=>{
   const ps=tidy(p.pts),box=bounds(ps),name=title(p,i),key=name+'_'+sz
   ok(ps.length>=3&&box.w>0&&box.h>0,'存在无效轮廓')
   const space=Math.max(185,box.w+65)
   if(x&&x+space>2100){x=0;y+=row;row=0}
   names.push([key,[x-box.l,y-box.b]])
   const [ox,oy]=names.at(-1)[1]
   const region=bounds([...ps,...(p.marks||[]).flat()])
   include(ox+region.l,oy+region.b);include(ox+region.r,oy+region.t)
   a(0,'BLOCK',8,1,2,key,70,0,10,0,20,0,30,0,3,key)
   poly(ps,1,true)
   ps.forEach((q,k)=>{
    const j=ps[(k+ps.length-1)%ps.length],r=ps[(k+1)%ps.length]
    const u=Math.atan2(q[1]-j[1],q[0]-j[0]),v=Math.atan2(r[1]-q[1],r[0]-q[0])
    point(q,Math.cos(u-v)<.966?2:3)
   })
   for(const [k,m] of (p.marks||[]).entries()){
     if(m.length<2)continue
     const tag=p.mark_types?.[k]||''
     if(/grainline/i.test(tag)&&m.length===2)line(m[0],m[1],7)
     else if(/cutonfold/i.test(tag)&&p.on_fold)line(m[0],m.at(-1),6)
     else{
       const q=tidy(m)
       if(q.length>=2)poly(q,8,q.length>=3&&closeTo(m[0],m.at(-1)))
     }
   }
   const notes=['Piece Name: '+name,'Size: '+sz,'Annotation: NET ONLY'+(p.on_fold?' ON FOLD':'')+(!p.qty?' VERIFY QTY':''),'Category: '+i]
   if(Number.isInteger(p.qty)&&p.qty>0)notes.push('Quantity: '+p.qty)
   notes.forEach((s,k)=>{
    const tx=box.l+3,ty=box.b+box.h/2-10+5*k
    include(ox+tx,oy+ty-6,s.length*4.5);include(ox+tx,oy+ty+2)
    label(s,tx,ty)
   })
   a(0,'ENDBLK',8,1)
   x+=space;row=Math.max(row,box.h+95)
 })
 a(0,'ENDSEC',0,'SECTION',2,'ENTITIES')
 // World Y is up. Lift the complete layout in one operation, without
 // mirroring any block or changing the placement of individual parts.
 const dx=60-minX,dy=100+maxY
 names.forEach(([key,[u,v]])=>{a(0,'INSERT',8,1,2,key);xy([u+dx,v-dy])})
 ;['STYLE NAME: '+(clean(style,28)||'PATTERN'),'SAMPLE SIZE: '+sz,'UNITS: METRIC','AUTHOR: ZiYor','NET ONLY - NO SEAM ALLOWANCE - REVIEW ONLY'].forEach((s,j)=>label(s,dx,-dy-45+7*j))
 a(0,'ENDSEC',0,'EOF')
 // R12 model-space limits and the active top view. Keep the UCS icon
 // in the lower-left viewport corner instead of covering the first piece.
 const w=Math.ceil(dx+Math.max(210,maxX)),h=Math.ceil(dy-minY)
 const aspect=1.34,view=fixed(Math.max(h+72,(w+72)/aspect)*1.055)
 const cx=w/2,cy=h/2
 const head=[999,'ANSI/AAMA',0,'SECTION',2,'HEADER',
  9,'$ACADVER',1,'AC1009',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,
  9,'$INSBASE',10,0,20,0,30,0,
  9,'$EXTMIN',10,0,20,0,30,0,9,'$EXTMAX',10,w,20,h,30,0,
  9,'$LIMMIN',10,0,20,0,9,'$LIMMAX',10,w,20,h,
  9,'$VIEWCTR',10,cx,20,cy,9,'$VIEWSIZE',40,view,9,'$UCSICON',70,1,
  0,'ENDSEC',0,'SECTION',2,'TABLES',
  0,'TABLE',2,'VPORT',70,1,0,'VPORT',2,'*ACTIVE',70,0,
  10,0,20,0,11,1,21,1,12,cx,22,cy,13,0,23,0,
  14,0.5,24,0.5,15,10,25,10,16,0,26,0,36,1,
  17,0,27,0,37,0,40,view,41,aspect,42,50,43,0,44,0,50,0,51,0,
  71,0,72,1000,73,1,74,1,75,0,76,0,77,0,78,0,0,'ENDTAB']
 return head.concat(out).join('\r\n')+'\r\n'
}

// Keep the original file as bytes. Change only specific coordinate values in
// the chosen block, including control marks, both outlines and internal lines.
const numeric=s=>{ok(s!==undefined&&s.trim()!==''&&Number.isFinite(+s)&&Math.abs(+s)<1e7,'缺失或异常的坐标');return +s}
const latin=buf=>{
 let s=''
 for(let i=0;i<buf.length;i+=32768)s+=String.fromCharCode(...buf.subarray(i,i+32768))
 return s
}
const octets=s=>Uint8Array.from(s,c=>c.charCodeAt(0))
const decoder=new TextDecoder('gb18030')
const utf=new TextDecoder('utf-8',{fatal:true})
function display(s){
 if(!s)return ''
 const bytes=octets(s)
 try{return utf.decode(bytes)}catch{return decoder.decode(bytes)}
}
function parsePiece(block){
 const closed=layer=>block.lines.filter(q=>q.layer===layer&&q.closed)
 const outer=closed('1'),sew=closed('14')
 ok(outer.length===1&&sew.length<=1,'每片需要一条闭合的 1 层轮廓，14 层净线至多一条')
 block.net=(sew[0]||outer[0]).pts
 block.outer=sew.length?outer[0].pts:null
 block.box=bounds(block.net)
 ok(block.net.length>=3&&block.box.w>.1&&block.box.h>.1,'存在无效的裁片轮廓')
 block.name=block.tags['piece name']||display(block.key)
 return block
}
export function readApparel(bytes){
 const raw=typeof bytes==='string'?bytes:latin(bytes)
 ok(raw.length>0&&raw.length<=15*1024*1024&&!raw.includes('\x00'),'请选择 15 MB 以内的文本型分片 DXF')
 const parts=[],refs=[]
 let b,seq,section='',code,record,offset=0,ended=false,units,metric=false,style='',num=0
 function consume(end){
  if(!record)return
  const {type:r,v,pos,start}=record,L=v[8]
  const pt=(k=10)=>{const p=[numeric(v[k]),numeric(v[k+10])];b.coordinates.push({p,span:[pos[k],pos[k+10]],type:r,layer:L,attrs:[30,39,50].map(i=>+(v[i]||0))});return p}
  if(r==='SECTION'){section=v[2];return}
  if(r==='ENDSEC'){section='';return}
  if(r==='EOF'){ended=true;return}
  if(section==='ENTITIES'){
   if(r==='INSERT'){
    ok(v[2]&&[41,42,43].every(k=>v[k]==null||+v[k]===1)&&(!v[50]||+v[50]===0)&&[70,71].every(k=>v[k]==null||+v[k]===1),'暂不支持缩放、旋转或阵列图块')
    refs.push(v[2])
   }else if(r==='TEXT'){
    if(/^units\s*:\s*metric$/i.test(v[1]))metric=true
    if(/^units\s*:\s*english/i.test(v[1]))throw Error('仅支持毫米分片，不自动换算英寸')
    if(/^style name\s*:/i.test(v[1]))style=display(v[1].split(':').slice(1).join(':').trim())
   }
   return
  }
  if(section!=='BLOCKS')return
  if(r==='BLOCK'){
   ok(!b&&v[2]&&!(+v[70]&12),'外部引用或嵌套块不支持编辑')
   b={key:v[2],start,lines:[],coordinates:[],tags:{},index:parts.length}
   return
  }
  if(!b)return
  if(r==='ENDBLK'){
    ok(!seq,'缺少折线结束标记')
    if(!/^\*|^\$(Model|Paper)_Space/i.test(b.key)){
     b.end=end;parts.push(parsePiece(b))
    }
    b=null;return
  }
  if(r==='POLYLINE'){
    ok(!seq&&!(+v[70]&~129),'只支持普通二维折线')
    seq={layer:L,closed:!!(+v[70]&1),pts:[]}
  }else if(r==='VERTEX'){
    ok(seq&&(!v[42]||+v[42]===0)&&(!v[30]||+v[30]===0),'存在圆弧、三维或无效顶点，未改动文件')
    seq.pts.push(pt())
  }else if(r==='SEQEND'){
    ok(seq&&seq.pts.length>=2,'折线数据不完整')
    b.lines.push(seq);seq=null
  }else if(r==='POINT')pt()
  else if(r==='LINE')b.lines.push({layer:L,closed:false,pts:[pt(),pt(11)]})
  else if(r==='TEXT'){
   pt()
   if(v[11]!==undefined&&(+v[72]||+v[73]))pt(11)
   const m=/^(piece name|category|annotation|quantity|size)\s*:\s*(.*)$/i.exec(v[1])
   if(m)b.tags[m[1].toLowerCase()]=display(m[2])
  }else throw Error('此图块含未支持的图元 '+r.slice(0,24)+'，请在原 CAD 内编辑')
 }
 function take(){
  let i=raw.indexOf('\n',offset);if(i<0)i=raw.length
  let str=raw.slice(offset,i);offset=i+1
  return str.endsWith('\r')?str.slice(0,-1):str
 }
 while(offset<raw.length){
  const start=offset,id=take().trim()
  if(!id)continue
  ok(/^\d+$/.test(id)&&offset<raw.length&&!ended&&++num<1400000,'DXF 组码或文件结束位置异常')
  const key=+id,at=offset,val=take(),s=val.trim()
  if(key===9)code=s
  if(code==='$INSUNITS'&&key===70){units=+s;code=''}
  if(key===0){
   consume(start)
   record={type:s,v:Object.create(null),pos:Object.create(null),start}
  }else if(record){
   if(b&&[10,11,20,21].includes(key)&&record.v[key]!==undefined)throw Error('存在多重坐标字段，请使用 R12 分片文件')
   record.v[key]=s;record.pos[key]=[at,at+val.length]
  }
 }
 consume(raw.length)
 ok(ended&&!b&&!seq&&parts.length,'未找到完整的 R12 服装分片。请用分片 DXF，普通净样可在通用 CAD 内编辑。')
 ok(units===4||(units==null&&metric),'缺少毫米或 METRIC 单位标记，请先在原软件确认单位')
 ok(refs.length===parts.length,'图块与引用数不一致，请先核实有无缺片或多重引用')
 const keys=parts.map(p=>p.key.toUpperCase())
 // Keys are byte strings. Never case-fold a multibyte character for lookup.
 const unique=new Set(parts.map(p=>p.key))
 const allRefs=[...refs].sort()
 ok([...parts.map(p=>p.key)].sort().every((key,i)=>key===allRefs[i]),'图块引用不对应')
 const repeated=unique.size!==parts.length||new Set(keys).size!==parts.length
 return {parts,raw,style,repeated,assumed:units==null}
}
function stretch(n,start,extent,delta){
 return n+delta*Math.max(0,Math.min(1,((n-start)/extent-.4)*5))
}
export function editApparel(doc,index,dx,dy){
 const part=doc.parts[index]
 ok(part&&!doc.repeated,'存在重名图块或缺片，已阻止另存。请先在源 CAD 中核对片号')
 const {l,w,h,t}=part.box
 for(const [v,len]of [[dx,w],[dy,h]]){
  ok(Number.isFinite(v)&&Math.abs(v)<=Math.min(100,len*.15)+1e-7,'单次改动最多为原尺寸的 15%，且不超过 100 mm')
 }
 const patches=[]
 for(const {p:[x,y],span} of part.coordinates){
   const targets=[stretch(x,l,w,dx),-stretch(-y,-t,h,dy)]
   targets.forEach((v,k)=>{
    if(Math.abs(v-(k===0?x:y))>1e-7)patches.push([...span[k],String(fixed(v))])
   })
 }
 const pieces=[];let cursor=0
 for(const [a,b,s] of patches.sort((u,v)=>u[0]-v[0])){
  ok(a>=cursor&&a>=part.start&&b<=part.end,'越界修改已阻止')
  pieces.push(doc.raw.slice(cursor,a),s);cursor=b
 }
 pieces.push(doc.raw.slice(cursor))
 const result=readApparel(pieces.join('')),p=result.parts[index]
 ok(Math.abs(p.box.w-w-dx)<.00001&&Math.abs(p.box.h-h-dy)<.00001,'保存后回读与目标尺寸不一致')
 ok(result.parts.length===doc.parts.length&&p.coordinates.length===part.coordinates.length&&p.lines.length===part.lines.length,'改动导致文件结构变化')
 for(const [i,q] of result.parts.entries())if(i!==index){
  const prev=doc.parts[i]
  ok(result.raw.slice(q.start,q.end)===doc.raw.slice(prev.start,prev.end),'发现其他版片变化')
 }
 return {doc:result,changed:patches.length}
}
export function rawFile(doc){return new Blob([octets(doc.raw)],{type:'application/dxf'})}
