// Files are read in memory. No uploads, no cloud parser and no sheet formulas executed.
const sizes = ['chest', 'length', 'sleeve', 'shoulder']
const refs = ['width', 'height', 'arc']
const labels = {chest:'胸围',length:'衣长',sleeve:'袖长',shoulder:'肩宽',width:'袖山底宽',height:'袖山高',arc:'袖山弧长'}
const names = [
  ['chest','成衣胸围|胸围全围|全胸围|胸围|chestcircumference|chestgirth|chest|bust'],
  ['half','胸围半围|胸围平量|胸围半|半胸围|胸宽|胸宽平量|胸宽半围|半胸宽|1/2胸围|胸围1/2|1/2chest|chest1/2|chestwidth|halfchest|pittoPit'],
  ['length','前衣长|前中长|衣长|衣长前|衣长前长|fronttotallength|fronttotallenght|frontlength|bodylength|garmentlength|length'],
  ['sleeve','长袖袖长|袖长|sleeve|sleevelength|sleevelenght'],
  ['shoulder','全肩宽|总肩宽|肩宽|肩宽全肩|肩宽全宽|肩宽全肩宽|shoulder|shoulderwidth|acrossshoulders'],
  ['single','单肩|单肩长|单肩宽|肩长|shoulderlength|shoulderlenght|singleshoulder'],
  ['width','袖山底宽|袖山宽|袖山底边宽|capwidth|sleevecapwidth|width'],
  ['height','袖山高|袖山高度|capheight|sleevecapheight|height'],
  ['arc','袖山弧|袖山弧长|袖山弧线长|caparc|caplength|sleevecaparc|sleevecaplength|arc']
]
const aliases = new Map(names.flatMap(([k,ns])=>ns.toLowerCase().split('|').map(n=>[n,k])))
const norm = s => String(s??'').normalize('NFKC').trim().toLowerCase()
const tidy = s => norm(s).replace(/[\s:()_\-【】\[\]]/gu,'')
const unitRE = /(?:厘米|毫米|公分|mm|cm|英寸|inch(?:es)?|in)$/u
function unit(x){
 const u = tidy(x).match(unitRE)?.[0]
 return !u ? '' : ['厘米','公分','cm'].includes(u)?'cm':['mm','毫米'].includes(u)?'mm':'unsupported'
}
function field(s){
 const text=norm(s).replace(/^[a-z]\d?[.、: ]+\s*(?=[a-z\u3400-\u9fff])/,'')
 const key=aliases.get(tidy(text).replace(unitRE,''))
 return key ? {key,unit:unit(s)} : null
}
function check(ok,msg){ if(!ok)throw new Error(msg) }
function value(s){
 if(typeof s!=='string'&&typeof s!=='number')return null
 const text=norm(s)
 const v=text.replace(unitRE,'').trim()
 if(!/^\d{1,5}([.,]\d{1,6})?$/.test(v))return null
 return {n:Number(v.replace(',','.')),unit:unit(text)}
}
function csv(fields, vals){
 const values=fields.map(k=>{const n=vals[k]; return n==null||n===''?'':Number.isFinite(+n)?String(+n):''})
 return '\ufeff'+fields.map(k=>labels[k]+' ('+(refs.includes(k)?'mm':'cm')+')').join(',')+'\r\n'+values.join(',')+'\r\n'
}
export function template(values={}){return csv(sizes,values)}
export function referenceTemplate(target=[]){return csv(refs,Object.fromEntries(refs.map((k,i)=>[k,target?.[i]])))}
function textRows(data,ext){
 let text=new TextDecoder('utf-8').decode(data)
 if(data[0]===255&&data[1]===254)text=new TextDecoder('utf-16le').decode(data)
 else if(text.includes('\ufffd'))text=new TextDecoder('gb18030').decode(data)
 text=text.replace(/\r\n?/g,'\n').trim()
 check(text,'文件内容为空。')
 if(ext==='json'){
   let obj
   try{obj=JSON.parse(text)}catch{throw new Error('JSON 格式不正确，请检查引号与括号。')}
   if(Array.isArray(obj)){check(obj.length===1,'JSON 仅接受一套尺寸或一份袖山参照。');obj=obj[0]}
   check(obj&&typeof obj==='object','请提供包含尺寸字段的 JSON 对象。')
   check(!Array.isArray(obj)&&!(obj.values&&obj.target),'请把尺寸与袖山参照分成两个文件。')
   if(obj.unit)check(/^(mm|cm|毫米|厘米|公分)$/.test(norm(obj.unit)),'JSON 单位须为 cm 或 mm。')
   if(Array.isArray(obj.target)){
    check(obj.target.length===3,'袖山参照需要底宽、高度、弧长三项。')
    check(!obj.values&&!sizes.some(k=>Object.hasOwn(obj,k)),'请把尺寸与袖山参照分成两个文件。')
    return refs.map((k,i)=>[k,obj.target[i],obj.unit||'mm'])
   }
   const record=obj.values||obj.target||obj
   check(record&&typeof record==='object'&&!Array.isArray(record),'请提供以字段名和数值组成的对象。')
   return Object.entries(record).filter(([k])=>!!field(k)).map(([k,v])=>{
     check(v==null||typeof v==='string'||typeof v==='number','每个尺寸字段只能提供一个数值。')
     return [k,v,obj.unit||'']
   })
 }
 if(ext==='txt'&&!text.includes('\t')&&!text.includes(',')&&!text.includes(';'))return text.split('\n').map(s=>[s])
 const first=text.split('\n')[0]
 const sep=ext==='tsv'||first.includes('\t')?'\t':first.includes(';')?';':first.includes('，')?'，':','
 const rows=[];let quoted=false,cell='',row=[]
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(c==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++;continue}
  if(c==='"'&&(quoted||!cell)){quoted=!quoted;continue}
  if(quoted||!(c===sep||c==='\n')){cell+=c;continue}
  row.push(cell);cell=''
  if(row.length>512||rows.length>20000)throw new Error('请只保留一款一个尺码的尺寸表。')
  if(c==='\n'){rows.push(row);row=[]}
 }
 check(!quoted,'CSV 引号未闭合，请检查文件格式。')
 row.push(cell);rows.push(row);return rows
}
function parse(rows,notes=[]){
 const read={},conflict=new Set()
 function use(f,v,extra=''){
  if(!f||!v)return
  let k=f.key
  if(k==='single'){notes.push('检测到单肩长，未换算为全肩宽。');return}
  const isTarget=refs.includes(k)
  const units=[f.unit,v.unit,unit(extra)].filter(Boolean)
  check(!units.includes('unsupported'),'请把英寸换算为厘米或毫米再导入。')
  check(new Set(units).size<2,'尺寸单位不一致，请检查表头与数值。')
  const u=units[0]||(isTarget?'mm':'cm')
  let n=v.n*(isTarget?(u==='cm'?10:1):(u==='mm'?0.1:1))
  if(k==='half'){k='chest';n*=2;notes.push('胸宽按平铺半围处理，已乘 2 得到胸围。')}
  check(n>0&&Number.isFinite(n)&&n<=(isTarget?5000:500),labels[k]+'超出合理范围，请检查单位。')
  n=Number(n.toFixed(4))
  if(read[k]!=null&&read[k]!==n)conflict.add(k)
  read[k]=n
 }
 function inline(s){
  const words=norm(s).replace(/([\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])/g,'$1')
  const hits=words.matchAll(/(?:^|[\s,;、|，])((?:[a-z]\d?[.、: ]+)?[a-z\u4e00-\u9fa5/][a-z\u4e00-\u9fa5/ _-]{0,40}?(?:\s*[(\[]?(?:cm|mm|厘米|毫米|英寸|inches?)[)\]]?)?)\s*[:=]?\s*(\d{1,5}(?:[.,]\d+)?\s*(?:cm|mm|厘米|毫米|英寸|inches?)?)(?=$|[\s,，;、|])/gi)
  for(const hit of hits){let f=field(hit[1]);if(f)use(f,value(hit[2]))}
 }
 const data=rows.filter(r=>r.some(c=>String(c??'').trim()))
 for(let i=0;i<data.length;i++){
   const row=data[i],cols=row.map(field)
   if((cols.filter(Boolean).length>=2||(cols[0]&&row.length===1))&&!row.some(value)){
    const indexes=cols.flatMap((f,i)=>f?[i]:[])
    let next=i+1,consumed=0
    while(next<data.length&&indexes.some(j=>value(data[next][j]))&&!data[next].some(field)){
     for(const j of indexes)use(cols[j],value(data[next][j]))
     consumed++;next++
    }
    if(consumed){i=next-1;continue}
   }
   for(let j=0;j<row.length;j++){
    if(!cols[j]){inline(row[j]);continue}
    let a=j+1
    if(!String(row[a]??'').trim())continue
    if(unit(row[a])&&!value(row[a]))use(cols[j],value(row[a+1]),row[a])
    else use(cols[j],value(row[a]),/^(mm|cm|厘米|毫米|英寸|inches?)$/.test(norm(row[a+1]))?row[a+1]:'')
    if(value(row[a])&&value(row[a+1]))throw new Error('检测到多列尺寸，请只保留一个尺码。')
   }
 }
 check(!conflict.size,'同名字段有多个不同数值，请只保留一个尺码。')
 const values=Object.fromEntries(sizes.filter(k=>read[k]!=null).map(k=>[k,read[k]]))
 const isRef=refs.some(k=>read[k]!=null)
 if(isRef){
  check(!Object.keys(values).length,'请将成衣尺寸与袖山参照分为两份文件。')
  const target=refs.map(k=>read[k])
  check(target.every(Number.isFinite),'请同时提供袖山底宽、袖山高和袖山弧长。')
  check(target[2]+.01>=Math.hypot(target[0],2*target[1]),'袖山弧长不足，请检查三项数值与单位。')
  return {kind:'reference',values:{},target,notes:[...new Set(notes)]}
 }
 check(Object.keys(values).length,'未读到胸围、衣长、袖长或肩宽。请使用一款单码的尺寸模板。')
 const missing=sizes.filter(k=>!(k in values))
 if(missing.length)notes.push('未读到'+missing.map(k=>labels[k]).join('、')+'，请人工核对。')
 return {kind:'sizes',values,target:null,notes:[...new Set(notes)]}
}
// Read only the first worksheet and shared strings. Native raw DEFLATE, no macros or external links.
async function workbook(data){
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength),u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 const invalid='无法读取工作簿，请另存为普通 .xlsx 或使用 CSV。'
 let end=data.length-22
 while(end>=0&&end>data.length-66000&&u32(end)!==0x06054b50)end--
 check(end>=0&&u32(end)===0x06054b50&&u16(end+10)<3000,invalid)
 const entries=new Map(),dec=new TextDecoder()
 for(let j=0,i=u32(end+16);j<u16(end+10);j++){
  check(u32(i)===0x02014b50,invalid)
  const name=dec.decode(data.subarray(i+46,i+46+u16(i+28)))
  entries.set(name,{offset:u32(i+42),size:u32(i+20),out:u32(i+24),mode:u16(i+10)})
  i+=46+u16(i+28)+u16(i+30)+u16(i+32)
 }
 async function xml(name){
  const e=entries.get(name)
  check(e&&e.out<5_000_000,'请将第一张工作表另存为精简的单码尺寸表。')
  const i=e.offset
  check(u32(i)===0x04034b50&&!(u16(i+6)&1),invalid)
  const start=i+30+u16(i+26)+u16(i+28)
  let blob=new Blob([data.subarray(start,start+e.size)])
  if(e.mode===8){
   let stream
   try{stream=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()}catch{throw new Error('浏览器不支持 XLSX 解压，请另存为 CSV。')}
   const chunks=[];let len=0
   while(true){const {value,done}=await stream.read();if(done)break;len+=value.byteLength;if(len>e.out){stream.cancel();throw new Error(invalid)}chunks.push(value)}
   blob=new Blob(chunks)
  }
  check(blob.size===e.out,invalid)
  const src=await blob.text();check(!/<!DOCTYPE|<!ENTITY/i.test(src),invalid)
  const doc=new DOMParser().parseFromString(src,'application/xml')
  check(!doc.querySelector('parsererror'),invalid)
  return doc
 }
 const strings=entries.has('xl/sharedStrings.xml')?[...(await xml('xl/sharedStrings.xml')).querySelectorAll('si')].map(s=>s.textContent):[]
 const sheets=[...entries.keys()].filter(x=>/^xl\/worksheets\/sheet\d+\.xml$/.test(x))
 check(sheets.length>0,invalid)
 let sheet=sheets[0]
 if(sheets.length>1&&entries.has('xl/workbook.xml')&&entries.has('xl/_rels/workbook.xml.rels')){
  const book=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels')
  const rid=book.querySelector('sheet')?.getAttribute('r:id')
  const rel=[...rels.querySelectorAll('Relationship')].find(el=>el.getAttribute('Id')===rid)
  const path=(rel?.getAttribute('Target')||'').replace(/^\/?(?:xl\/)?/,'xl/')
  check(sheets.includes(path),invalid);sheet=path
 }
 const doc=await xml(sheet),rows=[]
 for(const r of doc.querySelectorAll('sheetData row')){
  const row=[]
  for(const c of r.querySelectorAll('c')){
   const col=c.getAttribute('r')?.match(/^[A-Z]+/)?.[0]
   const j=col?[...col].reduce((i,s)=>26*i+s.charCodeAt(0)-64,0)-1:row.length
   if(j>255)continue
   const type=c.getAttribute('t'),raw=c.querySelector('v')?.textContent||''
   if(c.querySelector('f'))continue
   row[j]=type==='s'?strings[Number(raw)]||'':type==='inlineStr'?c.querySelector('is')?.textContent||'':raw
  }
  rows.push(row)
  check(rows.length<=5000,'请精简工作表后再试。')
 }
 return parse(rows,['仅读取第一个工作表中的固定值，公式单元格已略过。'])
}
async function pdf(data){
 const js=await import('./vendor/pdf.min.mjs').catch(()=>{throw new Error('无法加载本地 PDF 解析器，请刷新页面或改用 CSV。')})
 js.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href
 const task=js.getDocument({data,isEvalSupported:false,disableFontFace:true,enableXfa:false,useWasm:false,useWorkerFetch:false})
 const rows=[]
 try{
  const doc=await task.promise
  check(doc.numPages<=20,'PDF 超过 20 页，请只保留尺寸页。')
  for(let n=1;n<=doc.numPages;n++){
   const page=await doc.getPage(n),content=await page.getTextContent()
   const chunks=content.items.filter(a=>a.str?.trim()&&Math.abs(a.transform[1])<.01)
     .map(a=>({x:a.transform[4],y:a.transform[5],right:a.transform[4]+a.width,str:a.str.trim()}))
     .sort((a,b)=>b.y-a.y||a.x-b.x)
   check(chunks.length<50000,'PDF 文字过多，请只保留尺寸页。')
   const lines=[]
   for(const c of chunks){
    if(!lines.length||Math.abs(lines.at(-1)[0].y-c.y)>2)lines.push([c]);else lines.at(-1).push(c)
   }
   for(const line of lines){
    line.sort((a,b)=>a.x-b.x)
    const row=[];let last=null
    for(const c of line){
     if(last&&c.x-last.right<3)row[row.length-1]+=(c.x-last.right>1?' ':'')+c.str
     else row.push(c.str)
     last=c
    }
    rows.push(row)
   }
   page.cleanup()
  }
 }catch(e){
  if(e.name==='PasswordException')throw new Error('无法读取加密 PDF，请使用未加密的尺寸表。')
  if(e.name!=='Error')throw new Error('无法提取 PDF 文字，请使用文字版 PDF 或 CSV。')
  throw e
 }finally{await task.destroy()}
 check(rows.length,'此 PDF 没有可读取的横排文字，请填写尺寸或改用 CSV。')
 return parse(rows,['仅提取 PDF 横排文字，未识别图片内标注。请核对单位和量法。'])
}

