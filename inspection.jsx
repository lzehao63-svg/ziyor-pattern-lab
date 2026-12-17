import {useState} from 'react'
import {Download,Check} from 'lucide-react'
import {round,hits,mae,saveFile} from './model.js'
// Sample each polyline at equal fractional arc lengths. Preserve its scale.
function points(cap){
 const cumulative=[0]
 for(let i=1;i<cap.length;i++)cumulative.push(cumulative[i-1]+Math.hypot(cap[i][0]-cap[i-1][0],cap[i][1]-cap[i-1][1]))
 const mid=(cap[0][0]+cap.at(-1)[0])/2,base=(cap[0][1]+cap.at(-1)[1])/2
 let k=1
 return Array.from({length:65},(_,i)=>{
  const a=i*cumulative.at(-1)/64
  while(k<cap.length-1&&cumulative[k]<a)k++
  const f=(a-cumulative[k-1])/(cumulative[k]-cumulative[k-1]||1)
  return [0,1].map(j=>cap[k-1][j]+f*(cap[k][j]-cap[k-1][j])-(j?base:mid))
 })
}
export function curveGap(cap,reference){
 const r=points(reference),errors=points(cap).map(([x,y],i)=>Math.hypot(x-r[i][0],y-r[i][1]))
 return {avg:errors.reduce((a,b)=>a+b,0)/65,max:Math.max(...errors),within:errors.filter(x=>x<=5).length}
}
export function ProfileTable({versions,reference,selected,target}){
 if(!reference)return <p className="note">参照只有尺寸。导入带袖山参考线的 DXF 可核对整条曲线。</p>
 return <><div className="dataTable profiles"><table><thead><tr><th>版本</th><th>三项均差</th><th>轮廓均差</th><th>最大点差</th><th>5 mm 内</th></tr></thead><tbody>{versions.map((v,i)=>{
 const d=curveGap(v.cap,reference)
 return <tr key={i} className={i===selected?'focusRow':''}><td>V{i+1}</td><td>{round(mae(v.values,target))}</td><td>{round(d.avg)}</td><td>{round(d.max)}</td><td>{d.within} / 65</td></tr>
 })}</tbody></table></div>
 <p className="tiny">单位 mm。两条袖山底边中点对齐，各按弧长等分取 65 点，比较对应点距离。未校验刀口和试缝。</p></>
}
const fields=[['work','打版总工时','分钟'],['rework','返工工时','分钟'],['times','返工次数','次'],['pass','首样通过','']]
const cols=['原流程','辅助流程']
const empty=[{},{}]
function percent(a,b){
 if(a==null||b==null||a===''||b===''||!Number.isFinite(+b)||!(+a>0))return '未计算'
 const ratio=(+a- +b)/+a*100
 return (ratio===0?'持平':(ratio>0?'减少 ':'增加 ')+round(Math.abs(ratio),1)+'%')
}
export function TimeLog({t,update,close}){
 const [rows,set]=useState(t.logsByVersion?.[t.active]||empty),[err,fail]=useState('')
 const edit=(i,k,value)=>{set(rows.map((r,j)=>j===i?{...r,[k]:value}:r));fail('')}
 const valid=()=>{
  for(const row of rows){
   if(['work','rework','times'].some(k=>row[k]!==undefined&&row[k]!==''&&(!Number.isFinite(+row[k])||+row[k]<0||+row[k]>1e6)))return fail('工时和次数应在 0 至 1,000,000 之间。')
   if(row.times&&!Number.isInteger(+row.times))return fail('返工次数应填写整数。')
   if(row.work&&+row.rework>+row.work)return fail('返工工时不能超过打版总工时。')
   if(row.times==='0'&&+row.rework>0)return fail('返工工时大于零，请核对返工次数。')
  }
  return true
 }
 const save=()=>{if(valid()){update({logsByVersion:{...t.logsByVersion,[t.active]:rows}});close()}}
 const csv=()=>{if(!valid())return
  const data=[['原型','版本','流程','打版总分钟','返工分钟','返工次数','首样通过'],...rows.map((r,i)=>[t.sid,'V'+(t.active+1),cols[i],...fields.map(([k])=>r[k]??'')])]
  saveFile('\ufeff'+data.map(r=>r.join(',')).join('\r\n'),t.sid+'_V'+(t.active+1)+'_工时返工.csv','text/csv')
 }
 return <><h3>{t.title} · V{t.active+1}</h3>
 <p className="note">填同一款、同一批次的实测工时。总工时含返工。未测项留空，原流程为零时不算降幅。</p>
 <div className="timegrid"><span/>{cols.map(x=><b key={x}>{x}</b>)}
 {fields.flatMap(([k,name,unit])=>[<span key={k}>{name}<small>{unit}</small></span>,...rows.map((r,i)=>{
 const props={'aria-label':cols[i]+name,value:r[k]??'',onChange:e=>edit(i,k,e.target.value)}
 return k==='pass'?<select key={i+k} {...props}><option value="">未验收</option><option>是</option><option>否</option></select>:<input key={i+k} placeholder="未填" type="number" inputMode={k==='times'?'numeric':'decimal'} min={0} step={k==='times'?'1':'any'} {...props}/>
 })])}</div>
 <div className="timeSummary">{fields.slice(0,3).map(([k,name])=><div key={k}><small>{name}</small><b>{percent(rows[0][k],rows[1][k])}</b></div>)}</div>
 {err&&<p className="error" role="alert">{err}</p>}
 <div className="row actions"><button className="secondary" onClick={csv}><Download/>导出 CSV</button><button className="primary" onClick={save}><Check/>保存记录</button></div></>
}
