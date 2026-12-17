import {useState,useRef,useLayoutEffect} from 'react'
import {Columns2,Blend,SquareSplitHorizontal,Minus,Plus,Scan,Maximize2,Minimize2,Layers,Square,ChevronDown,Shirt} from 'lucide-react'
export function Icon({label,children,...p}){return <button type="button" title={label} aria-label={label} className="icon" {...p}>{children}</button>}
export function Seg({items,value,set}){return <div className="seg">{items.map(([id,name,G])=><button key={id} title={name} aria-pressed={id===value} onClick={()=>set(id)}>{G&&<G size={15}/>}<span>{name}</span></button>)}</div>}
// Original technical flats. The shirt is shown as a style guide, not a fitted garment.
function Flat({back,type}){
 const tee=type==='Teagan',isShirt=type==='Simon',fitted=type==='Breanna',bottom=tee?123:fitted?99:130
 const sides=fitted?'43 70 53 88 50 99':'43 76 42 100 42 '+bottom
 const half=<>
 <path d={tee?'M61 16 43 23Q39 24 35 30L14 58L35 71L43 59':'M60 16 42 23Q36 24 32 34L20 61L4 120L22 126L38 77L43 61'} fill="#d5e3f7"/>
 {tee?<path d="M17 54L38 67" fill="none"/>:<><path d="M4 119 22 125 19 136 1 130Z" fill="#eaf1ff"/><path d="M10 120L14 105M15 122L17 112M7 127l1-1" fill="none"/></>}
 <path d={'M75 '+(back?'22':'30')+'Q63 29 60 16L41 23Q34 29 43 57C'+sides+'Q54 '+(bottom+3)+' 75 '+(bottom+3)} fill={back?'#d9e6fa':'#e1ecff'}/>
 <path d={'M42 '+(bottom-3)+'Q52 '+bottom+' 75 '+bottom+'M41 25L57 19M39 34Q42 46 44 54'} strokeWidth=".7" strokeDasharray="2 1.5" fill="none"/>
 {fitted&&<path d="M57 60 60 92 63 60 60 103Z" fill="none"/>}
 </>;
 return <g stroke="#355682" fill="none" strokeWidth="1.22" strokeLinejoin="round" strokeLinecap="round">
 {half}<g transform="translate(150 0) scale(-1 1)">{half}</g>
 {isShirt?(back?<><path d="M60 16L61 8Q75 6 89 8L90 16Q75 23 60 16Z" fill="#edf5ff"/><path d="M39 40Q75 43 111 40M71 42l-1 88M79 42l1 88"/><path d="M39 42Q75 45 111 42" strokeDasharray="2 2" strokeWidth=".7"/></>:<>
 <path d="M61 8Q75 4 89 8L92 17 75 29 58 17Z" fill="#c1d7f7"/>
 <path d="M72 24H78V133H72Z" fill="#f0f6ff"/>
 <path d="M61 8L55 17L63 33 75 24 87 33 95 17 89 8Q79 17 75 24Q71 17 61 8Z" fill="#f1f6ff"/>
 {[27,42,58,74,90,106,122].map(y=><circle key={y} cx="75" cy={y} r="1.4" fill="#fff" strokeWidth=".9"/>)}
 </>):<path d={'M60 16Q75 '+(back?26:38)+' 90 16L94 18Q75 '+(back?32:46)+' 56 18Z'} fill="#f7faff"/>}
 </g>
}
export function Flats({style}){return <svg role="img" aria-label={style.title+' 正背面示意'} viewBox="0 0 334 150" className="flat"><g transform="translate(6 2)"><Flat type={style.id}/></g><g transform="translate(176 2)"><Flat back type={style.id}/></g></svg>}
export const label=p=>p.name.replace('（对折半片）','').replace('领面与领里','领面 / 领里')
const path=pts=>'M'+pts.map(p=>p.map(v=>Math.round(v*100)/100).join(',')).join('L')
export function extent(p){let x=p.pts.map(q=>q[0]),y=p.pts.map(q=>q[1]),l=Math.min(...x),t=Math.min(...y);return {l,t,w:Math.max(...x)-l,h:Math.max(...y)-t}}
function Sheet({a,b,compare,side,part,select,swipe,mode}){
 const panels=b.parts.map((p,i)=>{const other=a.parts[i],ab=extent(other),bb=extent(p);return {i,p,other,ab,bb,w:Math.max(bb.w,ab.w),h:Math.max(bb.h,ab.h)}})
 const canvas=useRef(null),[size,resize]=useState([760,350])
 useLayoutEffect(()=>{
  const observer=new ResizeObserver(([entry])=>{
   const {width,height}=entry.contentRect
   if(width>0&&height>0)resize(prev=>prev[0]===width&&prev[1]===height?prev:[width,height])
  })
  observer.observe(canvas.current)
  return ()=>observer.disconnect()
 },[])
 const [sw,sh]=size,ratio=sw/sh,shirt=panels.length===10
 const wide=shirt&&part<0&&ratio>1.95
 // Both panes solve the same layout using the union of the two envelopes.
 // The right column folds the narrowest two plackets into one row when short.
 const columns=part>=0?[[[part]]]:!shirt?[[[0,1,2]]]:wide?
   [[[1,0,2,3]],sw>=710&&sh>=290?[[4],[5],[6],[7],[8],[9]]:[[4],[5],[6],[7],[8,9]]]:
   ratio<.78?[[[1,0],[2,3],[4,5],[6,7],[8,9]]]:[[[1,0,2,3],[4,5,7],[6,8,9]]]
 const target=part>=0?13:sw<300?10:sw<490?10.5:12
 function caption(k){
   const id=String(k.i+1).padStart(2,'0')
   if(part<0&&sw<225)return id
   return id+' '+label(k.p)+(part>=0?'  × '+(k.p.qty??'待核'):'')
 }
 function arrange(fs){
  let x=0,height=0,positioned=[]
  const gap=part>=0?12:wide?38:42
  const slot=i=>{
   const v=panels[i],text=caption(v)
   const units=[...text].reduce((t,c)=>t+(/[A-Za-z0-9 ]/.test(c)?.63:1),0)
   return Math.max(v.w+gap,units*fs+15)
  }
  for(const rows of columns){
   const widths=rows.map(row=>row.reduce((t,i)=>t+slot(i),0)),blockW=Math.max(...widths)
   let y=12
   const items=[]
   rows.forEach((row,j)=>{
    let start=x+(blockW-widths[j])/2
    row.forEach(i=>{
     const w=slot(i)
     items.push({...panels[i],cx:start+w/2,cy:y})
     start+=w
    })
    y+=Math.max(...row.map(i=>panels[i].h))+fs*1.70+(wide?15:21)
   })
   positioned.push(...items)
   height=Math.max(height,y)
   x+=blockW
  }
  return {width:x,height,positioned}
 }
 let fs=22
 for(let n=0;n<6;n++){
  const {width,height}=arrange(fs)
  fs=target*Math.max(width/sw,height/sh)
 }
 const {width,height,positioned}=arrange(fs)
 function piece(p,e,k,cls,inner){
   const {cx,cy,h}=k
   return <g transform={'translate('+(cx-e.w/2-e.l)+' '+(cy+h-e.h-e.t)+')'} className={cls}>
    <path d={path(p.pts)+'Z'} className="seam"/>
    {inner&&p.marks?.map((m,i)=>m.length>1?<path d={path(m)} fill="none" className="guide" strokeDasharray="4 3" key={i}/>:null)}
   </g>
 }
 return <svg ref={canvas} className="drawing" role="img" aria-label={side==='before'?'基准纸样':'输出纸样'} viewBox={'0 0 '+width+' '+height} data-n={positioned.length}>
 {positioned.map(k=>{
 const {p,other,i,ab,bb,cx,cy,h}=k,hot=compare&&(i===b.sleeveIndex||p.pts.length!==other.pts.length||p.pts.some(([x,y],n)=>Math.abs(x-other.pts[n][0])>.001||Math.abs(y-other.pts[n][1])>.001))
 return <g key={p.key} className="part" tabIndex={0} role="button" aria-label={'查看'+p.name} onClick={()=>select(i)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();select(i)}}}>
 {side!=='before'&&piece(p,bb,k,'current',true)}
 {(side==='before'||(mode==='diff'&&hot))&&piece(other,ab,k,side==='before'?'previous':'ghost',side==='before')}
 <text x={cx} y={cy+h+fs*1.27} fontSize={fs} fontWeight="550" textAnchor="middle" fill={side==='before'?'#765039':hot?'#1859d5':'#435978'}>{caption(k)}</text></g>
 })}
 </svg>
}
export function Viewer({a,b,baseName,outName,compare=true,mode,setMode,part,setPart,full,setFull}){
 const [zoom,Z]=useState(1),[pan,P]=useState([0,0]),[swipe,S]=useState(48),drag=useRef(null),last=useRef(0)
 const reset=()=>{Z(1);P([0,0])}
 const adjust=n=>{let v=Math.min(4,Math.max(.6,zoom+n));Z(v);if(v<=1)P([0,0])}
 function change(q){setMode(q);reset()}
 const view=side=><div className={'scene '+side} style={mode==='wipe'&&side==='before'?{clipPath:'inset(0 '+(100-swipe)+'% 0 0)'}:{}}>
 <div className="transform" style={{transform:'translate('+pan[0]+'px,'+pan[1]+'px) scale('+zoom+')'}}><Sheet {...{a,b,compare,side,part,mode}} select={i=>{if(Date.now()-last.current<130)return;setPart(i===part?-1:i);reset()}}/></div>
 </div>
 return <section className={'viewer '+(full?'full':'')} aria-label="裁片对照">
 <div className="strip">
 <Seg items={[['diff','叠图',Blend],['pair','并排',Columns2],['wipe','滑动',SquareSplitHorizontal],['single','输出',Square]]} value={mode} set={change}/>
 <div className="flex tools"><Icon label="缩小" onClick={()=>adjust(-.2)}><Minus/></Icon><button title="适应窗口" className="percent" onClick={reset}>{Math.round(zoom*100)}%</button><Icon label="放大" onClick={()=>adjust(.2)}><Plus/></Icon><Icon label="还原视图" onClick={reset}><Scan/></Icon><i/><Icon label={full?'退出全屏':'放大对照'} onClick={()=>setFull(!full)}>{full?<Minimize2/>:<Maximize2/>}</Icon></div>
 </div>
 <div className={'stage '+mode}>
 <div className="legend"><div>{mode!=='single'&&<span><b className="orange"/>{baseName}</span>}<span><b/>{outName}</span></div>
 <label className="pieceSelect"><Layers size={14}/>{part<0?'整款 '+b.parts.length+' 片':label(b.parts[part])}<ChevronDown size={13}/><select aria-label="查看裁片" value={part} onChange={e=>{setPart(+e.target.value);reset()}}><option value="-1">整款裁片</option>{b.parts.map((p,i)=><option key={i} value={i}>{p.name} × {p.qty??'待核'}</option>)}</select></label>
 </div>
 <div className="panels" style={{touchAction:zoom>1?'none':'pan-y',cursor:zoom>1?'grab':'default'}} onDoubleClick={reset} onPointerDown={e=>{if(e.target.tagName==='INPUT'||zoom<=1)return;drag.current=[e.clientX-pan[0],e.clientY-pan[1]]}} onPointerMove={e=>{if(!drag.current||!e.buttons)return;let [x,y]=drag.current;if(Math.abs(e.clientX-x-pan[0])+Math.abs(e.clientY-y-pan[1])>3){e.currentTarget.setPointerCapture(e.pointerId);P([e.clientX-x,e.clientY-y]);last.current=Date.now()}}} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
 {mode==='pair'&&view('before')}{view('after')}
 {mode==='wipe'&&<>{view('before')}<div className="divider" style={{left:swipe+'%'}}><Columns2 size={17}/></div><input className="wipeControl" type="range" min="0" max="100" value={swipe} aria-label="滑动对照位置" onChange={e=>S(+e.target.value)}/></>}
 </div>
 {part>=0&&<div className="partInfo"><button onClick={()=>{setPart(-1);reset()}}><Shirt size={15}/>返回整款</button><span>{b.parts[part].name}　{extent(b.parts[part]).w.toFixed(1)} × {extent(b.parts[part]).h.toFixed(1)} mm</span></div>}
 </div></section>
}