function capInput(text){
 const lines=text.replace(/\r\n?/g,'\n').replace(/^\ufeff/,'').split('\n')
 const polylines=[],tags=['ZIYOR_CAP','SLEEVE_CAP']
 let entities=false,record=null,legacy=null,units
 function end(){
  if(!record)return
  const {type,v,points}=record
  if(type==='SECTION')entities=v[2]==='ENTITIES'
  if(type==='ENDSEC')entities=false
  if(entities){
   if(type==='POLYLINE')legacy=tags.includes(v[8])?{type,v,points:[]}:null
   if(type==='VERTEX'&&legacy){legacy.points.push([+v[10],+v[20]]); if(+v[42])legacy.bulge=true}
   if(type==='SEQEND'&&legacy){polylines.push(legacy);legacy=null}
   if(type==='LWPOLYLINE'&&tags.includes(v[8]))polylines.push(record)
  }
 }
 for(let i=0;i+1<lines.length;i+=2){
  let code=Number(lines[i].trim()),val=lines[i+1].trim()
  if(code===9&&val==='$INSUNITS'&&Number(lines[i+2]?.trim())===70)units=Number(lines[i+3])
  if(code===0){end();record={type:val,v:Object.create(null),points:[]};continue}
  if(!record)continue
  record.v[code]=val
  if(record.type!=='LWPOLYLINE')continue
  if(code===10)record.points.push([Number(val),NaN])
  if(code===20&&record.points.length)record.points.at(-1)[1]=Number(val)
  if(code===42&&+val)record.bulge=true
 }
 end()
 check(polylines.length===1,'请导入本页导出的 DXF，或只在 ZIYOR_CAP 或 SLEEVE_CAP 图层保留一条开放袖山折线。')
 check(units===4,'DXF 须在 $INSUNITS 中明确标记毫米。')
 const {v,points:p,bulge}=polylines[0]
 check(!(Number(v[70])&1)&&!bulge&&p.length>=3&&p.length<=20000&&p.flat().every(Number.isFinite),'袖山须为不含圆弧段的二维开放折线。')
 if(p[0][0]>p.at(-1)[0])p.reverse()
 const left=p[0][0],right=p.at(-1)[0],base=p[0][1]
 check(Math.abs(base-p.at(-1)[1])<.1&&right>left,'请保持袖山两端水平，并让袖山向上。')
 const cap=p.map(([x,y])=>[x-(left+right)/2,base-y])
 const height=-Math.min(...cap.map(x=>x[1])),arc=cap.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-cap[i][0],q[1]-cap[i][1]),0)
 check(height>0&&arc<5000&&Math.max(...cap.map(x=>x[1]))<.1,'请核对袖山方向与长度。')
 return {kind:'reference',values:{},target:[right-left,height,arc],cap,notes:['仅读取 DXF 标注层中的袖山参考线，未解析其他纸样。']}
}
export async function readInput(file){
 const ext=String(file?.name||'').split('.').at(-1).toLowerCase()
 check(['xlsx','csv','tsv','txt','json','pdf','dxf'].includes(ext),'请用单码 CSV、TSV、TXT、JSON、XLSX、文字 PDF 或参考 DXF。')
 check(file?.size>0,'文件为空。')
 check(file.size<=(['xlsx','pdf','dxf'].includes(ext)?15:2)*1024*1024,'PDF、XLSX 或 DXF 最大 15 MB，其他文件最大 2 MB。')
 const data=new Uint8Array(await file.arrayBuffer())
 if(ext==='xlsx'){
  try{return await workbook(data)}catch(e){if(e.name==='Error')throw e;throw new Error('无法读取 XLSX，请导出单码 CSV 后重试。')}
 }
 if(ext==='pdf')return pdf(data)
 if(ext==='dxf')return capInput(new TextDecoder().decode(data))
 return parse(textRows(data,ext))
}

