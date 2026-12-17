import {useEffect,useState,useRef} from 'react'
import {X,ArrowRight,Check,RotateCcw,FileDown,Upload,Download,BookOpen,ChevronRight,ArrowUpRight,Library,RefreshCw,ScanLine,Trash2,Copy,Plus,Image as Photo,FlaskConical,CheckCircle2,ChevronDown,ChevronUp,Sparkles,Activity,GitBranch,Undo2,Play,Save} from 'lucide-react'
import {Icon,Seg,Flats} from './drawing.jsx'
import {transferCheck} from './engine.js'
import hold from './engine-test.hold.json'
import {testRule} from './regress.js'
import {D,methods,dims,fields,round,mae,hits,getStyle,predict,defaults,learnRule,saveFile,uid} from './model.js'
import {template,referenceTemplate} from './files.js'
export function Dialog({title,children,close,wide=false}){
 const ref=useRef()
 useEffect(()=>{let d=ref.current;d.showModal();return ()=>d.close()},[])
 const exit=()=>{ref.current.classList.add('leaving');setTimeout(close,matchMedia('(prefers-reduced-motion:reduce)').matches?0:135)}
 return <dialog aria-label={title} className={wide?'wide':''} ref={ref} onCancel={e=>{e.preventDefault();exit()}} onClick={e=>{if(e.target===ref.current){let r=ref.current.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)exit()}}}>
 <div className="row dialogTitle"><h2>{title}</h2><Icon label="关闭" onClick={exit}><X/></Icon></div><div className="dialogBody">{children}</div></dialog>
}
export function CompareTable({one,two,t,showPart}){
 return <div className="dataTable"><table><thead><tr><th>量项 · mm</th>{one.name!=='参照'&&<th>参照</th>}{one.name!==two.name&&<th>{one.name}</th>}<th>{two.name}</th><th>当前偏差</th></tr></thead><tbody>{dims.map((key,i)=>{
 let delta=two.values[i]-t.target[i]
 return <tr key={key}><td>{showPart?<button onClick={showPart} title="定位到袖片">{key}<ChevronRight size={12}/></button>:key}</td>{one.name!=='参照'&&<td>{round(t.target[i])}</td>}{one.name!==two.name&&<td>{round(one.values[i])}</td>}<td>{round(two.values[i])}</td><td className={Math.abs(delta)>5?'warn':'green'}>{delta>0?'+':''}{round(delta)}</td></tr>
 })}</tbody></table></div>
}
function path(p){return 'M'+p.map(q=>q.join(',')).join('L')}
export function CapChart({one,two,refLine}){
 let all=[...one.cap,...two.cap,...refLine||[]],w=Math.max(...all.map(q=>Math.abs(q[0])))*2,h=-Math.min(...all.map(q=>q[1]))
 return <svg className="capChart" aria-label="袖山曲线对照" viewBox={[-w/2-18,-h-20,w+36,h+37].join(' ')}><path fill="none" stroke="#b1c1d1" strokeDasharray="3 4" d={'M'+(-w/2)+' 0H'+w/2+'M0 10V'+(-h-10)}/>
 {[one,two,{cap:refLine}].map(({cap},i)=>cap&&<path key={i} fill="none" stroke={['#e1883a','#165df0','#008e80'][i]} strokeWidth={i===2?1.4:2.1} strokeDasharray={i===0?'6 4':i===2?'3 4':undefined} vectorEffect="non-scaling-stroke" d={path(cap)}/>)}</svg>
}
export function Bench({select}){
 const [kept,F]=useState(false)
 return <><div className="row"><h3>跨来源检验</h3><a className="link" href="validation.html#validation" target="_blank" rel="noreferrer">完整实验报告 <ArrowUpRight/></a></div>
 <p className="note">比较底宽、袖山高、弧长，单项绝对差不超过 5 mm 计入命中。公开数据均为参数化纸样，按来源分组。</p>
 <div className="dataTable"><table><thead><tr><th>样本</th><th>条数</th><th>命中量项</th><th>三项全中</th></tr></thead>
 <tbody>{[['三来源轮换选型',1836,1335,D.folds.reduce((a,b)=>a+b.perfect,0)],['GarmentCode​Data',147,71,1],['Zenodo T 恤',27,27,0]].map(x=><tr key={x[0]}>{x.map((a,i)=><td key={i}>{a}{i===2?' / '+x[1]*3:i===3?' / '+x[1]:''}</td>)}</tr>)}</tbody></table></div>
 <p className="note">工厂历史隔离回测，两款实际预测为 0 / 6 项，含原样沿用项为 3 / 13。未见款盲测、试缝与返工节省均未验收。</p>
 <hr/><h3>经验迁移 · 公开回放</h3><p className="note">固定弧长约束融合首稿，分别应用四个原型的保守经验。排除展示款和筛选时的人台后，剩 13 个设计、8 个人台的 140 例。每行都用同一批数据，旧开发中已见，不作工厂盲测。</p>
 <div className="dataTable"><table><thead><tr><th>经验来源</th><th>均差 mm</th><th>命中 / 420</th><th>三项全中</th><th>改动 / 变差</th></tr></thead><tbody><tr><td>无</td><td>28.39</td><td>114</td><td>3</td><td>—</td></tr>{hold.summary.map(x=><tr key={x.key}><td>{x.key}</td><td>{round(x.after)}</td><td>{x.hitsAfter}</td><td>{x.allAfter}</td><td>{x.applied} / {x.worse}</td></tr>)}</tbody></table></div>
 <hr/><div className="row"><h3>历史搜索 · 77 轮</h3><button className="secondary" aria-pressed={kept} onClick={()=>F(!kept)}>{kept?'显示全部':'只看保留的 8 轮'}</button></div>
 <p className="note">较早的 FreeSewing 合成实验。每轮开发、复测各 54 例，独立于当前任务。20 轮预设、57 轮追加，连续 50 轮无改进后停止。</p>
 <div className="archive">{D.history.map((h,i)=>({...h,no:i+1})).filter(h=>!kept||h.retain).reverse().map(h=><details key={h.no}><summary><span>#{h.no}　{h.name}</span><b className={h.retain?'green':''}>{h.retain?'保留':'淘汰'}</b></summary><p>{h.reason}</p><p>复测中位误差 {round(h.challenge_med)} mm · P90 {round(h.challenge_p90)} mm · 5 mm 内 {h.challenge_within5} / {h.challenge_n}</p></details>)}</div></>
}
export function Review({t,apply,clear,upload,truth}){
 let ref=t.reference?.target||t.target||truth
 const [v,V]=useState(ref.map(x=>round(x,3))),[err,E]=useState('')
 return <><p className="note">输入版师量得的袖山三项净尺寸。改动参照后会重算偏差，保留现有轮廓，运行 ECX 后才会产生新轮廓。</p>
 <div className="inputGrid three">{dims.map((d,i)=><label key={i}>{d} · mm<input type="number" min="0" step="0.1" value={v[i]} onChange={e=>V(v.map((x,j)=>i===j?e.target.value:x))}/></label>)}</div>
 <div className="row"><button className="secondary" onClick={upload}><Upload/>导入复核表或 DXF</button><button className="link" onClick={()=>saveFile(referenceTemplate(v),'袖山复核.csv','text/csv')}>下载复核表样例</button></div>
 {err&&<div className="error" role="alert">{err}</div>}
 <div className="row actions"><button className="quiet" onClick={clear}>恢复模板参照</button><button className="primary" onClick={()=>{try{apply({name:'版师复核',target:v.map(Number)})}catch(e){E(e.message)}}}>应用复核值</button></div></>
}
export function Rules({t,rules,put,notify,repeat}){
 const [name,N]=useState(getStyle(t.sid).title+' · V'+(t.active+1)),[hide,H]=useState(null)
 const saved=t.versions.length>0&&t.active>0&&t.versions[t.active].kept
 let rule,report,problem,raw,cross,mode
 if(saved)try{
  rule=learnRule(t.versions[0].cap,t.versions[t.active].cap)
  raw=testRule(t.sid,t.model,rule)
  let options=[{rule,report:raw,mode:'全量校正'}]
  const g=learnRule(t.versions[0].cap,t.versions[t.active].cap,'guard')
  options.push({rule:g,report:testRule(t.sid,t.model,g),mode:'仅相似轮廓'})
  for(let i=1;i<=t.active;i++){
   if(!t.versions[i].kept)continue
   const full=learnRule(t.versions[0].cap,t.versions[i].cap)
   for(let f of [.5,.25,.125,.0625]){
    const r={scaleX:1+f*(full.scaleX-1),scaleY:1+f*(full.scaleY-1),shape:full.shape.map(x=>x*f)}
    options.push({rule:r,report:testRule(t.sid,t.model,r),mode:'V'+(i+1)+' · '+f*100+'% 幅度'})
   }
  }
  ;({rule,report,mode}=options.filter(x=>x.report.ok).sort((a,b)=>a.report.after-b.report.after)[0]||options[0])
  cross=transferCheck(t.sid,t.model,rule,D.styles)
 }catch(e){problem=e.message}
 const same=r=>r.sid===t.sid&&r.m===t.model
 const set=(r,on)=>put(rules.map(x=>x.id===r.id?{...x,on}:on&&x.sid===r.sid&&x.m===r.m?{...x,on:false}:x))
 return <>
 <h3>把本次校正用于下一单</h3>
 {report?<><p className="note">从首稿与 V{t.active+1} 提取宽高比例和轮廓差，在同原型的另外 {report.n} 个人台上重放。只对本浏览器中的同款式、同方法生效。</p>
 <p className="note">直接套用的命中数为 {raw.hitsAfter} / 24，{raw.ok?'通过':'未通过'}。对比不同轮次、限幅和形状相似度后，选择 <b>{mode}</b>。这是筛选回放，非盲测。</p>
 <div className="ruleRun"><span>平均绝对差<strong>{round(report.before)} → {round(report.after)} mm</strong></span><span>±5 mm 内<strong>{report.hitsBefore} → {report.hitsAfter} / {report.n*3}</strong></span><span>退步 / 失败<strong>{report.worse} / {report.failed}</strong></span></div>
 <div className={'notice '+(report.ok?'ok':'')}>{report.ok?'通过回放，可由你启用。':'未通过回放，只允许留档，禁止自动套用。'} 均差须降低、命中数不减、无失败，任一人台均差不得恶化超过 5 mm。</div>
 <details><summary>跨款试用 · 其他三种原型　{cross.hitsBefore} → {cross.hitsAfter} / 9</summary>{cross.rows.map(x=><p key={x.id}>{x.id}　{round(x.before)} → {round(x.after)} mm　{x.failed?'失败':x.applied?'尝试调整':'沿用原稿'}</p>)}<p>仅作比较。不会跨款自动套用。</p></details>
 <div className="row formRow"><input aria-label="经验名称" value={name} maxLength={38} onChange={e=>N(e.target.value)}/><button className="primary" disabled={!name.trim()} onClick={()=>{
 let r={id:uid(),source:t.id,sid:t.sid,m:t.model,name:name.trim(),mode,rule,report,on:report.ok}
 put([r,...rules.map(x=>report.ok&&same(x)?{...x,on:false}:x)].slice(0,45));notify(report.ok?'经验已启用，可新建同款试用':'只留档，不会套用')
 }}>{report.ok?'保存并启用':'保留试验记录'}</button></div></>:<p className="note">{problem||'先运行自进化，选中一轮有改善的结果，即可检验能否复用。'}</p>}
 <hr/><h3>本机经验库 · {rules.length}</h3><p className="note">同一个款式与方法只启用一条经验。停用后下一单将回到初始算法，已保存的任务保持原样。</p>
 {!rules.length&&<p className="empty">还没有保存的经验</p>}
 {rules.map(r=><div className="row ruleItem" key={r.id}><div><b>{r.name}</b><small>{r.sid} · {methods[r.m]} · {r.mode} · {r.on?'已启用':r.report.ok?'已停用':'未通过'}</small></div><div className="flex">{r.on&&<button className="link" onClick={()=>repeat(r)}>新建同款试用</button>}{r.report.ok&&<button className="secondary" onClick={()=>set(r,!r.on)}>{r.on?'停用':'启用'}</button>}<Icon label="移除经验" onClick={()=>{if(hide!==r.id){H(r.id);notify('再次点击移除这条经验');return}put(rules.filter(x=>x.id!==r.id))}}><Trash2/></Icon></div></div>)}</>
}
export function Candidates({t,select}){
 let s=getStyle(t.sid),rows=methods.map((m,i)=>{try{let d=predict(s,t.inputs,i);return {m,i,d,e:mae(d.values,t.target)}}catch(error){return {m,i,error:error.message}}}).sort((a,b)=>(a.e??1e6)-(b.e??1e6))
 return <><p className="note">同一份衣身输入，按当前参照从小到大排列。这里使用了参照筛选结果，属于同款复核。</p>
 {rows.map(({m,i,d,e,error})=><div className="row opt" key={m}><div><b>{m}</b><small>{error||(d.values.map(x=>round(x,1)).join(' / ')+' mm　·　'+hits(d.values,t.target)+' 项达标')}</small></div><div className="flex">{d&&<b>{round(e)} mm</b>}<button className="secondary" disabled={!!error} onClick={()=>select(i,d)}>对比</button></div></div>)}
 <p className="note">数值顺序为底宽、袖山高、弧长。均值与岭回归用公开训练折系数实时计算。其余三种用已封存的跨来源预测，按袖窿总长联动。所有方法均在浏览器中完成整片重建。</p></>
}
