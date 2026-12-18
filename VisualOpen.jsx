import {useState} from 'react'
import {ChevronLeft,ChevronRight,Maximize2,FileDown,Check,X} from 'lucide-react'
import {Dialog} from './panels.jsx'
import {saveFile} from './model.js'

const attrs=['upper','lower','sleeve','hood']
const names=['上身','下身','袖子','帽子']
const parts={front:'前身',back:'后身',collar:'领片',hood:'帽片',sleeve:'袖片',sleeve_cuff:'袖口',waistband:'腰头',pant_front:'前裤片',pant_back:'后裤片',leg_cuff:'脚口',skirt:'裙片',skirt_insert:'裙插片'}
const value=(o,k)=>o?.[k]==null?'—':k==='lower'||k==='count'?String(o[k]):o[k]===1||o[k]===true?'有':o[k]===0||o[k]===false?'无':String(o[k])
const hits=(a,b)=>attrs.filter(k=>value(a,k)===value(b,k)).length
const rate=(n,t)=>(100*n/t).toFixed(1)+'%'
const num=n=>String(n).padStart(2,'0')
const list=p=>Object.entries(p.parts||{}).map(([k,n])=>[parts[k]||k,n])
const partKeys=(a,b)=>Object.keys({...b.parts,...a?.parts}).filter(k=>b.parts[k]||a?.parts?.[k])
const differs=(a,b)=>a?.parts&&partKeys(a,b).some(k=>(b.parts[k]||0)!==(a.parts[k]||0))
const signed=n=>n>0?'+'+n:n===0?'持平':String(n)
const fix=n=>n==null?'—':(Math.round(n*100+1e-9)/100).toFixed(2)
function exportCSV({rounds,ids,labels}){
 const data=[['轮次','方法','样本',...names.flatMap(n=>[n+'预测',n+'原版']),'属性正确项数','预测片数','原版片数','片数绝对误差','原版清单','预测清单','整套部件正确']]
 rounds.forEach((r,i)=>ids.forEach(id=>{
   const a=r.items[id],b=labels[id]
   data.push([i+1,r.name,id,...attrs.flatMap(k=>[value(a,k),value(b,k)]),hits(a,b),a?.count,b.count,a?.count==null?'':Math.abs(a.count-b.count),list(b).map(([k,n])=>k+' × '+n).join('、'),a?.parts?list(a).map(([k,n])=>k+' × '+n).join('、'):'',a?.parts?Number(!differs(a,b)):''])
 }))
 const quote=s=>'"'+String(s??'').replaceAll('"','""')+'"'
 saveFile('\uFEFF'+data.map(row=>row.map(quote).join(',')).join('\r\n'),'开源款式图逐轮明细.csv','text/csv;charset=utf-8')
}

