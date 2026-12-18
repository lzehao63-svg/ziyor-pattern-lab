import {VisualOpen} from './VisualOpen.jsx'
import {useState as use,useMemo,useEffect,useRef} from 'react'
import {ArrowLeft,ChevronLeft,ChevronRight,ChevronDown,Layers,Pause,Play,Download,FileDown,Maximize2,RotateCcw,FileCheck2,X,SlidersHorizontal,Info} from 'lucide-react'
import {saveFile} from './model.js'
import {apparel,readApparel} from './exchange.js'
import {Dialog} from './panels.jsx'
import {ExchangePanel} from './ExchangePanel.jsx'

const pct=(n,t)=>t?(100*n/t).toFixed(1)+'%':'—',fix=x=>x==null?'—':Number(x).toFixed(2)
const rate=s=>s.ok+'/'+s.n,delta=(a,b)=>Math.abs(a-b)<.005?'持平':(a>b?'+':'−')+fix(Math.abs(a-b))
const resultAt=(v,i)=>v.results[v.rounds[i].result]
const num=n=>String(n).padStart(2,'0')
const titles={vision:'看图拆片',openvision:'开源识图',factory:'工厂跨款',structure:'分片预测',feedback:'同款修正',open:'开源跨款'}
function csv(name,rows){
 const q=v=>'"'+String(v??'').replaceAll('"','""')+'"'
 saveFile('\uFEFF'+rows.map(row=>row.map(q).join(',')).join('\r\n'),name+'.csv','text/csv;charset=utf-8')
}
const refTitle=mode=>mode==='open'?'开源原版':'工厂原版'
async function loadReport(){
 const content=window.__wholePack||await fetch('./whole-data.json?v=31').then(r=>{if(!r.ok)throw Error('数据请求失败');return r.json()})
 const bytes=Uint8Array.from(atob(content),c=>c.charCodeAt(0))
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Response(stream).json()
}
function recipe(db,item,i){
 const r=resultAt(item,i)
 const ps=r.parts||db.bank[r.donor].map((p,k)=>({...p,pts:p.pts.map(([x,y])=>[x*r.scale[k][0],y*r.scale[k][1]])}))
 return ps.map((p,j)=>({...p,on_fold:p.fold===true,key:'panel.'+(p.roleDetail||p.role||'net')+'_'+(j+1)}))
}
function coords(part,turn=0){
 if(!part)return null
 const xy=part.pts.map(([x,y])=>turn===1?[-y,x]:turn===2?[-x,-y]:turn===3?[y,-x]:[x,y])
 const x=xy.map(t=>t[0]),y=xy.map(t=>t[1]),l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y)
 return {d:'M'+xy.map(([x,y])=>(x-(l+r)/2).toFixed(2)+','+(y-(t+b)/2).toFixed(2)).join('L')+'Z',w:r-l,h:b-t}
}
function entries(db,item,i){
 const ref=db.bank[item.id],pred=recipe(db,item,i),before=recipe(db,item,Math.max(0,i-1)),pairs=resultAt(item,i).pairs,prior=resultAt(item,Math.max(i-1,0)).pairs
 return pairs.map((row,k)=>{
  const a=ref[row.r],b=pred[row.p],last=prior.find(o=>o.r===row.r&&row.r>=0&&o.p>=0)
  const old=i&&last?coords(before[last.p],last.rot):null
  const src=coords(a),dst=coords(b,row.rot)
  const name=(a||b).name
  const dims=[src,dst,old].filter(Boolean)
  return {...row,k,a,b,src,dst,name,old,was:last?.d,w0:Math.max(...dims.map(v=>v.w)),h0:Math.max(...dims.map(v=>v.h))}
 })
}
const flag=x=>x.p<0?'漏片':x.r<0?'多片':x.ok?'达标':!x.valid?'自交待核':!x.geo?'轮廓超差':!x.qty?'裁数待核':'细类不符'
const reason=x=>x.p<0?'生成稿缺少这个原版块':x.r<0?'生成稿新增了未配对的版块':[!x.geo&&'轮廓或宽高超差',!x.detail&&'片型细类不同',!x.qty&&'裁数缺失或不符',!x.valid&&'净线自交待核'].filter(Boolean).join(' · ')||'通过几何、细类和裁数核验'
function Sheet({all,selected,choose,mode,ghost,split}){
 const canvas=useRef(),[aspect,A]=use(1.5)
 useEffect(()=>{let obs=new ResizeObserver(([r])=>A(Math.max(.58,r.contentRect.width/Math.max(150,r.contentRect.height))));obs.observe(canvas.current);return()=>obs.disconnect()},[])
 const pieces=selected?[selected]:all
 const layout=useMemo(()=>{
  let best=null
  const rows=pieces.map(v=>({...v,box:Math.max(220,(split?v.w0*2+55:v.w0)+50),tall:v.h0+105})).sort((a,b)=>b.tall-a.tall||a.k-b.k)
  const total=rows.reduce((s,v)=>s+v.box,0),max=Math.max(...rows.map(v=>v.box))
  for(let j=0;j<=34;j++){
   let x=0,y=0,h=0,right=0,points=[],lim=max+(total-max)*j/34
   for(const v of rows){
    if(x&&x+v.box>lim+.01){x=0;y+=h;h=0}
    points.push({...v,x:x+v.box/2,y:y+v.h0/2+22})
    x+=v.box;right=Math.max(x,right);h=Math.max(v.tall,h)
   }
   let score=Math.max(right/aspect,y+h)
   if(!best||score<best.score)best={score,points,w:right,h:y+h}
  }
  return best
 },[pieces,split,aspect])
 const shape=(p,cls,tx)=>p?<path className={cls} d={p.d} transform={'translate('+tx+',0)'} vectorEffect="non-scaling-stroke"/>:null
 return <div className="wbCanvas" ref={canvas}><svg viewBox={[-8,-8,layout.w+16,layout.h+16].join(' ')} role="group" aria-label="整套版片净线对比" data-pieces={layout.points.length}>
 {layout.points.map(v=>{
   const offset=split?(v.w0+55)/2:0
   const title=num(v.k+1)+' '+v.name+' · '+flag(v)
   return <g key={v.k} transform={'translate('+v.x+' '+v.y+')'} tabIndex={0} role="button" aria-label={title} onClick={()=>choose(selected?null:v.k)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(selected?null:v.k)}}}>
    <title>{title}</title><rect x={-v.box/2+4} y={-v.h0/2-16} width={v.box-8} height={v.tall-14} rx="14"/>
    {shape(v.dst,'wbGen',offset)}{shape(v.src,'wbRef',-offset)}{ghost&&shape(v.old,'wbPrior',offset)}
    <text y={v.h0/2+49} textAnchor="middle" fontSize={Math.min(34,layout.score*.038,v.box/(v.name.length+4))} fill={v.p<0?'#a45411':v.r<0?'#195be8':'#2d4863'}>{num(v.k+1)} {v.name}</text>
   </g>
 })}
 </svg></div>
}
function Stats({s,s0,feedback}){
 return <div className="wbStats">
 <div><span>整款通过</span><b>{s.all} / {s.count}</b><small>{feedback?'已使用原版反馈':pct(s.all,s.count)+' · 目标 90%'}</small></div>
 <div><span>严格命中</span><b>{pct(s.ok,s.n)}</b><small>{s.ok} / {s.n} 片</small></div>
 <div><span>配对版块</span><b>{s.match} / {s.ref}</b><small>首轮 {s0.match} 片</small></div>
 <div><span>漏片 / 多片</span><b>{s.missing} / {s.extra}</b><small>首轮 {s0.missing} / {s0.extra}</small></div>
 <div><span>配对片平均最大偏差</span><b>{fix(s.mean)} <i>mm</i></b><small>首轮 {fix(s0.mean)} mm</small></div>
 </div>
}
function Trend({data,i,pick,wide}){
 const vals=data.map(x=>x.mean),lo=Math.min(...vals),hi=Math.max(...vals),w=wide?1000:340,h=wide?130:60
 const x=k=>10+(w-20)*k/(vals.length-1),y=v=>8+(h-16)*(hi-v)/(hi-lo||1)
 const d='M'+vals.map((v,j)=>x(j)+' '+y(v)).join(' L')
 return <div className="wbTrend" title="全组已配对片的平均最大偏差，单位毫米。点击选择轮次" onClick={e=>{let r=e.currentTarget.getBoundingClientRect();pick(Math.min(vals.length-1,Math.max(0,Math.round(((e.clientX-r.left)/r.width*w-10)/(w-20)*(vals.length-1)))))}}>
 <svg viewBox={'0 0 '+w+' '+h} preserveAspectRatio="none" aria-hidden="true"><path d={d+' L'+x(vals.length-1)+' '+h+' L10 '+h+' Z'} fill="#e7f0ff"/><path d={d} stroke="#195be8" strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none"/><path d={'M'+x(i)+' 0v'+h} stroke="#4576bc" strokeDasharray="3 3"/><circle cx={x(i)} cy={y(vals[i])} r="4" fill="#195be8" stroke="white"/></svg></div>
}
function roundCSV(db){
 let out=[['轮次','样本','方法','决策','内层损失或同款偏差','配对数','漏片','多片','严格命中','分母','整款通过数','已配对片平均最大偏差mm']]
 db.summary.forEach((s,j)=>{
  out.push([j+1,'全组','','','',s.match,s.missing,s.extra,s.ok,s.n,s.all,s.mean])
  for(let id of db.ids||[]){
   let v=db.items[id],z=resultAt(v,j).stats,row=v.rounds[j]
   out.push([j+1,id,row.label,row.keep?'保留':'沿用',row.val,z.match,z.missing,z.extra,z.ok,z.n,z.all,z.match?z.dsum/z.match:''])
  }
 })
 csv(titles[db.mode]+'逐轮实测',out)
}
function detailsCSV(all,name){
 csv(name+'_逐片差异',[['序号','原版','生成稿','原裁数','生成裁数','配对转角度','宽差mm','高差mm','双向最大偏差mm','上轮偏差mm','状态','备注'],...all.map(v=>[v.k+1,v.a?.name,v.b?.name,v.a?.qty,v.b?.qty,v.rot!=null?v.rot*90:'',v.w,v.h,v.d,v.was,flag(v),reason(v)])])
}
function Diagnosis({all}){
 const miss=all.filter(x=>x.p<0),extra=all.filter(x=>x.r<0),paired=all.filter(x=>x.r>=0&&x.p>=0)
 const names=arr=>arr.map(x=>num(x.k+1)+' '+x.name).join('、')||'无'
 const worst=paired.slice().sort((a,b)=>b.d-a.d).slice(0,3)
 return <details><summary>本款差异分析 · {miss.length} 片缺失，{extra.length} 片多出</summary><div className="wbWhy">
 <p><b>漏片</b>　{names(miss)}</p><p><b>多片</b>　{names(extra)}</p>
 <p><b>偏差最大的配对</b>　{worst.map(x=>x.a.name+' ↔ '+x.b.name+'　'+fix(x.d)+' mm').join('、')||'无'}</p>
 <p><b>配对核对</b>　{paired.length} 对中，{paired.filter(x=>!x.geo).length} 对轮廓或宽高超差，{paired.filter(x=>!x.detail).length} 对细类不同，{paired.filter(x=>!x.qty).length} 对裁数缺失或不同，{paired.filter(x=>!x.valid).length} 对含自交线。各项可能重叠。</p>
 <p>{miss.length||extra.length?'先核对连裁和分裁、折叠、面里层与辅片，再决定是否重画。':'先核对裁数和方向，再复量轮廓与配缝。'}这些是待复核项，工艺原因需由版师确认。</p></div></details>
}
const mark=x=>x?fix(x.w)+' × '+fix(x.h):'—'
function Detail({v,mode}){
 return <div className="wbDetail">
 <h3>{num(v.k+1)}　{v.name}</h3>{v.b?.base&&<small>{v.b.derived?'工艺假设 · ':''}{v.b.base==='规格推导'?v.b.base:'借版来源　'+v.b.base+' · '+num(v.b.baseIndex+1)}</small>}
 <div className="wbDims"><span>{refTitle(mode)}　{v.a?.name||'无'}</span><b>{mark(v.src)}</b><span>生成稿　{v.b?.name||'无'}</span><b>{mark(v.dst)}</b>
 <span>原裁数 / 生成裁数</span><b>{v.a?.qty||'—'} / {v.b?.qty||'—'}</b>
 <span>最大偏差</span><b>{fix(v.d)} mm</b>
 {v.d!=null&&v.was!=null&&<><span>相对上轮</span><b>{delta(v.d,v.was)} mm</b></>}
 </div><p>{reason(v)}{v.rot?' · 测量转正 '+v.rot*90+'°':''}</p></div>
}
function Rules({mode,db}){
 return <div className="wbRules">
 <h3>怎样判定一款通过</h3>
 <p>净样按外接框居中，仅允许按 90° 旋转，不镜像、不缩放。同部件一对一匹配。原折线加密到每段不超过 3 mm，量双向点到对侧轮廓的最大距离。该距离、外接宽差和高差都在 5 mm 内，且两片无自交、部件细类一致、裁数明确相同，才计严格命中。</p>
 <p>分母为原版全部版块加多出的版块。漏片和多片都不得分。全片达标才算整款通过。平均最大偏差只统计配对片，配对集合可能变化，需同时查看漏片和多片。5 mm 为实验阈值，未验证刀口、缝份、配缝、放码、试缝或返工工时。</p>
 <h3>{titles[mode]}怎样计算</h3>
 {mode==='vision'?<><p>6 张人工定位正背图与 4 张待核照片分组。品类、领型、袖型、裤袢等只评适用项。参照来自独立目读，未经工厂签字。开发时已见过错例。局部线条和分区复核是针对已知易错处增加的实验。图像模型权重冻结。</p>
 <p>同类配对按前、后、袖、袋等大类一对一计数。细类再要求具体片型和裁数一致。两者各用匹配数除以工厂片数与预测片数之和减各自匹配数。总数相同可能配错，同类也不代表同一工艺。严格几何通过率仍按上面的原口径。</p>
 <p>图像编码器、两种视觉语言模型与线条检测组合识别。检索使用 DINOv2 等四种视觉向量。SewFormer 发现跨品类误报，未用于出片。工艺规则推断辅片，独立量位表约束纸样。正背图排除目标，只用其余五款与开源库，内部再留一款，待核照片使用其余九款及开源库。最终按内部漏多片、细类、尺寸和识图损失选方案。所有候选含退步都可回放。</p></>:<p>{mode==='structure'?'独立的 12 组部件清单试验。每次隐藏目标款，按部件出现频率与规格距离从多款借片。仅用内层漏片、多片与配对尺寸损失选方案。和单模板跨款实验分开起跑，两个末轮都保留。工厂样本含 3 款缺尺寸外套。':mode==='feedback'?'三款早期封存试稿，按既定一对一关系匹配。原版宽高和局部轮廓用于反馈，试算修改后同时核对最大距离、平均距离和宽高差。未配对的裁片保留在分母。该批和工作台单款袖山实验起点不同。':'先在训练库里检索近似款，再试分部位改尺、多款结构投票、岭回归和参数变异。对训练库再次留出，用宽高、面积尺度、细类和缺多片等合成损失选参，下降才保留。每个外层样本独立选参，先封存再评分。训练内层改善时，留出结果可能退步。'}</p>}
 <p>{mode==='open'?'FreeSewing 4.10.2 程序生成 22 个设计，每设计 6 个人台。每次排除同一设计和同一人台，两种共享领片的衬衫共同留出。人台尺寸和公开工艺标签为输入，同源程序结果仅用于研究。':'历史开发样本已见，不能替代新款盲测。工厂原图按公制暂作毫米，保留重名片序号和净线自交告警。'}{mode==='factory'?'每次排除目标款，候选库含其余历史款和开源纸样。7 款有尺寸单，3 款外套仅按品类试算。开源人台与成衣规格量法不同。':''}</p>
 {db.lock&&<p>记录指纹　{db.lock.slice(0,20)}</p>}
 <a className="link" href={window.__wholePack?'../公开演示/WHOLE-NOTICE.txt':'./WHOLE-NOTICE.txt'} target="_blank" rel="noreferrer">开源纸样来源与许可</a></div>
}
const visValue=x=>x===1?'有':x===0?'无':x??'—'
function visionCSV(db){
 const csvs=[['组别','轮次','方法','识图命中','识图项','整图全对款','同类配对','同类并集','细类和裁数命中','细类并集','漏','多','严格命中','严格分母','整款通过','款数','配对平均最大偏差mm']]
 db.summary.forEach((x,i)=>{for(const [g,s] of [['正背技术图',x.draw],['待核照片',x.photo],['全部',x]])csvs.push([g,i+1,db.methods[i][0],s.visual,s.fields,s.imageOK,s.match,s.n,s.fine,s.fineN,s.missing,s.extra,s.ok,s.n,s.all,s.count,s.mean])})
 csv('看图拆片逐轮验证',csvs)
}
function VisionStats({s}){
 return <div className="wbStats vrStats">
 <div><span>整款 DXF 通过</span><b>{s.all} / {s.count}</b><small>目标 90%</small></div>
 <div><span>看图识别</span><b>{pct(s.visual,s.fields)}</b><small>{s.visual}/{s.fields} 项 · {s.imageOK} 款全对</small></div>
 <div><span>同类拆片</span><b>{pct(s.match,s.n)}</b><small>{s.match}/{s.n} · {s.planOK} 款全对</small></div>
 <div><span>细类及裁数</span><b>{pct(s.fine,s.fineN)}</b><small>{s.fine}/{s.fineN} · {s.fineAll} 款全对</small></div>
 <div><span>净样严格命中</span><b>{pct(s.ok,s.n)}</b><small>{rate(s)} 片 · 5 mm 内</small></div>
 <div><span>漏片 / 多片</span><b>{s.missing} / {s.extra}</b><small>原版共 {s.ref} 片</small></div>
 </div>
}
function VisionRibbon({db,i,array,pick}){
 const t=array[i],a=array[i-1]
 return <div className="vrRibbon"><div role="group" aria-label="切换方案">{db.methods.map(([name,why],j)=><button key={j} title={name+' · '+why} aria-label={'第 '+(j+1)+' 轮 '+name} aria-pressed={i===j} onClick={()=>pick(j)}>{num(j+1)}</button>)}</div>
 <span key={i}><b>{db.methods[i][0]}</b>　{a?'较上轮　识图 '+(t.visual-a.visual>0?'+':'')+(t.visual-a.visual)+' 项　漏多片 '+(t.missing+t.extra-a.missing-a.extra>0?'+':'')+(t.missing+t.extra-a.missing-a.extra)+' 片　严格命中 '+(t.ok-a.ok>0?'+':'')+(t.ok-a.ok)+' 片':'首轮基线 · 仅评估已定位的款式图'}</span></div>
}
function InputDrawing({item,out,db,id,i,expand}){
 const truth=item.reference,src=i?resultAt(item,i-1).attr:null
 return <div className="wbPaper vrInput">
 <div className="row"><h3>款式图</h3><button className="link" onClick={expand}><Maximize2/>放大</button></div>
 <button className="vrImage" key={id} aria-label="放大输入图" onClick={expand}><img src={item.image} alt={id+' 款式图'}/></button>
 <div className="row"><h3>识别结果</h3><b>{out.stats.visual} / {out.stats.fields} 项</b></div>
 <div className="vrAttrs" key={id+'_'+i}><strong>部位</strong><strong>上轮</strong><strong>本轮</strong><strong>目读</strong>
 {Object.entries(truth).map(([k,x])=><div key={k} style={{display:'contents'}}><span>{db.attrNames[k]}</span><span>{visValue(src?.[k])}</span><b className={out.attr[k]===x?'pass':'vrWarn'}>{visValue(out.attr[k])}</b><span>{visValue(x)}</span></div>)}</div>
 <small>{item.tech?'已定位正背图 · 目读标签待版师确认':'单面照 · 图片与款号对应待核'}</small>
 <div className="vrRoles"><h3>拆片清单　预测 / 工厂</h3>
 {Object.entries(db.roleNames).map(([k,label])=>{const a=out.parts.filter(p=>p.role===k).length,b=db.bank[id].filter(p=>p.role===k).length;return a+b?<span className={a===b?'':'vrWarn'} key={k}>{label} {a}/{b}</span>:null})}</div></div>
}
function VisionRows({db,i,array,pick,aggregate}){
 const curr=array[i]
 return <><div className="wbInsight"><strong>第 {i+1} 轮</strong>
 <span>识图正确 {curr.visual}/{curr.fields} 项 · 同类配上 {curr.match}/{curr.n} 片</span>
 <span>片数相同 {curr.pieceCountOK}/{curr.count} 款 · 细类和裁数全对 {curr.fineAll}/{curr.count} 款 · 整款净样达标 {curr.all}/{curr.count} 款</span></div>
 <div className="wbTables vrTable"><details open><summary>每轮效果 · 点击轮次切换</summary><div><table><thead><tr><th>方法</th><th>看图识别</th><th>整图全对</th><th>同类拆片</th><th>细类及裁数</th><th>漏 / 多</th><th>严格命中</th><th>配对均差 mm</th><th>整款</th></tr></thead>
 <tbody>{array.map((r,j)=><tr key={j} className={i===j?'wbSelected':''}>
 <td><button className="link" onClick={e=>{pick(j);e.currentTarget.closest('.wbRoot').scrollTo({top:0})}}>{num(j+1)}　{db.methods[j][0]}</button></td>
 <td>{r.visual}/{r.fields}</td><td>{r.imageOK}/{r.count}</td><td>{pct(r.match,r.n)}</td><td>{pct(r.fine,r.fineN)}</td>
 <td>{r.missing} / {r.extra}</td><td>{rate(r)}</td><td>{fix(r.mean)}</td><td>{r.all}/{r.count}</td></tr>)}</tbody></table></div></details></div>
 <div className="wbInsight"><strong>历史开发回测</strong><span>看过错例后增加了局部规则。按片型大类配上仍可能用错部件，细类、裁数和净样另计。这里只回放本机实测结果。{aggregate?'公开版隐藏工厂图纸与款号。':''}</span></div></>
}

