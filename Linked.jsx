import React,{useEffect,useState as use,useMemo,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowLeft,ArrowUpRight,Download,ArrowRight,RotateCcw,ChevronDown,ChevronLeft,ChevronRight,Check,Focus,AlertCircle,Layers,Play,Pause,RefreshCw,SlidersHorizontal,Info} from 'lucide-react'
import {Flats} from './drawing.jsx'
import {linkSimon,linkedDxf} from './linked.js'
import db from './bench.json'
const local=document.documentElement.dataset.runtime==='local'
const url='https://github.com/lzehao63-svg/ziyor-pattern-lab'
const n2=n=>n==null?'—':Number(n).toFixed(2)
const num=i=>String(i).padStart(2,'0'), ver=i=>'P'+num(i)
const pct=n=>n2(n*100)+'%'
const simon=db.styles.find(t=>t.id==='Simon')
const defaults={delta:20,pleat:31.5,sa:10}
const headers={'X-Pattern-Lab':'1'}
const check=async r=>{const v=await r.json();if(!r.ok)throw Error(v.error||'实验数据暂时不可用');return v}
const inspect=data=>fetch('/inspect',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(data)}).then(check)
const save=(filename,content,type='application/dxf')=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type}));a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function fold(a,k=0){return a.map(([x,y])=>k===1?[-y,x]:k===2?[-x,-y]:k===3?[y,-x]:[x,y])}
function range(a){const x=a.map(p=>p[0]),y=a.map(p=>p[1]),l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y);return{cx:(r+l)/2,cy:(b+t)/2,w:r-l,h:b-t}}
function shape(p,rot,datum){
 if(!p)return null
 const bounds=range(fold(p.pts,rot)),{cx,cy}=datum||bounds
 const at=arr=>fold(arr,rot).map(([x,y])=>[x-cx,y-cy])
 return {bounds,p:at(p.pts),m:(p.marks||[]).map(at),n:at(p.notches||[]),c:at(p.cut||p.outline||[])}
}
function Sheet({pairs,parts,refs,previous,oldpairs,baseLabel,modified,affected,styleId}){
 const [chosen,choose]=use(-1),[showRef,R]=use(true),[cut,C]=use(true),[marks,M]=use(true),[ghost,G]=use(false)
 useEffect(()=>choose(-1),[styleId])
 const tiles=useMemo(()=>pairs.map((row,i)=>{
  const p=parts[row.p],q=refs[row.r],rot=row.rot||0
  const a=shape(q,0),b=shape(p,rot,modified?a?.bounds:null)
  const old=oldpairs?.find(t=>t.r===row.r&&t.r>=0)
  const g=old&&previous?shape(previous[old.p],old.rot):null
  const pts=[a,b,g].filter(Boolean).flatMap(t=>[...t.p,...t.c])
  return {i,a,b,g,p,row,name:(p||q).name,w:2*Math.max(15,...pts.map(u=>Math.abs(u[0]))),h:2*Math.max(15,...pts.map(u=>Math.abs(u[1])))}
 }),[pairs,parts,refs,previous,oldpairs,modified])
 const selected=tiles[chosen],list=selected?[selected]:tiles
 const cols=selected?1:list.length<=10?4:list.length>15?6:5
 const height=selected?450:list.length<=10?230:205
 const draw=(arr,cls,close=true)=>arr?.length>1?<path d={'M'+arr.map(v=>v.join(',')).join('L')+(close?'Z':'')} className={cls} vectorEffect="non-scaling-stroke"/>:null
 return <section className="sheet card">
 <div className="line sheetHead"><div className="flex"><h2>{selected?selected.name:'整款裁片'}</h2><small>{selected?'局部放大':parts.length+' 片'}</small></div><div className="flex switches">
 {selected&&<button onClick={()=>choose(-1)}><ArrowLeft/>整款</button>}
 <button aria-pressed={showRef} onClick={()=>R(!showRef)}><i className="orig"/>{baseLabel}</button>
 <button aria-pressed={cut} onClick={()=>C(!cut)}><i className="edge"/>裁边</button>
 <button aria-pressed={marks} onClick={()=>M(!marks)}>工艺线</button>
 {previous&&!modified&&<button aria-pressed={ghost} onClick={()=>G(!ghost)}>上一轮</button>}
 </div></div>
 <div className={'grid '+(selected?'focused':'')} style={{'--cols':cols,'--hh':height+'px'}}>
 {list.map(t=>{
 const b=t.b,box=selected?Math.max(t.w,t.h)*.08:Math.max(14,Math.max(t.w,t.h)*.07)
 return <button className={'tile '+(affected?.includes(t.p?.name)?'active':'')} key={t.i} onClick={()=>choose(selected?-1:t.i)} aria-label={(selected?'返回整款 ':'放大 ')+t.name}>
 <svg viewBox={[-t.w/2-box,-t.h/2-box,t.w+box*2,t.h+box*2].join(' ')} preserveAspectRatio="xMidYMid meet">
 {b&&draw(b.p,'net')}{ghost&&!modified&&draw(t.g?.p,'ghost')}{showRef&&draw(t.a?.p,'original')}{cut&&draw(b?.c,'cut')}{showRef&&cut&&draw(t.a?.c,'priorcut')}
 {marks&&b?.m.map((a,i)=><g key={i}>{draw(a,'guide',false)}</g>)}
 {marks&&b?.n.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={Math.max(t.w,t.h)*(selected?.006:.014)} strokeWidth=".9" stroke="white" vectorEffect="non-scaling-stroke" fill="#056d61"/>)}
 </svg>
 <span><em>{num((t.row.p>=0?t.row.p:t.i)+1)}</em> {t.name}</span>
 {t.row.d!=null&&<small className={t.row.ok?'pass':''}>{n2(t.row.d)} mm</small>}</button>})}
 </div>
 <footer className="line sheetFoot"><span className="flex"><i className="netkey"/>当前净样　{selected&&selected.b?n2(selected.b.bounds.w)+' × '+n2(selected.b.bounds.h)+' mm':modified?'改前改后共用坐标':'单片等比显示，片间缩放独立'}</span><span>{selected?'点击图面返回整款':'点裁片放大'}</span></footer>
 {selected&&selected.row.d!=null&&<div className="issue">宽差 {n2(selected.row.w)} · 高差 {n2(selected.row.h)} · 裁边差 {n2(selected.row.cutD)} mm　{selected.row.issues?.join('、')||'净样通过'}</div>}
 </section>
}
function NumberBox({name,value,onChange,min,max,step=1,suffix}){
 return <label className="number"><span>{name} {suffix&&<small>{suffix}</small>}</span><input type="number" aria-label={name} min={min} max={max} step={step} value={value} onChange={e=>onChange(e.target.value===''?'':+e.target.value)}/></label>
}
function Problem({msg}){return msg?<p className="warning" role="alert"><AlertCircle/>{msg}</p>:null}
function SeamRows({items}){
 return <div className="checks">{items.map((s,i)=><div className="line" key={i}><span>{s.label}</span><b className={s.ok?'pass':'warn'}>{n2(s.gap)} mm {s.ok?<Check/>:<AlertCircle/>}</b></div>)}</div>
}
function Demo(){
 const [form,F]=use(defaults),[i,I]=use(2),[msg,T]=use('')
 const res=useMemo(()=>{try{return linkSimon(simon,form)}catch(e){return {error:e.message}}},[form])
 const t=res.rounds?.[i]
 const change=(key,val)=>{F({...form,[key]:val});I(2);T('')}
 function out(){try{save('ZiYor_Simon_V'+(i+1)+'_REVIEW.dxf',linkedDxf(t));T('已生成 V'+(i+1)+' 整款审阅 DXF')}catch(e){T(e.message)}}
 return <>
 <div className="line intro"><div><h1>Simon 长袖衬衫</h1><p>FreeSewing 开源样例 · 袖口与袖克夫联动</p></div><button className="blue" disabled={!t} onClick={out}><Download/>导出 V{i+1} 整款 DXF</button></div>
 <div className="layout"><aside>
 <section className="card inset"><div className="line"><h2>改尺输入</h2><button className="plain" onClick={()=>{F(defaults);I(2);T('')}}><RotateCcw/>重置</button></div>
 <Flats style={simon}/><div className="fields">
 {[['delta','袖克夫改量',-30,30],['pleat','双褶总收量',20,44],['sa','缝份',6,15]].map(([key,label,min,max])=><NumberBox key={key} name={label} suffix={min+' ~ '+max} value={form[key]} min={min} max={max} step={.5} onChange={x=>change(key,x)}/>)}</div>
 <small>单位 mm · 输入即重算三个阶段</small><Problem msg={res.error}/></section>
 {t&&<section className="card inset"><h2>配缝核验</h2><p className="desc">袖口弧长 {n2(t.values.sleeve)} − 收褶 {n2(t.values.pleat)} = {n2(t.values.net)} mm<br/>袖克夫接缝 {n2(t.values.cuff)} mm</p>
 <SeamRows items={t.checks}/><small>允许差值 2 mm · 双褶平收，搭量另核</small></section>}
 </aside><div className="stack">
 {t&&<><div className="rounds">{res.rounds.map((r,j)=><button key={j} aria-pressed={j===i} onClick={()=>{I(j);T('')}}><span>V{j+1}　{r.label}</span><strong>{n2(r.values.gap)} <small>mm</small></strong><small>袖口配缝差</small></button>)}</div>
 <div className="explain" role="status">{t.reason}</div>
 <Sheet pairs={t.parts.map((p,j)=>({r:j,p:j}))} parts={t.parts} refs={res.base} modified={true} baseLabel="原型" affected={t.parts.filter((p,j)=>p!==res.base[j]).map(p=>p.name)} styleId="Simon"/>
 <div className="tail"><Info/><span>三个阶段为同一件样衣的改尺过程。10 片净线都能直接点选，袖片和袖克夫另含估算裁边与对位点。其余 8 片沿用原型。改量请在这里重算，CAD 内拖点不会同步更新关联片。仅供审版。</span></div></>}
 <p role="status">{msg}</p></div></div></>
}
function History({log,current,go}){
 const row=log.find(x=>x.id===current)||log.at(-1),last=log.at(-1),first=log[0],j=log.indexOf(row),[play,P]=use(false)
 useEffect(()=>{if(!play)return;const h=setTimeout(()=>j===log.length-1?P(false):go(log[j+1].id),1050);return()=>clearTimeout(h)},[play,j,log])
 const exportLog=()=>{
 const ds=['id','tests','kept','changed','ok','n','all','count','within','seams','covered','mean','iou','both','notches','edits']
 save('ZiYor_P_series.csv','\uFEFF轮次,候选,更新折数,图形变化款数,净样严格通过,片数,整款通过,款数,配缝通过,检查数,覆盖片,平均最大差mm,面积交并比,净样与裁边同时通过,对位参考点,改点回读数\r\n'+log.map(r=>ds.map(k=>r[k]).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
 const method=row.method||(['前序工艺基线','对位与面衬联动','领座搭头与腰头翻折','翻领联动与裤门襟圆角'][row.id]||(['领座与腰头','肩缝与门襟','袖窿与袋布','前后裆与门襟','止口余量与折线'][row.id<19?(row.id-4)%4:row.id<21?4:(row.id-21)%5]))
 const prev=log[Math.max(0,j-1)],gain=row.ok-first.ok,delta=row.ok-prev.ok,change=row.mean-prev.mean
 return <>
 <div className="line intro"><div><h1>跨款验证</h1><p>六款历史留出复测 · {local?'本机运行记录':'匿名汇总快照'} · 截至 {ver(last.id)}</p></div><button onClick={exportLog}><Download/>逐轮数据</button></div>
 <div className="card inset">
 <div className="line heading"><div className="flex"><h2>{ver(row.id)}　{method}</h2><small>{row.tests} 个候选 · {row.kept} 折采用 · {row.changed} 款图形变化</small></div>
 <div className="flex"><button onClick={()=>go(log[j-1].id)} aria-label="上一轮" disabled={!j}><ChevronLeft/></button><button onClick={()=>{if(!play&&j===log.length-1)go(first.id);P(!play)}}>{play?<Pause/>:<Play/>}{play?'暂停':'回放'}</button><button aria-label="下一轮" onClick={()=>go(log[j+1].id)} disabled={j===log.length-1}><ChevronRight/></button></div></div>
 <input className="range" type="range" min={first.id} max={last.id} value={row.id} onChange={e=>{P(false);go(+e.target.value)}} aria-label="选择实验轮次"/>
 <div className="facts">{[['整款全部通过',row.all+' / '+row.count,'目标 ≥ 90%'],['净样严格通过',row.ok+' / '+row.n,'宽、高与最大差 ≤ 5 mm'],['净样及裁边均通过',row.both+' / '+row.n,'工厂裁边异常 '+row.invalidCut+' 片'],['配缝与贴合',row.within+' / '+row.seams,'涉及 '+row.covered+' 片 · 容差 2 mm'],['平均最大差',n2(row.mean)+' mm',!j?'对照轮':'比上轮 '+(change>0?'+':'')+n2(change)+' mm'],['面积交并比',pct(row.iou),'仅作轮廓参考']].map(([a,b,c])=><section key={a}><small>{a}</small><h2>{b}</h2><small>{c}</small></section>)}</div>
 <p className="desc">{!!j&&<>净样较上轮{delta===0?'持平':(delta>0?'增加':'减少')+Math.abs(delta)+' 片'}，较{ver(first.id)} {gain>0?'+':''}{gain} 片。 </>}{row.notches} 个对位参考点，{row.edits} 片通过顶点试改和另存回读。{row.holdCut} 片缝份待定。{row.why||''}</p>
 {local&&<button onClick={()=>go(row.id,true)} className="blue">看这一轮的全部裁片<ArrowRight/></button>}
 </div>
 <div className="card inset note"><h2>怎样判定进步</h2>
 <p>每次留出一款，仅用同类另两款选参。先拦截配缝超差和训练损失增加，再按命中数与偏差择优。冻结后再对照留出原版，留出成绩允许下降。每款必须整套都通过，漏片、多片、裁数、细类、拓扑和几何差异均计入。</p>
 <p>现有三款衬衫、三款长裤都曾用于研发。四条原版净线的拓扑问题影响三款，仍算入分母。这批结果不能推算未见新款的通过率或实际返工率。</p></div>
 <details className="card inset note"><summary>未采用的方案 · 按比例和固定差值迁移辅片</summary>
 <p>从 P32 单独分出四轮，迁移袖衩、裤袢、捆条及前袋部件。四轮净样均为 16/88，配缝均为 92/92，整款均为 0/6。训练款中可比的捆条过少，长度关系未能稳定迁移，保留原方案。</p>
 <div className="table"><table><thead><tr><th>对照轮次</th><th>平均最大轮廓差</th><th>相对 P32</th></tr></thead><tbody>{[31.72, 31.769, 31.597, 31.595].map((m,i)=><tr key={i}><td>分支 {i+1}</td><td>{m.toFixed(3)} mm</td><td>+{(m-29.911).toFixed(3)} mm</td></tr>)}</tbody></table></div></details>
 <div className="card table"><table><thead><tr>{['轮次' ,'候选','采用折数','变化款数','净样通过','净样及裁边','配缝','平均最大差','面积交并比','整款'].map(q=><th key={q}>{q}</th>)}</tr></thead>
 <tbody>{[...log].reverse().map(r=><tr key={r.id} className={row.id===r.id?'on':''}><td><button onClick={()=>{P(false);go(r.id)}}>{ver(r.id)}</button></td><td>{r.tests}</td><td>{r.kept}</td><td>{r.changed}</td><td>{r.ok}/{r.n}</td><td>{r.both}/{r.n}</td><td>{r.within}/{r.seams}</td><td>{n2(r.mean)} mm</td><td>{pct(r.iou)}</td><td>{r.all}/{r.count}</td></tr>)}</tbody></table></div></>
}
function Private({items,n,setN,log}){
 const [k,K]=use(items[2]||items[0]),[d,D]=use(null),[form,F]=use({}),[error,E]=use(''),[waiting,W]=use(false),[applied,A]=use({}),[photo,B]=use(null)
 const seq=useRef(0)
 useEffect(()=>{const c=new AbortController();let pic;B(null)
 fetch('/photo/'+encodeURIComponent(k),{headers,signal:c.signal}).then(r=>r.ok?r.blob():null).then(r=>{if(r&&!c.signal.aborted){pic=URL.createObjectURL(r);B(pic)}}).catch(()=>{})
 return ()=>{c.abort();if(pic)URL.revokeObjectURL(pic)}},[k])
 async function get(values={},download=false){
 const id=++seq.current
 W(true);E('')
 try{const data=await inspect({k,n,changes:values,download});if(id!==seq.current)return
 if(download){save(k+'_'+ver(n)+(d.modified?'_EDIT':'')+'_REVIEW.dxf',Uint8Array.from(atob(data.dxf),x=>x.charCodeAt(0)))}
 else{D(data);A(values);F(values)}}catch(e){if(id===seq.current)E(e.message)}finally{if(id===seq.current)W(false)}
 }
 useEffect(()=>{D(null);A({});F({});get()},[k,n])
 const dirty=JSON.stringify(form)!==JSON.stringify(applied)
 const out=d?.out
 return <>
 <div className="line intro"><div className="flex"><select aria-label="款号" value={k} onChange={e=>K(e.target.value)}>{items.map(it=><option key={it}>{it}</option>)}</select>
 <select aria-label="轮次" value={n} onChange={e=>setN(+e.target.value)}>{[...log].reverse().map(a=><option key={a.id} value={a.id}>{ver(a.id)}</option>)}</select>
 <span>{d?.tags.join(' · ')}</span></div><button className="blue" onClick={()=>get(applied,true)} disabled={!d||waiting||dirty}><Download/>导出整款 DXF</button></div>
 <Problem msg={error}/>
 {d&&<div className="layout"><aside>
 <section className="card inset"><div className="line"><h2>工厂输入</h2><small>毫米</small></div>
 {photo&&<img src={photo} alt="输入款式图" className="source"/>}
 <div className="fields">{Object.entries(d.params).map(([key,p])=><NumberBox key={key} name={p.name} min={p.value*.7} max={p.value*1.3} suffix={p.value} step={.5} value={form[key]??p.value} onChange={val=>{setN(n);F(f=>{let z={...f};if(val===p.value)delete z[key];else z[key]=val;return z})}}/>)}</div>
 <small>允许原量位的 70% ~ 130% · 需复核样衣</small>
 <div className="flex action"><button className="blue" disabled={waiting||!dirty||n===0} onClick={()=>get(form)}>{waiting?'重算中':'联动重算'}</button><button disabled={waiting} onClick={()=>get()}><RotateCcw/>撤销</button></div>
 <small>{n===0?'基线只读，请切换到后续轮次':dirty?'待重算，图面仍为上次结果':d.modified?'试改不写入训练与准确率':'当前为原始输入'}</small></section>
 <section className="card inset note"><h2>工艺推断</h2>{d.notes.map((t,j)=><p key={j}>{t}</p>)}</section>
 </aside>
 <div className="stack">
 <div className="card inset note"><div className="line"><h2>{d.modified?'改尺试算':d.fold.label}</h2><small>{d.modified?'无同尺原版':d.fold.keep?'本折已采用':'本折沿用'}</small></div>
 {d.modified?<p>联动调整 {d.changed.length} 片　{d.changed.join('、')||'轮廓未变化'}</p>:<>
 <p>{d.fold.diagnosis} {d.fold.reason}。{d.fold.change}</p><small>训练款 {d.fold.train.join('、')} · {d.fold.tests} 个候选 · {d.fold.prev!=null?'训练损失 '+n2(d.fold.prev)+' → '+n2(d.fold.val):'基线'} · 冻结指纹 {d.seal.slice(0,10)}</small></>}
 <div className="line score"><span>{d.modified?'改尺后未计分':'净样通过 '+out.stats.ok+'/'+out.stats.n}</span><span>配缝 {d.checks.pass2}/{d.checks.measuredSeams}</span><span>试改回读 {d.checks.editChecks}/{out.parts.length}</span><span>对位点 {d.checks.notches}</span></div></div>
 <Sheet pairs={out.pairs} parts={out.parts} refs={d.ref} previous={d.prev} oldpairs={d.oldpairs} baseLabel={d.modified?'改前':'工厂净线'} modified={d.modified} affected={d.changed} styleId={k}/>
 <div className="tail"><Info/><span>青色为估算裁边，棕色点线为对照裁边，绿色为对位参考。{!d.modified&&'片下数字为中心对齐后最大轮廓差，不缩放、不镜像。'}导出为毫米制多段线，CAD 改点不会自动改动对应片。仅供审版。</span></div>
 <details className="card inset"><summary>配缝与量位复核</summary><SeamRows items={out.seams.map(z=>({label:z.name+'　'+n2(z.a)+' − '+n2(z.b)+'，预留 '+n2(z.ease),gap:z.diff,ok:z.pass2}))}/><SeamRows items={out.measure.map(z=>({label:z.name+'　目标 '+z.expected+'，实测 '+n2(z.actual),gap:z.diff,ok:z.ok}))}/></details>
 {!d.modified&&<details className="card inset" open><summary>逐片差异与原因</summary><div className="table"><table><thead><tr>{['裁片','宽差','高差','净线最大差','裁边最大差','未通过项'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{out.pairs.map((a,i)=><tr key={i}><td>{out.parts[a.p]?.name||d.ref[a.r]?.name}</td><td>{n2(a.w)}</td><td>{n2(a.h)}</td><td>{n2(a.d)}</td><td>{n2(a.cutD)}</td><td>{a.issues?.join('、')||'通过'}</td></tr>)}</tbody></table></div></details>}
 </div></div>}
 </>
}
function Lab(){
 const [state,S]=use(null),[view,V]=use(location.hash==='#history'?'history':'studio'),[cur,N]=use(null),[error,E]=use('')
 useEffect(()=>{let stopped=false
 async function load(){try{const data=await fetch(local?'/state':'./cycles.json?v=34',local?{headers}:{}).then(check);if(!stopped){S(data);E('')}}catch(e){if(!stopped)E('获取实验数据失败，请重新载入。')}}
 load();const id=local?setInterval(load,20000):null
 const navigate=()=>V(location.hash==='#history'?'history':'studio');const h=()=>document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches?document.startViewTransition(navigate):navigate();addEventListener('hashchange',h)
 return()=>{stopped=true;clearInterval(id);removeEventListener('hashchange',h)}},[])
 const n=state?Math.max(cur??state.n,state.log[0].id):0
 function go(i,open){N(i);if(open)location.hash='#studio'}
 return <><header><div className="line bar"><div className="flex brand"><a href={local?'#studio':'./#patterns'}>ZiYor</a><span>联动制版</span></div><nav><a aria-current={view==='studio'?'page':undefined} href="#studio">{local?'工厂对照':'开源试改'}</a><a href="#history" aria-current={view==='history'?'page':undefined}>跨款验证</a></nav>
 {local?<button onClick={()=>N(null)}><RefreshCw/>{state?'最新 '+ver(state.n):'最新一轮'}</button>:<a className="route" href={url+'/blob/main/ROUTE.md'} target="_blank" rel="noreferrer">技术路线<ArrowUpRight/></a>}</div></header>
 <main key={view} className="wrap"><Problem msg={error||state?.status?.error}/>
 {view==='history'?(state?<History log={state.log} current={n} go={go}/>:<p>正在读取逐轮记录</p>):local?(state?<Private items={state.items} n={n} setN={N} log={state.log}/>:<p>正在读取本机记录</p>):<Demo/>}
 <footer className="line bottom">{local?<span>仅限本机　{state?.status?.stamp}　{state?.status?.ok?'最近一轮已核验':'待检查'}</span>:<><a href="./?v=34&tab=seams#whole"><Layers/>基础组历轮记录</a><a href="NOTICE.txt">开源样例来源</a><a href={url} rel="noreferrer" target="_blank">GitHub <ArrowUpRight/></a></>}</footer>
 </main></>
}
createRoot(document.getElementById('root')).render(<Lab/>)