function View({db}){
 const {ids,images,rounds,labels=db.ref}=db,n=ids.length
 const [i,setRound]=useState(rounds.length-1),[id,setId]=useState(ids[0]),[filter,setFilter]=useState(0),[zoom,setZoom]=useState(false)
 const r=rounds[i],prev=rounds[i-1],ref=labels[id],out=r.items[id],prior=prev?.items[id]
 const groups=[ids,ids.filter(key=>hits(r.items[key],labels[key])<4),ids.filter(key=>r.items[key]?.count!==labels[key].count),ids.filter(key=>differs(r.items[key],labels[key]))]
 const pool=groups[filter],pos=pool.indexOf(id),diff=out?.count==null?null:out.count-ref.count
 const title=key=>'样本 '+num(ids.indexOf(key)+1)+' · '+key.replace(/^rand_/,'')
 const pickRound=j=>{
   setRound(j)
   const v=rounds[j].items[id]
   // Keep the same sample visible when an error is fixed.
   if((filter===1&&hits(v,ref)===4)||(filter===2&&v?.count===ref.count)||(filter===3&&!differs(v,ref))) setFilter(0)
 }
 const chooseFilter=k=>{setFilter(k);if(!groups[k].includes(id))setId(groups[k][0])}
 const total=r.correct.reduce((a,b)=>a+Number(b),0)
 const errors=Object.entries(r.byRole||{}).filter(([,v])=>v.missing+v.extra>0).sort(([,a],[,b])=>b.missing+b.extra-a.missing-a.extra)
 const hooded=ids.filter(key=>labels[key].hood)
 const hasImage=images?.[id]
 const image=hasImage?<img key={id} src={images[id]} alt={title(id)+' 正背渲染图'}/>:null
 return <section className="vo" aria-label="开源款式图识别验证">
  <div className="wbToolbar row">
    <div className="flex"><strong>GarmentCodeData · {n} 套合成样本</strong><small>74 组留出 · 另有 304 套训练候选 · 未验工厂净样</small></div>
    <button className="secondary" onClick={()=>exportCSV(db)}><FileDown/>逐轮明细</button>
  </div>
  <div className="voChoose"><button aria-label="前一轮开源识图" className="icon" disabled={!i} onClick={()=>pickRound(i-1)}><ChevronLeft/></button><select aria-label="开源识图轮次" value={i} onChange={e=>pickRound(+e.target.value)}>{rounds.map((v,j)=><option key={j} value={j}>{num(j+1)}　{v.name}</option>)}</select><button className="icon" aria-label="后一轮开源识图" disabled={i===rounds.length-1} onClick={()=>pickRound(i+1)}><ChevronRight/></button></div>
  <div className="voRounds"  role="group" aria-label="选择识别轮次">{rounds.map((row,j)=>
    <button key={j} aria-pressed={i===j} onClick={()=>pickRound(j)}>
      <b><span>{num(j+1)}</span>{row.name}</b>
      <small>属性全对 {row.all} 套 · {row.partsAll==null?'未拆片':'拆片全对 '+row.partsAll+' 套'}</small>
    </button>
  )}</div>
  <div className="voMethod" key={i} aria-live="polite">
   <strong>第 {i+1} 轮</strong>{r.description}
   {prev&&<span>较上轮　四项全对 {signed(r.all-prev.all)}{r.all===prev.all?'':' 套'}，片数正确 {signed(r.exact-prev.exact)}{r.exact===prev.exact?'':' 套'}</span>}
  </div>
  <div className="wbStats voStats">
   <div><span>整套拆片全对</span><b>{r.partsAll==null?'—':rate(r.partsAll,n)}</b><small>{r.partsAll==null?'仅估总片数':r.partsAll+' / '+n+' 套'}</small></div>
   <div><span>部件数量匹配率</span><b>{r.union?rate(r.match,r.union):'—'}</b><small>{r.union?r.match+' / '+r.union+' 片':'未分部件'}</small></div>
   <div><span>单项识别率</span><b>{rate(total,4*n)}</b><small>{total} / {4*n} 项</small></div>
   <div><span>四项全对率</span><b>{rate(r.all,n)}</b><small>{r.all} / {n} 套</small></div>
   <div><span>片数正确率</span><b>{rate(r.exact,n)}</b><small>{r.exact} / {n} 套</small></div>
   <div><span>平均绝对误差</span><b>{fix(r.mae)} <i>片</i></b><small>{prev?'上轮 '+fix(prev.mae)+' 片':'每套裁片总数'}</small></div>
  </div>
  <div className="voBox">
   <div className="row voHead">
    <div className="flex">
     <select aria-label="筛选识别结果" value={filter} onChange={e=>chooseFilter(+e.target.value)}>
      {['全部','属性有误','片数有误','部件有误'].map((text,k)=><option key={k} value={k} disabled={!groups[k].length}>{k===3&&r.partsAll==null?'未预测部件':text+' '+groups[k].length+' 套'}</option>)}
     </select>
     <select aria-label="选择开源样本" value={id} onChange={e=>setId(e.target.value)}>{pool.map(key=><option key={key} value={key}>{title(key)}</option>)}</select>
    </div>
    <div className="flex">
     <button className="icon" aria-label="上一套样本" disabled={pos<=0} onClick={()=>setId(pool[pos-1])}><ChevronLeft/></button>
     <small>{pos+1} / {pool.length}</small>
     <button className="icon" aria-label="下一套样本" disabled={pos>=pool.length-1} onClick={()=>setId(pool[pos+1])}><ChevronRight/></button>
    </div>
   </div>
   <div className="voGrid">
    <div className="voInput">
      <div className="row"><h3>输入 · 正背渲染图</h3>{hasImage&&<button className="link" onClick={()=>setZoom(true)}><Maximize2/>放大</button>}</div>
      <div className="voStage">{image||<small>该样本未附渲染图</small>}</div>
    </div>
    <div className="voOutput" aria-live="polite">
      <div className="row"><h3>输出 · 第 {i+1} 轮</h3><b>{hits(out,ref)} / 4 项正确</b></div>
      <table key={id+':'+i} aria-label="本款预测与原版对照">
       <thead><tr><th>量项</th>{prev&&<th>上轮</th>}<th>本轮</th><th>原版</th><th>全组正确率</th></tr></thead>
       <tbody>{[...attrs,'count'].map((k,j)=>{
         const ok=value(out,k)===value(ref,k)
         return <tr key={k} className={ok?'':'voDiff'}><th scope="row">{names[j]||'片数'}</th>
          {prev&&<td>{value(prior,k)}</td>}
          <td><b>{value(out,k)}</b>{ok?<Check aria-label="相符"/>:<X aria-label="有误"/>}</td>
          <td>{value(ref,k)}</td><td>{rate(k==='count'?r.exact:r.correct[j],n)}</td></tr>
       })}</tbody>
      </table>
      <div className="row voDetail"><h3>{out?.parts?'预测 / 原版':'原版清单'} · {ref.count} 片</h3>
       <b className={diff===0&&!differs(out,ref)?'pass':'warn'}>{diff==null?'未预测片数':diff===0?(differs(out,ref)?'总数对，部件有误':'片数相符'):(diff>0?'多估 ':'少估 ')+Math.abs(diff)+' 片'}</b>
      </div>
      <div className="voList" key={id+':'+i}>{partKeys(out,ref).map(k=>{
       const v=ref.parts[k]||0,p=out?.parts?.[k]||0
       return <span key={k} className={out?.parts&&v!==p?'voDiff':''}>{parts[k]||k} <b>{out?.parts?p+' / ':'× '}{v}</b></span>
      })}</div>
    </div>
   </div>
  </div>
  <div className="wbInsight" key={'insight'+i}>
   <strong>第 {i+1} 轮差异</strong>
   {r.missing!=null&&<span>全组漏估 {r.missing} 片，多估 {r.extra} 片。</span>}
   {errors.length>0&&<span>错得较多的部件　{errors.slice(0,3).map(([k,v])=>(parts[k]||k)+'（漏 '+v.missing+'、多 '+v.extra+'）').join('、')}</span>}
   {hooded.length>0&&<span>{hooded.length} 套带帽样本中识别出 {hooded.filter(key=>r.items[key]?.hood===1).length} 套。</span>}
  </div>
  <div className="wbInsight"><strong>如何看结果</strong><span>整套拆片全对需 12 类部件逐项数量一致。匹配率按每款每类取较小值求和，除以较大值之和。总数相同也可能漏估袖口、多估领片。</span></div>
  <div className="voSource">ZiYor 依据 <a href="https://doi.org/10.3929/ethz-b-000690432" target="_blank" rel="noreferrer">Korosteleva 等 · GarmentCodeData v2</a> 成衣网格渲染并分组标注 · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></div>
  {zoom&&<Dialog title={title(id)} close={()=>setZoom(false)} wide><div className="voZoom">{image}</div></Dialog>}
 </section>
}
export function VisualOpen({db}){
 if(!db?.ids?.length||!db.rounds?.length)return <p className="wbDisclaimer" role="status">未读到开源款式图记录，请重新加载页面。</p>
 return <View db={db}/>
}
