import D from './bench.json'
import {generate,revise,defaults,methods,evolve,learnRule,applyRule} from './engine.js'
import {predictFit} from './fit.js'
export {D,defaults,methods,revise,learnRule}
export const fields={chest:'胸围',length:'衣长',sleeve:'袖长',shoulder:'肩宽'}, dims=['袖山底宽','袖山高','袖山弧长'],keys=Object.keys(fields)
export const round=(x,d=2)=>Number(x).toFixed(d), err=(v,t)=>v.map((x,i)=>Math.abs(x-t[i])), mae=(v,t)=>err(v,t).reduce((a,b)=>a+b,0)/3,hits=(v,t)=>err(v,t).filter(x=>x<=5).length
export const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7)
export const getStyle=id=>D.styles.find(s=>s.id===id)
export const original=(style,inputs)=>keys.every(k=>+inputs[k]===defaults(style)[k])
export function checkInputs(style,v){
 for(const k of keys){
  const n=+v[k],base=defaults(style)[k]
  if(!(n>0&&Number.isFinite(n)))throw Error('请填写'+fields[k]+'，单位为厘米')
  if(n<base*.8-1e-6||n>base*1.2+1e-6)throw Error(fields[k]+'超出当前原型范围，请填写 '+(Math.ceil(base*8)/10)+' 至 '+(Math.floor(base*12)/10)+' cm 或更换原型')
 }
 return Object.fromEntries(keys.map(k=>[k,+v[k]]))
}
export function predict(s,v,m){
 let d=generate(s,v,m)
 if([0,2].includes(m)){
  let {front,back,shoulder}=d.features
  let f=predictFit(front,back,shoulder)
  return revise(s,v,m,m===0?f.average:f.ridge)
 }
 return d
}
export function blank(s,name){
 return {id:uid(),sid:s.id,title:name||s.title+' · 新任务',form:defaults(s),m:4,log:[],versions:[],active:0,base:0,reference:null,attachment:'',text:'',stamps:[]}
}
function version(d,reason,tried=1,kept=true,rejected=0){return {values:d.values,cap:d.cap,reason,tried,kept,rejected}}
export function first(task,rules=[],message='按当前尺寸生成首稿'){
 const s=getStyle(task.sid),inputs=checkInputs(s,task.form),model=task.m
 const raw=predict(s,inputs,model)
 const {reference}=task,target=reference?.target||raw.truth
 const versions=[version(raw,methods[model]+' · 尺寸联动首稿')],rule=rules.find(r=>r.on&&r.sid===s.id&&r.m===model&&r.source!==task.id)
 let info=''
 if(rule){
  try{
   let v=revise(s,inputs,model,applyRule(raw.cap,rule.rule))
   const pass=mae(v.values,target)<mae(raw.values,target)&&hits(v.values,target)>=hits(raw.values,target)&&Math.max(...err(v.values,target))<=Math.max(...err(raw.values,target))
   info=pass?'已应用经验「'+rule.name+'」':'经验在当前参照上未通过，保留首稿'
   versions.push(version(pass?v:raw,info,1,pass,+!pass))
  }catch{info='经验几何校验未通过，保留首稿'}
 }
 return {...task,inputs,model,target,refSource:reference?.name||(original(s,inputs)?'开源纸样':'联动模板'),targetCap:reference?.cap,form:inputs,versions,active:versions.length-1,base:0,kind:'draft',log:[...task.log,{q:message,a:'生成 '+raw.parts.length+' 个版块，'+methods[model]+'。'+info}],warning:raw.warning}
}
export function run(t){
 let v=t.versions[t.active]
 const rows=evolve(getStyle(t.sid),t.inputs,t.model,v.cap,t.target)
 const ver=rows.map(r=>version(r,r.reason,r.tried,r.kept,r.rejected))
 return [...t.versions,...ver]
}
export function seed(s){
 let t=first(blank(s,s.title+' · '+s.id),[],'按示例尺寸生成整款纸样')
 let versions=run(t)
 return {...t,versions,active:versions.length-1,kind:'demo',demo:true,log:[]}
}
export function changed(t){return t.inputs&&(!keys.every(k=>+t.form[k]===+t.inputs[k])||t.model!==t.m)}
export function parseCommand(q,inputs){
 const v={...inputs},places=[]
 const pat=/(胸围|胸宽|衣长|袖长|肩宽)\s*(?:请|再|整体|要|为|调到|调为|调至|改成|设为|改为|改到|变成|到|至|=|:|：)?\s*(缩短|收窄|减少|减小|减去|减|短|加长|放宽|加宽|增加|加|长|[+\-])?\s*(\d+(?:\.\d+)?)\s*(mm|毫米|cm|厘米|公分)?/gi
 for(const [,word,op,number,unit] of q.matchAll(pat)){
  let k=word==='胸宽'?'chest':keys.find(k=>fields[k]===word)
  const d=Number(number)*(word==='胸宽'?2:1)/(/^(mm|毫米)$/i.test(unit)?10:1)
  v[k]=Number((op?+v[k]+(/缩|窄|短|减|-/.test(op)?-d:d):d).toFixed(3))
  places.push(k)
 }
 if(!places.length)return null
 if(/领|材质|门襟|袖口|腰围|衣摆|裤|松量|面料|版型|绣|口袋|颜色/.test(q))throw Error('包含未支持部位。请只调整胸围、衣长、袖长或肩宽，其他要求请交版师复核。')
 return v
}
export function saveFile(body,name,type='text/plain'){
 let a=document.createElement('a'),url=URL.createObjectURL(body instanceof Blob?body:new Blob([body],{type}))
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000)
}
