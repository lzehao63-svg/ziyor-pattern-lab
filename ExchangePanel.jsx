import {useMemo, useRef, useState} from 'react'
import {Undo2, Download, FolderOpen, Check, MoveHorizontal, ChevronDown, FileCheck2} from 'lucide-react'
import {apparel,readApparel,editApparel,rawFile,bounds} from './exchange.js'
import {round,saveFile} from './model.js'

function compareFile(goal,reopened){
 if(goal.repeated||reopened.repeated)throw Error('有重名图块，不能仅按名称匹配。请逐片核对。')
 if(goal.parts.length!==reopened.parts.length)throw Error('回读版片数变化，请核对漏片或拆片。')
 const changed=[]
 for(const p of goal.parts){
  const found=reopened.parts.filter(v=>v.name===p.name)
  if(found.length!==1)throw Error('无法唯一匹配 '+p.name+'，请核对片名或编码。')
  const q=found[0]
  const match=p.lines.length===q.lines.length&&p.coordinates.length===q.coordinates.length&&
   p.lines.every((l,i)=>l.layer===q.lines[i].layer&&l.closed===q.lines[i].closed&&l.pts.length===q.lines[i].pts.length)&&
   ['quantity','category','size','annotation'].every(k=>p.tags[k]===q.tags[k])&&
   p.coordinates.every(({p:[x,y],type,layer,attrs},i)=>{
    const v=q.coordinates[i]
    return v.type===type&&v.layer===layer&&attrs.every((n,k)=>Math.abs(n-v.attrs[k])<.001)&&Math.abs(x-v.p[0])<.001&&Math.abs(y-v.p[1])<.001
   })
  if(!match)changed.push(p.name)
 }
 if(changed.length)throw Error('回读存在差异。请核对 '+changed.slice(0,4).join('、')+' 的图元顺序、坐标、图层或片名信息。')
 return reopened.raw===goal.raw?'文件与当前稿逐字节一致':'所核对的图层、片内坐标与标记一致，文件其他内容有变化'
}
function Chart({src,dst,changed}){
 const all=[...src.lines,...dst.lines].flatMap(a=>a.pts),e=bounds(all),gap=Math.max(e.w,e.h)*.065
 const d=l=>'M'+l.pts.map(([x,y])=>[x,-y].join(',')).join('L')+(l.closed?'Z':'')
 const color=l=>l.layer==='7'?'#09876e':l.layer==='1'&&dst.outer?'#7894b0':['1','14'].includes(l.layer)?'#195ce1':'#4179ba'
 return <div className="edboard"><svg viewBox={[e.l-gap,-e.t-gap,e.w+2*gap,e.h+2*gap].join(' ')} role="img" aria-label="当前选片的原始与试改轮廓">
 {dst.lines.map((l,i)=><path key={'p'+i} d={d(l)} stroke={color(l)} strokeWidth={l.pts===dst.net?2:1.25} fill={l.pts===dst.net?'#195ce10e':'none'} strokeDasharray={l.layer==='7'?'7 3':undefined}/>)}
 {changed&&src.lines.map((l,i)=><path key={'g'+i} d={d(l)} stroke="#cf7621" strokeDasharray="6 4" strokeWidth={l.pts===src.net?1.8:1.1} fill="none"/>)}
 </svg></div>
}
const chooseIndex=doc=>Math.max(0,doc.parts.findIndex(p=>/cuff|袖克夫|袖口/i.test(p.name)))
const wh=p=>round(p.box.w)+' × '+round(p.box.h)
export function ExchangePanel({parts,fileName}){
 const initial=useMemo(()=>readApparel(apparel(parts,fileName)),[parts,fileName])
 const [source,setSource]=useState(initial),[name,setName]=useState(fileName+'_AAMA'),[ix,select]=useState(()=>chooseIndex(initial))
 const [dx,X]=useState('10'),[dy,Y]=useState('0'),[result,set]=useState(null),[bad,E]=useState(''),[msg,M]=useState(''),[loading,B]=useState(false)
 const input=useRef(),role=useRef('load')
 const src=source.parts[ix],target=result?.doc||source,dst=target.parts[ix],shade=source===initial
 const reset=()=>{E('');M('');set(null)}
 const change=i=>{reset();select(i);X('10');Y('0')}
 const restore=()=>{setName(fileName+'_AAMA');setSource(initial);change(chooseIndex(initial))}
 const clear=()=>{E('');M('')}
 const label=(part)=>shade?parts[part.index].name:part.name
 function apply(){
  clear()
  try{
   if(!dx.trim()||!dy.trim()||![+dx,+dy].every(Number.isFinite))throw Error('请填写两个增量，无需变动的方向填 0。')
   if(Math.max(Math.abs(+dx),Math.abs(+dy))<.001)throw Error('请至少调整一个方向，最小 0.001 mm。')
   const edit=editApparel(source,ix,+dx,+dy)
   set(edit)
  }catch(e){E(e.message)}
 }
 const choose=purpose=>{role.current=purpose;input.current.click()}
 async function load(file){
   if(!file||loading)return
   clear();B(true)
   try{
    if(!/\.dxf$/i.test(file.name)||file.size>15*1024*1024)throw Error('请选择不超过 15 MB 的 DXF 文件。')
    const incoming=readApparel(new Uint8Array(await file.arrayBuffer()))
    if(role.current==='check')M('已重开 '+file.name+'。'+compareFile(target,incoming)+'，共 '+incoming.parts.length+' 个版片。')
    else {setName(file.name.slice(0,-4));setSource(incoming);change(chooseIndex(incoming))}
   }catch(e){E(e.message+' 当前图未替换。')}finally{B(false)}
 }
 const edits=!!result,disabled=loading||source.repeated
 const save=()=>{
  try{
   const fn=name+(result?'_P'+String(ix+1).padStart(2,'0')+'_edit':'_copy')+'.dxf'
   saveFile(rawFile(target),fn)
   clear();M('已导出 '+fn+'。可选择磁盘上的副本验证。')
  }catch(e){E(e.message)}
 }
 return <div className="exchange" onDragOver={e=>{e.preventDefault();e.stopPropagation()}} onDrop={e=>{e.preventDefault();e.stopPropagation();role.current='load';load(e.dataTransfer.files[0])}}>
 <input ref={input} type="file" hidden accept=".dxf" onChange={e=>{load(e.target.files[0]);e.target.value=''}}/>
 <div className="row exrow"><div><b>{name}.dxf</b><small>{source.parts.length} 个版片 · {source.parts.some(p=>p.outer)?source.parts.filter(p=>p.outer).length+' 片含净线与外围':shade?'单层净样':'单层轮廓'} · {source.assumed?'公制暂按 mm':'mm'}</small></div>
 <div className="flex">{!shade&&<button className="quiet" disabled={loading} onClick={restore}>回到生成稿</button>}<button className="secondary" disabled={loading} onClick={()=>choose('load')}><FolderOpen/>打开分片 DXF</button></div></div>
 {source.repeated&&<p className="notice">检测到重名图块。保留原顺序逐片查看，请先在源软件中区分重名再修改。</p>}
 <div className="row exline"><label className="exselect"><select aria-label="选择试改版片" value={ix} disabled={loading} onChange={e=>change(+e.target.value)}>{source.parts.map(p=><option key={p.index} value={p.index}>{String(p.index+1).padStart(2,'0')}　{label(p)}</option>)}</select><ChevronDown/></label>
 <small>尺码 {src.tags.size||'未标'}　裁数 {src.tags.quantity||'待核'}　内部线 {src.lines.filter(l=>l.layer==='8').length}</small></div>
 <Chart src={src} dst={dst} changed={edits}/>
 <div className="excaption"><span>{src.outer?'净线':shade?'净样':'轮廓'}外接尺寸 · mm</span><span className="exold">{wh(src)}</span>{edits&&<><MoveHorizontal/><b>{wh(dst)}</b></>}</div>
 <div className="exfields"><label>横向增量 · mm<input aria-label="横向增量" type="number" step=".1" value={dx} disabled={disabled} onChange={e=>{reset();X(e.target.value)}}/></label><label>纵向增量 · mm<input aria-label="纵向增量" type="number" step=".1" value={dy} disabled={disabled} onChange={e=>{reset();Y(e.target.value)}}/></label>
 <button onClick={apply} className="primary" disabled={disabled||edits}><Check/>{edits?'已试改':'应用试改'}</button></div>
 {edits&&<div className="notice ok" role="status">已重新解析 {target.parts.length} 片，改动 {result.changed} 个坐标值。其他 {target.parts.length-1} 个图块原始字节不变。橙色虚线为原稿，蓝线为试改稿。</div>}
 {bad&&<div role="alert" className="error">{bad}</div>}{msg&&<p role="status" className="notice files">{msg}</p>}
 <p className="note">在裁片中段拉伸，左上固定，片内线和标记随位置移动。{shade?'当前分片无缝份，刀口仅作内部线示意。':''}试改只改这一片。切换、关闭前请另存。跨片配缝和 ET 重开需另验。</p>
 <div className="row exfoot"><button className="quiet" onClick={reset} disabled={!edits||loading}><Undo2/>撤销</button><div className="flex"><button className="secondary" onClick={()=>choose('check')} disabled={disabled}><FileCheck2/>回读核对</button><button className="primary" disabled={disabled} onClick={save}><Download/>{edits?'另存 DXF':'导出原稿'}</button></div></div>
 </div>
}