function Run({db}){
 const {mode,ids,summary}=db, vision=mode==='vision',feedback=mode==='feedback',last=summary.length-1,aggregate=!ids
 const [i,I]=use(last),[id,K]=use(ids?.[0]),[sel,S]=use(null),[prior,P]=use(false),[split,B]=use(false),[play,R]=use(false),[filter,F]=use('all'),[modal,M]=use(''),[stepOnly,H]=use(false),[bad,E]=use(''),[subset,A]=use(vision?'draw':'all')
 const item=db.items?.[id],row=item?.rounds[i],out=item&&resultAt(item,i)
 const current=summary[i],s0=summary[0],sum=current[subset]||current
 const all=useMemo(()=>item?entries(db,item,i):[],[db,id,i]),v=all[sel]
 const oldIdx=item&&i?item.rounds[i-1].result:null
 const array=summary.map(s=>s[subset]||s)
 const restricted=ids?.filter(k=>subset==='all'||(vision?db.items[k].tech===(subset==='draw'):(Object.keys(db.items[k].values||{}).length>0)===(subset==='sized')))
 const next=(k,step)=>{let j=k+step;while(stepOnly&&item&&j>=0&&j<=last&&item.rounds[j].result===item.rounds[k].result)j+=step;return j}
 const pick=x=>{I(x);R(false);E('');if(v?.r<0)S(null)}
 const select=k=>{K(k);S(null);F('all');R(false);E('')}
 useEffect(()=>{if(!play)return;let j=next(i,1);if(j>last){R(false);return}const timer=setTimeout(()=>{I(j);if(v?.r<0)S(null)},stepOnly||feedback?1250:740);return()=>clearTimeout(timer)},[play,i,stepOnly])
 useEffect(()=>{const key=e=>{if(modal||['INPUT','SELECT'].includes(e.target.tagName))return;if(e.key==='Escape'){S(null);R(false)}}
 window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[modal])
 const show=m=>{R(false);M(m)}
 const file=mode+'_'+(id||mode)+'_R'+(i+1)
 function download(){
  try{
   let ps=recipe(db,item,i);const text=apparel(ps,file)
   if(readApparel(text).parts.length!==ps.length)throw Error('片数回读不一致')
   saveFile(text,file+'_NET.dxf','application/dxf');E('已回读 '+ps.length+' 片净轮廓 · 无缝份、内线与放码')
  }catch(e){E(e.message)}
 }
 const ordinals=all.filter(x=>filter==='all'||(filter==='unmatched'?x.r<0||x.p<0:filter==='strict'?x.ok:!x.ok&&x.r>=0&&x.p>=0))
 const by=(k)=>{const v=db.items[k];return resultAt(v,i).stats}
 const pp=next(i,-1),nn=next(i,1),prevLoss=item&&i?item.rounds[item.rounds[i-1].champ].val:0
 const timeline=<div className="wbTrack">
 <div className="row"><h3>第 {i+1} / {last+1} 轮</h3><div className="flex"><button className="icon" aria-label="上一轮" disabled={pp<0} onClick={()=>pick(pp)}><ChevronLeft/></button>
 <button className="quiet" onClick={()=>{if(!play&&nn>last){I(0);S(null)}R(!play)}}>{play?<Pause/>:<Play/>}{play?'暂停':'回放'}</button><button className="icon" aria-label="下一轮" disabled={nn>last} onClick={()=>pick(nn)}><ChevronRight/></button></div></div>
 <div className="row"><small>全组配对片平均最大偏差</small><b>{fix(sum.mean)} mm</b></div>
 <Trend data={array} i={i} wide={aggregate} pick={pick}/>
 <input type="range" min="1" max={last+1} aria-label="查看轮次" value={i+1} onChange={e=>pick(+e.target.value-1)}/>
 <div className="row wbEnds"><button onClick={()=>pick(0)}>首轮</button>{item&&<label><input type="checkbox" checked={stepOnly} onChange={e=>H(e.target.checked)}/>仅跳转到出图变化轮</label>}<button onClick={()=>pick(last)}>末轮</button></div>
 {vision?<div className="wbDecision" aria-live="polite"><b>{db.methods[i][0]}</b><span>{row?(i===last?'采用第 '+(row.champ+1)+' 轮':row.keep?'内层领先':'试验记录'):'工厂匿名汇总'}</span>
 <p>{db.methods[i][1]} {row&&<>内层损失 {row.val.toFixed(3)}{i>0&&oldIdx===row.result?' · 本款结果沿用':''}</>}</p></div>:row?<div className="wbDecision"  aria-live="polite"><b>{row.label}</b> <span className={row.keep?'pass':''}>{!i?'起点':row.keep?'保留':'沿用第 '+(row.champ+1)+' 轮'}</span>
 {feedback?<p>{row.note}{i?' '+row.tried+' 次尝试，更新 '+row.updates+' 片。':''}</p>:<p>{i?'训练复核损失 '+prevLoss.toFixed(4)+' → '+row.val.toFixed(4)+(row.keep?'，下降。':'，未改善。'):mode==='structure'?'从近似款整版开始。':'仅从开源库选取相近款式。'}{i>0&&oldIdx===row.result?'本款出图未变。':''}当前借版 {out.donor}</p>}</div>:<p className="wbDisclaimer">公开页仅显示匿名汇总。版片和修改记录在内部工作台查看。</p>}
 </div>
 return <>
 <div className="wbToolbar row"><div className="flex">
 {vision?<select aria-label="样本分组" value={subset} onChange={e=>{const k=e.target.value;A(k);if(item)select(ids.find(key=>k==='all'||db.items[key].tech===(k==='draw')))}}><option value="draw">正背技术图 · 6 款</option><option value="photo">待核单面照 · 4 款</option><option value="all">全部 · 10 款</option></select>:mode==='factory'?<select aria-label="样本分组" value={subset} onChange={e=>{const k=e.target.value;A(k);if(item)select(ids.find(key=>k==='all'||!!Object.keys(db.items[key].values).length===(k==='sized')))}}><option value="all">全部 10 款</option><option value="sized">有尺寸单的 7 款</option><option value="category">仅品类的 3 款</option></select>:<strong>{mode==='structure'?'10 款 · 多款借片':feedback?'3 款旧首稿 · 已用原版反馈':'22 个设计 · 132 套人台样本'}</strong>}
 <small>{vision?'已见样本 · 整款未达 90%':feedback?'不计入跨款':'历史回测 · '+(sum.all/sum.count>=.9?'达到研究阈值':'未达 90%')}</small></div>
 <div className="flex"><button onClick={()=>show('rules')}><Info/>评测口径</button><button onClick={()=>vision?visionCSV(db):roundCSV(db)}><FileDown/>全组记录</button></div></div>
 {vision?<VisionStats s={sum}/>:<Stats s={sum} s0={s0[subset]||s0} feedback={feedback}/>}
 {vision&&<VisionRibbon {...{i,array,db,pick}}/>}
 {aggregate?<div className={'wbAggregate '+(vision?'vrPublic':'')}>{timeline}</div>:<div className={vision?'wbBody vrBody':'wbBody'}>
 {vision&&<InputDrawing {...{item,out,db,id,i}} expand={()=>show('input')}/>}
 <div className="wbPaper">
 <div className="row wbHead"><div className="flex"><select value={id} aria-label="选择整款样本" onChange={e=>select(e.target.value)}>{restricted.map(k=><option key={k} value={k}>{k}　{db.items[k].group}</option>)}</select>
 <button className="link" onClick={()=>show('input')}>{vision?'单款输入':'原始输入'}</button></div>
 <div className="flex"><button onClick={()=>detailsCSV(all,file)}><FileDown/>逐片差异</button>
 <button className="secondary" onClick={()=>show('edit')}><FileCheck2/>试改</button><button className="primary" onClick={download}><Download/>本轮 DXF</button></div></div>
 <div className="wbLegend row"><div className="flex"><span className="wbOrange">{refTitle(mode)} {out.stats.ref}</span><span className="wbBlue">生成稿 {out.stats.pred}</span><label><input type="checkbox" checked={prior} onChange={e=>P(e.target.checked)}/>上一轮</label></div><div className="flex">
 {v&&<button className="link" onClick={()=>S(null)}><RotateCcw/>整款</button>}
 <button className="wbMode" aria-pressed={split} onClick={()=>B(!split)}>{split?'切回叠图':'并排对照'}</button></div></div>
 <Sheet all={all} selected={v} choose={k=>{S(k);R(false)}} mode={mode} ghost={i>0&&prior} split={split}/>
 <div className="row wbUnder"><span>{bad||(!Object.keys(item.values).length?(vision?'缺尺寸单 · 照片对应待核':'缺尺寸单 · 仅按品类试算'):v?reason(v):'点选裁片放大 · 只比净线 · 勿直接裁剪')}</span><b>漏 {out.stats.missing}　多 {out.stats.extra}　命中 {rate(out.stats)}</b></div>
 </div>
 <div className="wbRight">{timeline}
 {v?<div><div className="wbListHead row"><h3>单片复核 · mm</h3><button className="link" onClick={()=>S(null)}>返回清单</button></div><Detail v={v} mode={mode}/></div>:<>
 <div className="wbListHead row"><h3>逐片偏差 · mm</h3><select aria-label="筛选版片" value={filter} onChange={e=>F(e.target.value)}><option value="all">全部 {all.length}</option><option value="unmatched">漏片与多片</option><option value="bad">配对未达标</option><option value="strict">严格命中</option></select></div>
 <div className="wbList">{ordinals.map(x=><button key={x.k} onClick={()=>{S(x.k);R(false)}}><small>{num(x.k+1)}</small><span>{x.name}</span><b>{fix(x.d)}</b><em className={x.ok?'pass':''}>{flag(x)}</em></button>)}{!ordinals.length&&<p>本轮没有符合条件的版片</p>}</div></>}
 </div></div>}
 {vision?<VisionRows {...{i,array,db,pick,aggregate}}/>:<div className="wbInsight"><strong>{feedback?'同款复修':'当前结构的上限'}</strong><span>{feedback?'已用原版修正轮廓，仍保留 '+sum.missing+' 个漏片。未计入跨款。':'若所有已配对片都达标，严格命中率最高为 '+pct(sum.match,sum.n)+'。当前漏 '+sum.missing+' 片、多 '+sum.extra+' 片。'}</span><span>{i>0?'相对上一轮，配对均差 '+delta(sum.mean,array[i-1].mean)+(Math.abs(sum.mean-array[i-1].mean)<.005?'':' mm')+'，命中 '+sum.ok+' / '+sum.n+' 片。':'当前为起始轮。'}</span></div>}
 <div className="wbTables">
 {item&&<Diagnosis all={all}/>}
 {item&&<details><summary>各款结果 · 第 {i+1} 轮</summary><div><table><thead><tr><th>款式</th><th>原版 / 生成</th><th>漏 / 多</th><th>几何命中</th><th>严格命中</th><th>配对均差 mm</th><th>最大偏差 mm</th></tr></thead><tbody>{restricted.map(k=>{let t=by(k);return <tr key={k}><td><button className="link" onClick={e=>{select(k);e.currentTarget.closest('.wbRoot').scrollTo({top:0})}}>{k}</button></td><td>{t.ref} / {t.pred}</td><td>{t.missing} / {t.extra}</td><td>{t.geo} / {t.n}</td><td>{rate(t)}</td><td>{t.match?fix(t.dsum/t.match):'—'}</td><td>{fix(t.worst)}</td></tr>})}</tbody></table></div></details>}
 {!vision&&<details open={aggregate||undefined}><summary>逐轮记录 · {summary.length} 轮</summary><div><table><thead><tr><th>轮次</th>{item&&<th>本款试验</th>}<th>配对</th><th>漏 / 多</th><th>严格命中</th><th>配对均差 mm</th><th>整款通过</th></tr></thead><tbody>{array.map((t,j)=><tr key={j} className={j===i?'wbSelected':''}><td><button className="link" onClick={e=>{pick(j);e.currentTarget.closest('.wbRoot').scrollTo({top:0})}}>第 {j+1} 轮</button></td>{item&&<td>{item.rounds[j].label} · {item.rounds[j].keep?'保留':'淘汰'}</td>}<td>{t.match}</td><td>{t.missing} / {t.extra}</td><td>{rate(t)}</td><td>{fix(t.mean)}</td><td>{t.all} / {t.count}</td></tr>)}</tbody></table></div></details>}
 </div>
 {modal&&<Dialog title={{rules:'评测口径',input:id+' · 输入与生成',edit:'本轮净轮廓 · 试改与回读'}[modal]} close={()=>M('')} wide={modal==='edit'||(vision&&modal==='input')}>
 {modal==='rules'&&<Rules mode={mode} db={db}/>}
 {modal==='edit'&&<ExchangePanel parts={recipe(db,item,i)} fileName={file}/>}
 {modal==='input'&&<div className="wbRules">{vision&&<><img alt="输入图" className="vrLarge" src={item.image}/><p>上图为本次模型接收的图像。尺寸表独立参与生成，不参与识图打分。{item.tech?'技术图为人工定位后的正背视图。':'照片与款号对应关系待核。'}</p></>}<h3>{item.source||(feedback?'旧首稿输入':'开源人台规格')} · mm</h3><p>{item.note||(feedback?'已有三款首稿的工艺单量值。':'输入取自公开人台及设计说明。')} {!vision&&item.tags?.join(' · ')}</p>
 <div className="wbDims">{Object.entries({chest:'胸围',waist:'腰围',length:'前衣长或裤外长',sleeve:'袖长',thigh:'裆底平宽',hem:'下摆或脚口平宽',sleeve_width:'袖宽',cuff:'袖口平宽',cuff_height:'袖克夫高',rise:'前浪',band:'腰头高',inseam:'内长'}).filter(([k])=>item.values[k]).map(([k,label])=><div style={{display:'contents'}} key={k}><span>{label}</span><b>{item.values[k]}</b></div>)}</div>
 <h3>本轮输出</h3><p>{feedback?'已使用工厂原版反馈，试改不自动补片。':'先排除目标组，从其余 '+item.nTrain+' 套中筛选，内层复测 '+item.nValid+' 套。当前来源 '+out.donor+'，未读取目标版块确定要出几片。'} 共 {out.stats.pred} 个版块，导出为基础码净轮廓。缺内线、刀口、缝份和放码信息。</p></div>}
 </Dialog>}
 </>
}
export function WholePage(){
 const [data,D]=use(null),[mode,M]=use(()=>{const q=new URLSearchParams(location.search).get('tab');return Object.hasOwn(titles,q)?q:window.__wholePack?'vision':'openvision'}),[error,E]=use(false)
 useEffect(()=>{let open=true;loadReport().then(v=>{if(open)D(v)}).catch(()=>{if(open)E(true)});return()=>{open=false}},[])
 return <div className="wbRoot">
 <div className="wbNav"><div className="row"><div className="flex"><a href="#patterns"><ArrowLeft/>制版工作台</a><span>/</span><h2>整款进化</h2></div>
 <div className="flex wbTabs">{(window.__wholePack?['vision','openvision','factory','structure','feedback','open']:['openvision','vision','open','factory','structure','feedback']).map(k=><button key={k} aria-pressed={mode===k} onClick={()=>{if(!window.__wholePack){const url=new URL(location.href);url.searchParams.set('tab',k);history.replaceState(null,'',url)}M(k)}}>{titles[k]}{!window.__wholePack&&!['open','openvision'].includes(k)?'汇总':''}</button>)}</div>
 <strong>ZiYor</strong></div></div>
 <div className="wbContent" key={mode}>{data?(mode==='openvision'?<VisualOpen db={data[mode]}/>:<Run db={data[mode]}/>):error?<p>记录未加载，请检查网络或使用新版浏览器。<button className="link" onClick={()=>location.reload()}>重新加载</button></p>:<p role="status">正在读取整款评测记录…</p>}</div>
 </div>
}