// R2000 LWPOLYLINE. Positive Y in CAD corresponds to negative Y in the viewer.
// The open reference curve lives on a separate layer outside the pieces.
export function dxf(parts,cap){
 check(Array.isArray(parts)&&parts.length&&Array.isArray(cap)&&cap.length>2,'缺少裁片或袖山轮廓。')
 const layers=[['0',7],['NET',5],['INTERNAL',4],['GRAIN',3],['NOTE',8],['ZIYOR_CAP',1]]
 const body=[];let serial=0x100
 const handle=()=>String((serial++).toString(16)).toUpperCase()
 const num=n=>{check(Number.isFinite(n),'裁片坐标无效。');return Number(n.toFixed(5))}
 const a=(...args)=>body.push(...args)
 const text=(x,y,s,h=10)=>a(0,'TEXT',5,handle(),100,'AcDbEntity',8,'NOTE',100,'AcDbText',10,num(x),20,num(y),30,0,40,h,1,s,100,'AcDbText')
 function polyline(pts,x,y,layer,closed=false){
  if(!pts?.length||pts.length<2)return
  if(closed&&pts.length>2&&Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<.001)pts=pts.slice(0,-1)
  a(0,'LWPOLYLINE',5,handle(),100,'AcDbEntity',8,layer,100,'AcDbPolyline',90,pts.length,70,closed?1:0)
  for(const [px,py]of pts)a(10,num(x+px),20,num(y-py))
 }
 a(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$HANDSEED',5,'10000',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,0,'ENDSEC')
 a(0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',5,'10',330,'0',100,'AcDbSymbolTable',70,layers.length)
 for(const [name,color]of layers)a(0,'LAYER',5,handle(),330,'10',100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,name,70,0,62,color,6,'CONTINUOUS')
 a(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES')
 text(0,32,'ZiYor | NET PATTERN / mm | NO SEAM ALLOWANCE | REVIEW ONLY - DO NOT CUT',14)
 let x=0,y=0,row=0
 parts.forEach((p,i)=>{
  const pts=p.pts.concat((p.marks||[]).flat()),xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1])
  const minX=Math.min(...xs),minY=Math.min(...ys),w=Math.max(...xs)-minX,h=Math.max(...ys)-minY
  const space=Math.max(260,w+70)
  if(x&&x+space>2100){x=0;y-=row;row=0}
  const dx=x-minX,dy=y+minY
  polyline(p.pts,dx,dy,'NET',true)
  ;(p.marks||[]).forEach((m,j)=>polyline(m,dx,dy,p.mark_types?.[j]?.includes('grain')?'GRAIN':'INTERNAL'))
  const key=String(p.key??'PART').replace(/[^a-z0-9._ -]/gi,'').slice(-28)
  text(x,y-h-20,String(i+1).padStart(2,'0')+' '+key+' x'+(Number(p.qty)||1)+(p.on_fold?' ON FOLD':''))
  x+=space;row=Math.max(row,h+80)
 })
 const capY=y-row+Math.min(...cap.map(q=>q[1]))
 polyline(cap,-Math.min(...cap.map(q=>q[0])),capY,'ZIYOR_CAP')
 text(0,capY-25,'SLEEVE CAP REFERENCE - DO NOT CUT')
 a(0,'ENDSEC',0,'EOF')
 return body.join('\r\n')+'\r\n'
}
