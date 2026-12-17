/*
 * Parametric previews of four FreeSewing net patterns (see NOTICE.txt).
 * The five source curves are frozen FreeSewing-held-out predictions. We
 * remeasure the changed bodice and transfer their normalized shape. This is
 * not retraining. Target measurements enter only the feedback search.
 */
export const methods = ['归一均值','局部近邻','多元岭回归','近邻与回归融合','弧长约束融合'];
// Control points of the sampled public templates. Each armhole runs underarm
// to shoulder end. Simon back includes its separate yoke seam.
const specs = {
  Simon:   {cm:[115,75,65.7,45.9], front:[167,320], back:[168,294], yoke:[1,45], neckline:77.52, cuff:63},
  Teagan:  {cm:[109.6,61.1,20.7,43.1], front:[192,330], back:[192,329], neckline:117.15},
  Brian:   {cm:[115,60,63,45], front:[3,157], back:[3,157], neckline:83.125},
  Breanna: {cm:[103.5,46,61.2,43.1], front:[8,135], back:[6,131], neckline:77.625}
};
const specOf = s => {
  if (!Object.hasOwn(specs,s?.id)) throw new Error('请从支持的四个款式中选择原型');
  return specs[s.id];
};
export function defaults(style) {
  const [chest,length,sleeve,shoulder]=specOf(style).cm;
  return {chest,length,sleeve,shoulder};
}
const sqDist = ([a,b],[x,y]) => (a-x)**2+(b-y)**2;
const range = (x,l,h) => Math.max(l,Math.min(h,x));
const blend = (a,b,t) => a+(b-a)*t;
const code = p => p.key.split('.').at(-1);
const extent = (p,k) => Math.max(...p.map(x=>x[k]));
const len = p => p.reduce((s,q,i)=>i?s+Math.sqrt(sqDist(q,p[i-1])):0,0);
const scale = (p,x,y=x) => p.map(([a,b])=>[a*x,b*y]);
const maxHeight = p => -Math.min(...p.map(q=>q[1]));
const metrics = p => [p.at(-1)[0]-p[0][0],maxHeight(p),len(p)];
const mae = (a,b) => a.reduce((s,x,i)=>s+Math.abs(x-b[i]),0)/3;
const check = (ok,msg) => { if(!ok) throw new Error(msg); };
function dimensions(style,input){
  const base=defaults(style), cm={...base,...input};
  for (const key of Object.keys(base)){
    cm[key]=Number(cm[key]);
    check(Number.isFinite(cm[key]) && cm[key]>0,'请填写完整的正数尺寸，单位厘米');
    const r=cm[key]/base[key];
    check(r>=0.5 && r<=2.0,'尺寸偏离原型较大，请选用更接近的款式');
  }
  return {base,cm};
}
function capOK(p){
  return Array.isArray(p) && p.length>=5 && p.length<4096 &&
    p.every(([x,y],i)=>Number.isFinite(x)&&Number.isFinite(y)&&y<=0.001&&(!i||x>p[i-1][0])) &&
    Math.abs(p[0][0]+p.at(-1)[0])<0.01 && Math.abs(p[0][1])+Math.abs(p.at(-1)[1])<0.01 &&
    maxHeight(p)>1 && p.at(-1)[0]<1000;
}
// The visual dimensions are in cm and rounded to 0.1 cm. We apply changes
// relative to those values so that the default template stays unmodified.
function bodice(style,inputs){
  const cfg=specOf(style),{base,cm}=dimensions(style,inputs), raw=style.sets['开源纸样'];
  const front=raw.find(p=>code(p).startsWith('front')), yoke=raw.find(p=>code(p)==='yoke');
  const chestFactor=cm.chest/base.chest;
  const shoulderMM=cm.shoulder*5, shoulderBase=base.shoulder*5;
  const shoulderY=front.pts[cfg.front[1]][1], underY=front.pts[cfg.front[0]][1];
  const yokeHeight=yoke?extent(yoke.pts,1):0;
  const top=cfg.neckline;
  // Preserve the neckline and plackets. Align all front/back pieces in
  // one vertical frame so shoulder and yoke seams share the same transform.
  const newUnder=shoulderY+(underY-shoulderY)*Math.sqrt(chestFactor);
  const oldLength=extent(front.pts,1), newLength=oldLength+10*(cm.length-base.length);
  check(newLength>newUnder+15 && shoulderMM>top+15,'衣长或肩宽过小，无法连接衣身');
  const vertical = y => y<shoulderY?y:y<underY?
    blend(shoulderY,newUnder,(y-shoulderY)/(underY-shoulderY)):
    blend(newUnder,newLength,(y-underY)/(oldLength-underY));
  function horizontal(x,y){
    const v=Math.abs(x), t=range((y-shoulderY)/(underY-shoulderY),0,1);
    const upper = v<top ? v : top+(v-top)*(shoulderMM-top)/(shoulderBase-top);
    return Math.sign(x)*blend(upper,v*chestFactor,t*t*(3-2*t));
  }
  let seam=0,original=0,shoulder=0;
  const armholes={front:0,back:0};
  const pieces=raw.map(part=>{
    const k=code(part), isFront=k.startsWith('front');
    if (!isFront && k!=='back' && k!=='yoke') return part;
    const offset=k==='back'?yokeHeight:0;
    const axis=k==='yoke'?shoulderBase:k==='frontRight'||k==='frontLeft'?part.pts[0][0]:0;
    const map=([x,y])=>[horizontal(x-axis,y+offset),vertical(y+offset)-vertical(offset)];
    const mapped=part.pts.map(map),left=Math.min(...mapped.map(q=>q[0]));
    const shift=([x,y])=>[x-left,y];
    const pts=mapped.map(shift), marks=part.marks.map(line=>line.map(p=>shift(map(p))));
    if(k!=='frontLeft'){
      const [a,b]=cfg[isFront?'front':k];
      if(isFront) shoulder=Math.sqrt(sqDist(pts[b],pts[b+1]));
      original+=len(part.pts.slice(a,b+1));
      const l=len(pts.slice(a,b+1));
      seam+=l;armholes[isFront?'front':'back']+=l;
    }
    return {...part,pts,marks};
  });
  const sleeveIndex=pieces.findIndex(p=>code(p)==='sleeve'),sleeve=pieces[sleeveIndex];
  const sleeveLength=extent(sleeve.pts,1)+10*(cm.sleeve-base.sleeve);
  check(sleeveLength>50 && original>0,'袖身过短或袖窿数据不完整');
  return {pieces,ratio:seam/original,armholes,features:{...armholes,shoulder},sleeveIndex,sleeveLength,sleeve};
}
// Preserve the lower sleeve and the cuff/slit at the wrist. The placement of
// notches is an approximate landmark transfer only, not a production check.
function attach(ctx,p){
  const {sleeve:old,sleeveLength:L,pieces,sleeveIndex}=ctx;
  check(capOK(p),'袖山曲线需从左到右、端点居中且齐平');
  const [w,h]=metrics(p),[a,b]=old.cap_origin,ow=old.cap.at(-1)[0]-a;
  const raw=old.pts, end=extent(raw,1), short=old.key.startsWith('teagan.');
  check(h+4<L,'袖长不足以容纳袖山，请增加袖长或降低袖山高度');
  const near=point=>raw.reduce((idx,v,j)=>sqDist(point,v)<sqDist(point,raw[idx])?j:idx,0);
  const start=near(old.cap[0]),finish=near(old.cap.at(-1));
  // Some source paths start and end on the right underarm.
  const stop=finish===0?raw.length-1:finish;
  check(start<stop && sqDist(old.cap[0],raw[start])<0.01 && sqDist(old.cap.at(-1),raw[stop])<0.01,'原型袖山定位失败');
  const full = p.map(([x,y])=>[x+w/2,y+h]);
  const reserve=old.key.startsWith('simon.')?Math.min(175,(L-h)*.70):0;
  function lower([x,y]){
    const v=range((y-b)/(end-b-reserve),0,1);
    const sx=short?w/ow:blend(w/ow,1,v);
    return [(x-a-ow/2)*sx+w/2,y>=end-reserve?L+y-end:blend(h,L-reserve,v)];
  }
  function point([x,y]){
    if(y>=b)return lower([x,y]);
    return [(x-a)*w/ow,y*h/b];
  }
  function notch(mark){
    const t=range((mark[0][0]-a)/ow,0,1)*w;
    let i=1;
    while(i<full.length-1 && full[i][0]<t)i++;
    const [x0,y0]=full[i-1],[x1,y1]=full[i];
    const z=blend(y0,y1,(t-x0)/(x1-x0));
    return mark.map(([x,y])=>[t+x-mark[0][0],z+y-mark[0][1]]);
  }
  const marks=old.marks.map((line,i)=>/notch/i.test(old.mark_types[i])?notch(line):line.map(point));
  const pts=[...raw.slice(0,start).map(lower),...full,...raw.slice(stop+1).map(lower)];
  pts[pts.length-1]=pts[0].slice();
  const out=pieces.slice();
  out[sleeveIndex]={...old,pts,marks,cap:full,cap_origin:full[0].slice()};
  return out;
}
function predicted(style,ctx,model){
  check(Number.isInteger(model)&&model>=0&&model<methods.length,'请选择可用的预测方法');
  return scale(style.candidates[model],ctx.ratio);
}
function assemble(style,ctx,cap){
  // Construct output first, then independently remeasure the public pattern.
  const parts=attach(ctx,cap);
  const {sleeve,sleeveIndex,ratio,armholes}=ctx;
  const [ox,oy]=sleeve.cap_origin,mid=(ox+sleeve.cap.at(-1)[0])/2;
  const ref=scale(sleeve.cap.map(([x,y])=>[x-mid,y-oy]),ratio);
  const fits=maxHeight(ref)+4<ctx.sleeveLength;
  const refParts=fits?attach(ctx,ref):null;
  return {parts,refParts,ref,cap,truth:metrics(ref),values:metrics(cap),sleeveIndex,armholes,features:ctx.features,
    warning:fits?'':'当前袖长短于原型袖山，整套参照无法闭合'};
}
export function generate(style,inputs,model=4) {
  const ctx=bodice(style,inputs);
  return assemble(style,ctx,predicted(style,ctx,Number(model)));
}
export function revise(style,inputs,model,cap) {
  return assemble(style,bodice(style,inputs),cap.map(p=>p.slice()));
}
// Reusable correction stores ratios and a dimensionless profile, never the
// version's raw template coordinates. The profile is sampled at fixed widths.
function ordinate(p,x){
  let i=1;
  while(i<p.length-1 && p[i][0]<x)i++;
  const [a,b]=p[i-1],[c,d]=p[i];
  return blend(b,d,range((x-a)/(c-a),0,1));
}
export function learnRule(initialCap,finalCap,mode){
  check(capOK(initialCap)&&capOK(finalCap),'本轮曲线不完整，无法保留修正规则');
  const [w,h]=metrics(initialCap),[u,v]=metrics(finalCap);
  const shape=Array.from({length:65},(_,i)=>{
    const t=i/64-.5;
    return ordinate(finalCap,t*u)/v-ordinate(initialCap,t*w)/h;
  });
  if(mode==='guard'){
    // Store dimensionless seam profiles. A new size is eligible only if both
    // the scale and the initial silhouette resemble the reviewed sleeve.
    const a=len(initialCap), b=len(finalCap);
    const unit=p=>scale(p,1/len(p));
    return {scaleX:u/w,scaleY:v/h,shape,mode,arc:a,ratio:b/a,source:unit(initialCap),profile:unit(finalCap)};
  }
  return {scaleX:u/w,scaleY:v/h,shape};
}
const capOKUnit=p=>Array.isArray(p)&&p.length<=4096&&capOK(scale(p,500))&&Math.abs(len(p)-1)<.001;
export function applyRule(cap,rule){
  check(capOK(cap) && rule && [rule.scaleX,rule.scaleY].every(n=>Number.isFinite(n)&&n>0) &&
    Array.isArray(rule.shape)&&rule.shape.length===65&&rule.shape.every(Number.isFinite),'修正规则不完整');
  if(rule.mode==='guard'){
    check(capOKUnit(rule.source)&&capOKUnit(rule.profile)&&rule.arc>0&&rule.ratio>0,'经验参数异常');
    const arc=len(cap),factor=arc/rule.arc;
    const mismatch=cap.length===rule.source.length?
      cap.reduce((s,[x,y],i)=>s+Math.sqrt(sqDist([x/arc,y/arc],rule.source[i])),0)/cap.length:Infinity;
    // Parameter-transfer guard for preview, not an independently validated
    // classifier. Retain the original in the out-of-domain case.
    if(factor<.8 || factor>1.2 || mismatch>.02)return scale(cap,1);
    // The reviewed shape supplies proportions, the new piece supplies length.
    const out=scale(rule.profile,arc*rule.ratio);
    check(capOK(out),'套用后轮廓异常，保留当前版本');
    return out;
  }
  const [w,h]=metrics(cap);
  const candidate=cap.map(([x,y],i)=>{
    const f=range(64*(x/w+.5),0,64),j=Math.min(63,Math.floor(f));
    const d=blend(rule.shape[j],rule.shape[j+1],f-j);
    return [x*rule.scaleX,!i||i===cap.length-1?0:Math.min(0,y+h*d)];
  });
  const out=scale(candidate,1,h*rule.scaleY/maxHeight(candidate));
  check(capOK(out),'套用后轮廓异常，保留当前版本');
  return out;
}
// Four rounds of deterministic, bounded search. The score is the mean
// absolute deviation of width, height and polyline length in millimetres.
// Reject self-inconsistent curves, short sleeves and increased worst error.
export function evolve(style,inputs,model,startCap,target){
  const ctx=bodice(style,inputs);
  check(capOK(startCap),'首稿袖山数据不完整');
  check(Array.isArray(target)&&target.length===3&&target.every(n=>Number.isFinite(n)&&n>0),'需填写三个正数目标，单位毫米');
  const [W,H,A]=target;
  check(A+.01>=Math.hypot(W,2*H),'弧长短于底宽与高度允许的最短路径，请核对尺寸');
  check(H+4<ctx.sleeveLength,'目标袖山高超过可用袖长，请核对尺寸');
  const worst=v=>Math.max(...v.map((x,i)=>Math.abs(x-target[i])));
  const result=[];
  let cap=startCap.map(q=>q.slice()),values=metrics(cap);
  for(let round=0;round<4;round++){
    const prev=mae(values,target),maxErr=worst(values);
    let tried=0,failed=0,best=null;
    function test(q,method){
      tried++;
      if(!capOK(q)||maxHeight(q)+4>=ctx.sleeveLength){failed++;return}
      const v=metrics(q),m=mae(v,target);
      if(worst(v)>maxErr+1e-7 || m>=prev-.001 || (best&&best.mae<=m))return;
      best={cap:q,values:v,mae:m,method};
    }
    if(round===0){
      methods.forEach((name,i)=>test(predicted(style,ctx,i),name));
    }
    // Search width, rise, and curvature separately. No reference coordinates
    // are passed to this function, only three scalar review measurements.
    const [w,h]=values;
    const amount=[.28,.44,.68,1][round];
    const k=round===3?.28:.12;
    for(const rate of [0,amount*.6,amount]){
      const u=blend(w,W,rate),v=blend(h,H,rate);
      for(const power of [1,1-k,1+k,1-k/2,1+k/2]){
        const seed=cap.map(([x,y])=>[x*u/w,-v*Math.pow(Math.max(0,-y/h),power)]);
        test(seed,power===1?'调整宽高':'调整宽高与曲率');
        const factor=A/len(seed);
        if(factor>.80&&factor<1.20)test(scale(seed,factor),'平衡宽高及弧长');
      }
    }
    if(best){cap=best.cap;values=best.values}
    const kept=!!best,rejected=tried-Number(kept);
    const reason=(kept?best.method+'，平均绝对差减少 '+(prev-best.mae).toFixed(2)+' mm':'沿用上一版，未找到均差更小且最大误差不增加的方案')+
      (failed?'，其中 '+failed+' 个候选无法闭合':'');
    result.push({cap,values,mae:mae(values,target),tried,kept,rejected,failed,reason});
  }
  return result;
}
// Small out-of-style replay for display only. The distinct body-group
// regression gate remains a separate test. Never updates or applies rules.
export function transferCheck(style,model,rule,styles){
  const source=typeof style==='string'?style:style.id;
  const rows=[];
  for(const other of styles){
    if(other.id===source)continue;
    const inputs=defaults(other),base=generate(other,inputs,model);
    const score=values=>({mae:mae(values,base.truth),hits:values.filter((x,i)=>Math.abs(x-base.truth[i])<=5).length});
    const before=score(base.values);
    let after=before,failed=false,applied=false;
    try{
      const next=applyRule(base.cap,rule);
      const result=revise(other,inputs,model,next);
      applied=next.length!==base.cap.length||next.some((p,i)=>sqDist(p,base.cap[i])>1e-10);
      after=score(result.values);
    }catch{failed=true}
    rows.push({id:other.id,before:before.mae,after:after.mae,hitsBefore:before.hits,hitsAfter:after.hits,applied,failed});
  }
  const n=rows.length;
  check(n>0,'没有可用于跨款对照的其他款式');
  const sum=k=>rows.reduce((t,r)=>t+Number(r[k]),0);
  const before=sum('before')/n,after=sum('after')/n,hitsBefore=sum('hitsBefore'),hitsAfter=sum('hitsAfter');
  const failed=sum('failed'),applied=sum('applied'),worse=rows.filter(r=>r.after>r.before+1e-8).length;
  return {n,before,after,hitsBefore,hitsAfter,worse,failed,applied,
    ok:!failed&&!worse&&after+1e-8<before&&hitsAfter>=hitsBefore,rows};
}
