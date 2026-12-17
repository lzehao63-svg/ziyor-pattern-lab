// Public FreeSewing-held-out curves, predicted using GarmentCode and OpenPattern.
// Each style has eight other body groups. Frozen coordinates stored in 0.001 mm.
// A reuse gate, not a new blind test. A failed case still counts in the denominator.
import cases from './checkset.json' with { type: 'json' }
import {applyRule} from './engine.js'

function score(curve, target) {
  const width=curve.at(-1)[0]-curve[0][0]
  const height=-Math.min(...curve.map(p=>p[1]))
  let arc=0
  for(let i=1;i<curve.length;i++) arc+=Math.hypot(curve[i][0]-curve[i-1][0],curve[i][1]-curve[i-1][1])
  const errors=[width,height,arc].map((x,i)=>Math.abs(x-target[i]))
  if (!errors.every(Number.isFinite)) throw new Error('尺寸无效')
  return {mae:(errors[0]+errors[1]+errors[2])/3,hits:errors.filter(x=>x<=5).length}
}

export function testRule(styleId,modelIndex,rule) {
  if(!Object.hasOwn(cases,styleId))throw new Error('该原型还没有复验样本')
  if(!Number.isInteger(modelIndex)||modelIndex<0||modelIndex>4)throw new Error('请先选择有效的预测方法')
  const rows=cases[styleId], n=rows.length
  let before=0,after=0,hitsBefore=0,hitsAfter=0,worse=0,failed=0,largeDrop=false
  for(const [,,target,candidates] of rows){
    const packed=candidates[modelIndex]
    const initial=Array.from({length:65},(_,i)=>[packed[2*i]/1000,packed[2*i+1]/1000])
    const prior=score(initial,target)
    let next=prior
    try{
      next=score(applyRule(initial,rule),target)
    }catch{
      failed++
    }
    before+=prior.mae
    after+=next.mae
    hitsBefore+=prior.hits
    hitsAfter+=next.hits
    if(next.mae-prior.mae>1e-9) worse++
    if(next.mae-prior.mae>5+1e-9) largeDrop=true
  }
  before/=n
  after/=n
  const ok=n>0&&failed===0&&!largeDrop&&after+1e-9<before&&hitsAfter>=hitsBefore
  return {n,before,after,hitsBefore,hitsAfter,worse,failed,ok}
}
