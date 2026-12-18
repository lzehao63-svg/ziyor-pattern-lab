import {WholePage} from './Whole.jsx'
import {ExchangePanel} from './ExchangePanel.jsx'
import {apparel,readApparel} from './exchange.js'
import {ProfileTable,TimeLog} from './inspection.jsx'
import {useState as use,useEffect,useRef,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {PanelLeft,SquarePen,Search,ChevronRight,ChevronDown,ArrowUp,ArrowDown,ArrowRight,Plus,FolderOpen,BookOpen,FlaskConical,ScanLine,Menu,MoreHorizontal,X,MessagesSquare,MessageSquare,BookMarked,GitBranch,Play,Upload,Download,RotateCcw,Check,CheckCheck,Clock3,SlidersHorizontal,Layers,RefreshCw,Image as Photo,Paperclip,FileSpreadsheet,FileBox,FileText,Save,Settings2,CircleHelp,ArrowUpRight,Trash2,Undo2,Combine,Shirt,ChartNoAxesCombined,History,FileInput,Copy,Columns2,CircleAlert,Square,Pause,PencilLine,Target,PanelRight,Library,HardDrive,Expand} from 'lucide-react'
import {D,defaults,methods,fields,dims,keys,original,round,mae,hits,uid,getStyle,first,run,blank,seed,predict,revise,changed,parseCommand,saveFile} from './model.js'
import {readInput,template,referenceTemplate,dxf} from './files.js'
import {Viewer,Flats,Icon,Seg} from './drawing.jsx'
import {Bench,Review,Rules,Dialog,CapChart,CompareTable,Candidates} from './panels.jsx'
const storage='ziyor.pattern.desk.2',labels=['同款复核','ECX 自进化','进化经验库','跨款验证'],fmt=i=>'V'+(i+1)
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
function init(){
 try {const d=JSON.parse(localStorage.getItem(storage));if(d?.tasks?.length&&d.tasks.every(t=>getStyle(t.sid)))return d}catch{}
 const tasks=D.styles.map(seed)
 return {tasks,current:tasks[0].id,rules:[],modes:{},pref:null}
}
function Workbench(){
 const [db,store]=use(init),[modal,M]=use(''),[toast,alert]=use(''),[search,Q]=use(''),[narrow,N]=use(innerWidth<960),[side,L]=use(innerWidth>=1160),[mobile,Go]=use('result'),[full,F]=use(false),[mode,Z]=use(db.pref||'diff'),[part,I]=use(-1),[busy,B]=use(''),[bad,E]=use(''),[drag,H]=use(false),[tab,T]=use('diff'),[privateMode,pm]=use(false),[picture,pic]=use({}),[advanced,A]=use(false)
 const timer=useRef(),file=useRef(),fileMode=useRef('all'),thread=useRef(),stop=useRef(false),versionRow=useRef(),main=useRef()
 const t=db.tasks.find(x=>x.id===db.current)||db.tasks[0],s=getStyle(t.sid),ready=t.versions.length>0,dirty=changed(t),rules=db.rules
 const v=t.versions[t.active],picURL=picture[t.id]
 const b=useMemo(()=>ready?revise(s,t.inputs,t.model,v.cap):null,[s,t.inputs,t.model,v])
 const refView=useMemo(()=>{
   if(!ready)return null
   if(!t.reference)return b.refParts?{parts:b.refParts,cap:b.ref,values:b.truth}:null
   if(t.reference.cap)try{return revise(s,t.inputs,t.model,t.reference.cap)}catch{}
   return null
 },[s,t.inputs,t.model,b,t.reference])
 const selected=t.base===-2&&refView?-2:t.base===-1&&t.previous?-1:t.versions[t.base]?t.base:0
 const base=selected===-2?refView:selected===-1?t.previous:t.versions[selected]
 const a=useMemo(()=>!ready?null:selected===-2?refView:revise(s,base.inputs||t.inputs,base.model??t.model,base.cap),[selected,refView,base,s,t.inputs,t.model])
 const cur={...v,name:fmt(t.active)},prior={...base,name:selected===-2?'参照':selected===-1?base.name:fmt(selected)}
 const baseName=selected===-2?'参照袖山':selected===-1?t.previous.name:selected?fmt(selected)+' 基准':'V1 首稿',outName=fmt(t.active)+(t.active?' 当前稿':' 输出')
 const before=(sameMethod=true)=>({...t.versions[0],inputs:t.inputs,model:t.model,name:sameMethod?'改尺前 V1':'原方法 V1'})
 const delta=ready&&selected===-1?keys.filter(k=>+t.previous.inputs[k]!==+t.inputs[k]).map(k=>fields[k]+' '+t.previous.inputs[k]+' → '+t.inputs[k]+' cm').join('，'):''
 const match=q=>q.title.toLowerCase().includes(search.trim().toLowerCase())||q.sid.toLowerCase().includes(search.trim().toLowerCase())
 const msg=(str)=>{clearTimeout(timer.current);alert(str);timer.current=setTimeout(()=>alert(''),3200)}
 const update=patch=>store(db=>({...db,tasks:db.tasks.map(x=>x.id===t.id?{...x,...patch}:x)}))
 const error=e=>{E(e.message||String(e));Go('input');msg(e.message||String(e))}
 const close=()=>M('')
 const setMode=m=>{Z(m);store(d=>({...d,modes:{...d.modes,[m]:(d.modes[m]||0)+1}}))}
 const focusResult=()=>{Go('result');I(-1);T('diff');if(narrow)L(false)}
 const reset=()=>{E('');A(false);close();focusResult();Z(db.pref||'diff');if(thread.current)thread.current.scrollTop=0}
 useEffect(()=>{try{localStorage.setItem(storage,JSON.stringify(db));pm(false)}catch{pm(true)}},[db])
 useEffect(()=>{
  function resize(){let n=innerWidth<960;if(n!==narrow){N(n);L(false)}}
  function keyboard(e){
   if(e.key==='Escape'&&!modal){if(full)F(false);else if(narrow)L(false);else I(-1)}
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!modal){e.preventDefault();L(true);setTimeout(()=>document.querySelector('aside input')?.focus(),80)}
  }
  window.addEventListener('resize',resize);window.addEventListener('keydown',keyboard)
  return()=>{window.removeEventListener('resize',resize);window.removeEventListener('keydown',keyboard)}
 },[full,modal,narrow])
 useEffect(()=>{versionRow.current?.querySelector('.picked')?.scrollIntoView({block:'nearest',inline:'nearest'})},[t.active,tab])
 useEffect(()=>{if(t.log.length&&thread.current)thread.current.scrollTop=thread.current.scrollHeight},[t.log.length,t.id])
 const open=(x)=>{if(busy)return;store(d=>({...d,current:x.id}));reset();if(!x.versions.length)Go('input')}
 function add(x){store(d=>({...d,current:x.id,tasks:[x,...d.tasks]}));Q('');reset();if(!x.versions.length)Go('input')}
 const fresh=(style=s)=>add(blank(style))
 const choose=(st)=>{if(st===s)return;if(!ready){update({...blank(st),id:t.id,form:t.attachment?t.form:defaults(st),attachment:t.attachment,fileNote:t.fileNote||''});E('')}else{let x=blank(st);if(picURL)pic(p=>({...p,[x.id]:picURL}));if(t.attachment)Object.assign(x,{form:t.form,attachment:t.attachment,fileNote:t.fileNote});add(x)}}
 const changeRef=(data)=>{
  if(!ready){update({reference:data});close();msg(data?'已设置版师复核值':'已恢复模板参照');return}
  const target=data?data.target:b.truth
  if(!target.every(x=>Number.isFinite(x)&&x>0)||target[2]+.01<Math.hypot(target[0],2*target[1])||target[1]>=t.inputs.sleeve*10||target[2]>5000)throw Error('三项尺寸无法组成有效袖山，请核对底宽、高度与弧长。')
  const name=data?.name||(original(s,t.inputs)?'开源纸样':'联动模板')
  update({target,base:t.base===-2?0:t.base,reference:data,refSource:name,targetCap:data?.cap,log:[...t.log,{q:'更新参照',a:'采用'+name+'，所有版本按新目标复核。'}]})
  close();E('');focusResult();msg('已按新参照重新评分')
 }
 async function generate(input=t.form,q='按当前尺寸生成纸样'){
  if(busy)return
  try{
   const x=first({...t,form:input,text:'',...(ready?{id:uid(),title:s.title+' · 改版 '+(db.tasks.filter(x=>x.sid===s.id).length),demo:false,logsByVersion:{},log:[],base:0,active:0,versions:[],stamps:[]}: {})},rules,q)
   const altered=ready&&keys.some(k=>t.inputs[k]!==x.inputs[k])
   x.previous=ready&&(altered||t.model!==x.model)?before(altered):null
   if(x.previous)x.base=-1
   else if(!ready&&!x.reference&&x.versions.length===1&&!x.warning)x.base=-2
   E('');stop.current=false;B('重建衣身与袖片')
   await new Promise(r=>setTimeout(r,reduced()?0:190))
   if(stop.current)return
   if(ready){if(picURL)pic(p=>({...p,[x.id]:picURL}));update({form:t.inputs,m:t.model,text:'',fileNote:dirty?'':t.fileNote,attachment:dirty?'':t.attachment});add(x)}else{update(x);focusResult()}
   if(x.base<0)Z('diff');else if(x.versions.length===1)Z('single')
   msg('已生成整款纸样，尚需版师复核')
  }catch(e){error(e)}finally{B('')}
 }
 async function evolveNow(){
   if(busy||!ready)return
   if(dirty)return error(Error('尺寸或方法已变，请先生成新的首稿。'))
   if(t.versions.length>61)return error(Error('已保存多轮记录，请新建同款任务继续。'))
   close();E('');stop.current=false;focusResult();Z('diff');T('ecx')
   const origin=t.demo&&!t.logsByVersion?{...t,versions:[t.versions[0]],active:0}:t
   let start=origin.active,last=start,versions=origin.versions,done=0
   if(origin!==t)update({active:0,base:0})
   try{
    const next=run(origin)
    for(let i=origin.versions.length;i<next.length;i++){
     B('复核第 '+(i-origin.versions.length+1)+' / 4 轮')
     await new Promise(r=>setTimeout(r,reduced()?45:480))
     if(stop.current){if(!done&&t.demo)update({active:t.active,base:t.base});break}
     revise(s,t.inputs,t.model,next[i].cap)
     versions=next.slice(0,i+1);last=i;done++
     update({versions,active:i,base:start,kind:'ecx',demo:false})
    }
    if(done)update({log:[...t.log,{q:'从 '+fmt(start)+' 运行 ECX',a:'复核 '+done+' 轮，保留 '+versions.slice(-done).filter(x=>x.kept).length+' 轮。三项均差 '+round(mae(origin.versions[start].values,t.target))+' → '+round(mae(versions[last].values,t.target))+' mm。'}]})
    msg(stop.current?'已停止，已完成轮次保留':'复核完成，可切换版本或检验经验')
   }catch(e){error(e)}finally{B('')}
 }
 function selectVersion(j){
   if(busy)return
   update({active:j,base:selected===j&&j!==0?0:selected})
   Z(j===0&&selected===0?'single':'diff')
 }
 function candidate(i,d){
   const x={...t,stamps:[],logsByVersion:{},warning:d.warning,id:uid(),title:s.title+' · '+methods[i],model:i,m:i,versions:[{values:d.values,cap:d.cap,reason:methods[i]+' · 独立首稿',tried:1,rejected:0,kept:true}],active:0,base:-1,previous:before(false),kind:'draft',demo:false,log:[{q:'使用'+methods[i],a:'已创建独立任务，保留旧稿。'}],text:''}
   if(picURL)pic(p=>({...p,[x.id]:picURL}));add(x);Z('diff')
 }
 const chooseFile=(kind='all')=>{fileMode.current=kind;file.current.accept=kind==='image'?'image/jpeg,image/png,image/webp':kind==='ref'?'.dxf,.csv,.tsv,.txt,.xlsx,.json,.pdf':'.jpg,.jpeg,.png,.webp,.csv,.tsv,.txt,.json,.xlsx,.pdf,.dxf';file.current.click()}
 async function readFiles(files,role='all'){
  if(!files.length||busy)return
  close();B('正在读取本地文件');E('');Go('input');stop.current=false
  try{
   const group=[...files];if(group.length>3)throw Error('一次最多选择一张款式图、一份尺寸单和一份复核表。')
   const res={},notes=[]
   for(const f of group){
    if(/image\/(jpeg|png|webp)/.test(f.type)){
     if(f.size>15e6||res.photo||role==='ref')throw Error('请选择一张 15 MB 以内的 PNG、JPEG 或 WebP 款式图。')
     let url=URL.createObjectURL(f),im=new Image();im.src=url;await im.decode();res.photo=url;notes.push('款式图只供对照，请手选对应原型。')
    }else{
     let o=await readInput(f);if(role==='ref'&&!o.target)throw Error('请选择含有袖山底宽、高、弧长的复核表或带专用图层的 DXF。')
     if(o.target){if(res.ref)throw Error('一次只能选择一份复核数据。');res.ref={name:f.name,target:o.target,cap:o.cap}}
     else {if(res.input)throw Error('一次只能选择一份尺寸单。');res.input=o.values;res.name=f.name}
     notes.push(...o.notes)
    }
   }
   if(stop.current)return
   if(res.ref)changeRef(res.ref)
   if(res.photo)pic(p=>({...p,[t.id]:res.photo}))
   let partial={}
   if(res.input){partial.form={...t.form,...res.input};partial.attachment=res.name;const missing=keys.filter(k=>!(k in res.input));if(missing.length)notes.push(missing.map(k=>fields[k]).join('、')+'未读到，暂沿用原值，请确认。')}
   if(group.length)partial.fileNote=notes.join(' ')
   update(partial);msg('文件已在本机读取，请核对')
   if(res.input||res.photo){Go('input');thread.current.scrollTop=0}
  }catch(e){error(e)}finally{B('')}
 }
 const exportDoc=kind=>{
  try{
   const name=s.id+'_'+fmt(t.active)
   if(kind==='exchange'){
    const draft=apparel(b.parts,name)
    readApparel(draft)
    saveFile(draft,name+'_AAMA.dxf','application/dxf')
   }
   if(kind==='DXF')saveFile(dxf(b.parts,b.cap),name+'.dxf','application/dxf')
   if(kind==='review')saveFile(referenceTemplate(v.values),name+'_袖山.csv','text/csv')
   if(kind==='versions')saveFile('\ufeff版本,底宽mm,高度mm,弧长mm,均差mm,达标数,候选数,保留,说明\r\n'+t.versions.map((r,i)=>[fmt(i),...r.values.map(x=>round(x,4)),round(mae(r.values,t.target),4),hits(r.values,t.target),r.tried,r.kept?'是':'否','"'+r.reason.replaceAll('"','""')+'"'].join(',')).join('\r\n'),name+'_逐版.csv','text/csv')
   if(kind==='sizes')saveFile(template(t.inputs),name+'_成衣尺寸.csv','text/csv')
   if(kind==='json')saveFile(JSON.stringify({style:t.sid,method:methods[t.model],units:'mm',inputsCM:t.inputs,refMM:t.target,output:b.parts,workLog:t.logsByVersion||{},versions:t.versions,active:t.active,reviewOnly:true}),name+'.json','application/json')
   close();msg('已生成下载文件')
  }catch(e){close();error(e)}
 }
 function send(){
  const q=t.text.trim()
  if(!q)return
  try{
   const values=parseCommand(q,t.form)
   if(values)return generate(values,q)
   if(/(导出|下载)/.test(q)&&ready){M('export');return}
   if(/(自进化|优化|迭代)/.test(q)&&ready){update({text:''});evolveNow();return}
   if(/(对比|比较|看差)/.test(q)&&ready){focusResult();setMode('pair');update({text:''});return}
   if(/(生成|出稿|打版|打板)/.test(q)&&q.length<=8)return generate(t.form,q)
   throw Error('当前支持明确的改尺指令，例如“袖长缩短 2 cm”，也可输入“对比”“自进化”“导出”。')
  }catch(e){error(e)}
 }
 const activeTitle=ready?t.title:s.title+' · 待生成'
 const canRevise=ready&&!busy&&!dirty
 const headName=ready&&t.demo?'开源示例':ready?'待复核':'未出稿'
 const aError=ready&&mae(base.values,t.target),errorNow=ready&&mae(v.values,t.target)
 const compare=selected!==t.active
 function changeCurrentRef(){if(ready)M('ref');else msg('先生成首稿再设置复核值')}
 const badge=!!db.rules.find(r=>r.on&&r.sid===t.sid&&r.m===t.m&&r.source!==t.id)
 const pickTask=x=><button className={'navitem task '+(t.id===x.id?'active':'')} key={x.id} aria-current={t.id===x.id?'page':undefined} disabled={!!busy} onClick={()=>open(x)}><MessageSquare/><span>{x.title}</span>{x.versions.length>0&&<em>{fmt(x.active)}</em>}</button>
 const taskList=db.tasks.filter(match)
 const showInput=!narrow||mobile==='input',showCanvas=!narrow||mobile==='result'
 return <div className={'shell '+(side?'open ':'')+(full?'enlarged':'')} onDragOver={e=>{e.preventDefault();if(!busy&&e.dataTransfer.types.includes('Files'))H(true)}} onDrop={e=>{e.preventDefault();H(false);readFiles(e.dataTransfer.files)}}>
 {narrow&&side&&<button className="scrim" aria-label="关闭侧栏" onClick={()=>L(false)}/>}
 <aside aria-hidden={!side} inert={!side}>
 <div className="row brand"><div className="flex"><img width="29" alt="" src="mark.svg"/><strong>AI 制版工作台</strong></div><Icon label="收起侧栏" onClick={()=>L(false)}><PanelLeft/></Icon></div>
 <div className="navTop">
 <button className="navitem new" disabled={!!busy} onClick={()=>M('new')}><SquarePen/>新建任务</button>
 <div className="find"><Search/><input placeholder="搜索款式或任务" aria-label="搜索款式或任务" value={search} onChange={e=>Q(e.target.value)}/>{search&&<Icon label="清空搜索" onClick={()=>Q('')}><X/></Icon>}</div>
 </div>
 <div className="navScroll"><div className="sectionTitle">工作区</div>
 <button className="navitem" disabled={!!busy} onClick={()=>M('new')}><FolderOpen/>款式库 <em>4</em></button>
 <button className="navitem" disabled={!!busy} onClick={()=>{alert('');M('rules')}}><BookMarked/>进化经验库 <em>{rules.length}</em></button>
 <a className="navitem wholeLaunch" href="./linked.html"><SlidersHorizontal/>联动制版 <em>整款 DXF</em></a>
 <a className="navitem wholeLaunch" href="#whole"><Layers/>整款进化 <em>逐轮对照</em></a>
 <button className="navitem" onClick={()=>M('bench')}><FlaskConical/>跨款验证 <em>袖山 77 轮</em></button>
 <div className="sectionTitle row"><span>打版任务</span><Icon label="添加打版任务" disabled={!!busy} onClick={()=>M('new')}><Plus/></Icon></div>
 {taskList.map(pickTask)}{!taskList.length&&<p className="note">未找到匹配任务</p>}</div>
 <div className="navFoot"><button onClick={()=>M('pref')}><Settings2/>工作台偏好</button><div className="row"><span className="flex"><i className="live"/> {privateMode?'当前会话':'本机运行'}</span><span className="word">ZiYor</span></div></div>
 </aside>
 <main ref={main} inert={narrow&&side}>
 <header className="top row"><div className="crumb flex">{!side&&<Icon label="展开侧栏" onClick={()=>L(true)}><PanelLeft/></Icon>}<span className="faded">服装制版</span><ChevronRight className="faded"/><button disabled={!!busy} title="管理任务" className="titleBtn" onClick={()=>M('task')}><b>{activeTitle}</b><ChevronDown/></button><span className="tag">{headName}</span></div>
 <div className="flex actionsTop"><button className="secondary" aria-label="导入资料" disabled={!!busy} onClick={()=>M('import')}><Upload/><span>导入资料</span></button><button className="primary" disabled={!ready||!!busy} onClick={()=>M('export')}><Download/>导出<span>纸样</span><ChevronDown/></button></div></header>
 {narrow&&<div className="mobileTabs"><Seg items={[['input','打版输入',FileInput],['result','输出与对比',Columns2]]} value={mobile} set={Go}/></div>}
 <div className="desk">
 <section className="thread" hidden={!showInput}><div className="threadInner" ref={thread}>
 <div className="row inputHead"><h2>打版输入</h2><button className="link" disabled={!!busy} onClick={()=>M('import')}><Paperclip/>添加文件</button></div>
 <button className="photo" onClick={()=>picURL?M('image'):chooseFile('image')} disabled={!!busy} title={picURL?'查看款式图':'上传款式图'}>{picURL?<img src={picURL} alt="导入款式图"/>:<Flats style={s}/>}<span>{picURL?'款式附件':'款式示意'}</span><span>{picURL?<Expand/>:<Photo/>}</span></button>
 <div className="stylePick"><label><span>原型</span><b>{s.title} · {s.id}</b><ChevronDown/><select aria-label="选择原型" disabled={!!busy} value={s.id} onChange={e=>choose(getStyle(e.target.value))}>{D.styles.map(x=><option key={x.id} value={x.id}>{x.title} · {x.id}</option>)}</select></label></div>
 <div className="row subhead"><h3>成衣尺寸 <small>cm</small></h3><button className="link" disabled={!!busy} onClick={()=>chooseFile('all')}><FileSpreadsheet/>导入尺寸表</button></div>
 <div className="inputGrid">{keys.map(k=><label key={k}><span>{fields[k]}</span><input aria-label={fields[k]} inputMode="decimal" disabled={!!busy} type="number" step="0.1" value={t.form[k]} onChange={e=>{E('');update({form:{...t.form,[k]:e.target.value}})}}/></label>)}</div>
 {(t.attachment||t.fileNote)&&<div className="notice files"><b>{t.attachment}</b>{t.fileNote}</div>}
 <button className="lineOpt row" aria-expanded={advanced} onClick={()=>A(!advanced)}><span className="flex"><SlidersHorizontal/>{methods[t.m]}</span><span className="flex">{badge?'经验已启用':'制版方法'}<ChevronDown/></span></button>
 {advanced&&<div className="methods">{methods.map((name,i)=><button disabled={!!busy} key={i} onClick={()=>{update({m:i});A(false)}}>{name}{i===t.m&&<Check/>}</button>)}<p className="note">均值、岭回归实时计算。其余方法取公开留出预测并按尺码联动。</p></div>}
 <button className="primary fill" disabled={!!busy} onClick={()=>generate()}><Layers/>{ready&&dirty?'按新尺寸生成首稿':ready?'重新生成首稿':'生成整款纸样'}</button>
 {dirty&&<p className="warn tiny">输入已更改。右侧仍是上次生成的纸样，重新生成后保留原任务。</p>}
 {ready&&<div className="conversation"><div className="row"><h3><span className="okdot"><Check size={12}/></span>打版输出</h3><button className="link" disabled={!!busy} onClick={()=>M('export')}><FileBox/>查看文件</button></div>
 <p>已生成 {b.parts.length} 个版块。{delta?delta+'。橙线为改尺前首稿。':selected===-2?'橙线为参照袖山，蓝线为生成稿。':compare?'袖山三项均差从 '+round(aError)+' 变为 '+round(errorNow)+' mm。':'建议先核对袖山，再确认版型。'}</p>
 <div className="resultFile"><button onClick={()=>M('exchange')} disabled={!!busy}><FileText/>{t.caseID||t.sid}_{fmt(t.active)}_AAMA.dxf</button><Icon label="下载当前 DXF" disabled={!!busy} onClick={()=>exportDoc('exchange')}><Download/></Icon></div></div>}
 {t.warning&&<p className="warn tiny">{t.warning}</p>}
 {t.log.slice(-8).map(({q,a},i)=><div key={i} className="turn"><div>{q}</div><p>{a}</p></div>)}
 </div>
 <div className="composeWrap">{bad&&<div role="alert" className="error row">{bad}<Icon label="关闭错误" onClick={()=>E('')}><X/></Icon></div>}
 <div className="composer"><textarea aria-label="改版指令" value={t.text} disabled={!!busy} onChange={e=>update({text:e.target.value})} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}} placeholder="输入改版要求，如袖长缩短 2 cm" rows={2}/>
 <div className="row"><div className="flex"><Icon label="添加附件" disabled={!!busy} onClick={()=>M('import')}><Plus/></Icon><button className="quiet" onClick={()=>M('help')}>指令示例 <ChevronDown/></button></div>
 <Icon label="发送指令" disabled={!t.text.trim()||!!busy} className="send" onClick={send}><ArrowUp/></Icon></div></div></div>
 </section>
 <section className="result" hidden={!showCanvas}>
 {!ready?<div className="emptyIntro"><Flats style={s}/><h2>还没生成纸样</h2><p>填写成衣尺寸，或导入一份单码尺寸表。</p><button className="primary" disabled={!!busy} onClick={()=>generate()}>按当前尺寸生成</button></div>:<>
 <div className="row outputHead"><div className="flex"><h2>纸样对比</h2><span className="subtle">{s.id} · 净样</span></div>
 <div className="flex"><button className="secondary pieceTool" disabled={!!busy||!!dirty} onClick={()=>M('exchange')}><PencilLine/>DXF 试改</button><button className="secondary" disabled={!canRevise} onClick={()=>M('candidates')}><Combine/>五种方法</button>
 <button className="primary" disabled={!!busy&&!busy.startsWith('复核')||!!dirty} onClick={()=>busy?stop.current=true:evolveNow()}>{busy.startsWith('复核')?<><Square/>停止</>:<><Play/>{'运行 ECX 自进化'}</>}</button></div></div>
 {dirty&&<div className="dirty">输入已更改，图中仍为上次生成结果</div>}
 {selected===-1&&<div className="changeLine">{delta||methods[t.previous.model]+' → '+methods[t.model]}<span>同一参照复核</span></div>}
 <Viewer {...{a,b,baseName,outName,mode,setMode,part,setPart:I,full,setFull:F}} compare={compare}/>
 <div className="versionLine"><div className="row"><div ref={versionRow} className="versions">{t.versions.map((r,i)=><button title={r.reason} key={i} disabled={!!busy} className={i===t.active?'picked':''} onClick={()=>selectVersion(i)}><b>{fmt(i)}</b><small>{!i?'首稿':r.kept?round(mae(r.values,t.target)):'沿用'}</small></button>)}</div>
 <div className="flex basis"><label>基准<select aria-label="选择对比基准" disabled={!!busy} value={selected} onChange={e=>{update({base:+e.target.value});if(mode==='single')setMode('diff')}}>{t.previous&&<option value={-1}>{t.previous.name}</option>}{refView&&<option value={-2}>参照袖山</option>}{t.versions.map((_,i)=><option key={i} value={i}>{fmt(i)}</option>)}</select></label><Icon label="回到首稿" disabled={!!busy} onClick={()=>{update({active:0,base:0});Z('single');msg('已回到首稿，其他版本仍保留')}}><RotateCcw/></Icon></div></div>
 </div>
 <div className="summary row"><div className="flex metrics"><div><small>袖山均差 · mm</small><strong>{compare&&selected!==-2&&<><del>{round(aError)}</del><ArrowRight size={14}/></>}<span className={errorNow<aError?'green':''}>{round(errorNow)}</span></strong></div><div><small>±5 mm 内</small><strong>{compare&&selected!==-2&&<><del>{hits(base.values,t.target)}</del><ArrowRight size={14}/></>}{hits(v.values,t.target)} / 3</strong></div><div><small>参照来源</small><button className="source" disabled={!!busy} onClick={changeCurrentRef}><span>{t.refSource}</span><PencilLine/></button></div></div>
 <button className="secondary" onClick={()=>{alert('');M('rules')}} disabled={!!busy}><BookMarked/>检验复用</button></div>
 <div className="inspector"><div className="row">
 <div className="insTabs">{[['diff','尺寸偏差'],['ecx','进化记录'],['cap','袖山曲线']].map(([k,x])=><button aria-pressed={tab===k} onClick={()=>T(k)} key={k}>{x}</button>)}<button disabled={!!busy} onClick={()=>M('timelog')}>工时返工{t.logsByVersion?.[t.active]&&<Check size={12}/>}</button></div>
 <button className="link" onClick={changeCurrentRef} disabled={!!busy}><Target/>版师复核</button></div>
 <div className="inspectBody" key={tab}>
 {tab==='diff'?<CompareTable one={prior} two={cur} t={t} showPart={()=>{I(b.sleeveIndex);if(mode==='single'&&compare)setMode('diff')}}/>:tab==='cap'?<><CapChart one={prior} two={cur} refLine={t.reference?t.reference.cap:b.ref}/><p className="note">橙色为基准，蓝色为当前稿{!t.reference||t.reference.cap?'，绿色为参照曲线':'。复核表仅含三项量值'}。</p><ProfileTable versions={t.versions} reference={t.reference?t.reference.cap:b.ref} selected={t.active} target={t.target}/></>:<>
 <div className="row recHead"><b>{busy||'本单累计 '+t.versions.slice(1).reduce((n,x)=>n+x.tried,0)+' 个候选'}</b><button className="link" onClick={()=>M('bench')}>历史 77 轮 <ArrowUpRight/></button></div>
 {t.versions.map((x,i)=><button className={i===t.active?"record currentRecord":"record"} disabled={!!busy} key={i} onClick={()=>selectVersion(i)}><span>{fmt(i)}</span><b className={i&&x.kept?'green':''}>{i?x.kept?'保留':'沿用':'起点'}</b><span>{x.reason}{i>0?'。淘汰 '+x.rejected+' / '+x.tried:''}</span><strong>{round(mae(x.values,t.target))} mm</strong></button>)}
 </>}
 </div></div>
 <footer><span>{t.demo?'开源示例 · ':''}同款三项复核，不代表跨款准确率</span><button className="quiet" onClick={()=>M('about')}>不含缝份 · 勿直接裁剪 <CircleHelp/></button></footer>
 </>}</section></div></main>
 {busy&&<div className="progress"><span/>{busy}<button onClick={()=>stop.current=true}>停止</button></div>}
 {toast&&!modal&&<div className="toast" role="status">{toast}</div>}
 <input type="file" hidden multiple ref={file} onChange={e=>{readFiles(Array.from(e.target.files),fileMode.current);e.target.value=''}}/>
 {drag&&<div className="drop" onDragLeave={()=>H(false)}><FileInput size={35}/>松开以导入文件</div>}
 {modal&&<Dialog key={modal} close={close} wide={['bench','rules','image','new'].includes(modal)||modal==='exchange'} title={({new:'新建打版任务',image:'款式图',import:'导入资料',export:'导出纸样',ref:'版师复核',bench:'跨款验证与实验记录',rules:'ECX 进化经验库',pref:'工作台偏好',task:'管理任务',timelog:'工时与返工记录',exchange:'分片 DXF 试改与回读',help:'改版指令',about:'输入、计算与验收范围',candidates:'五种方法对照'})[modal]}>
 {toast&&modal==='rules'&&<div className="notice files" role="status">{toast}</div>}
 {modal==='new'&&<><p className="note">选择与款式图最接近的原型。可以导入资料或直接调整尺寸。</p><div className="choices">{D.styles.map(st=><button key={st.id} onClick={()=>fresh(st)}><Flats style={st}/><b>{st.title} · {st.id}</b></button>)}</div><button className="quiet" onClick={()=>{let x=seed(s);add(x)}}><Play/>重新回放当前原型示例</button></>}
 {modal==='task'&&<form onSubmit={e=>{e.preventDefault();let title=new FormData(e.currentTarget).get('title').trim();if(title)update({title});close()}}><label>任务名称<input required maxLength={60} className="manage" name="title" defaultValue={t.title}/></label><div className="row"><button type="button" className="secondary" onClick={()=>{const x={...t,id:uid(),title:t.title+' · 副本'};if(picURL)pic(p=>({...p,[x.id]:picURL}));add(x)}}><Copy/>复制</button><button className="primary">保存</button></div><details><summary>删除任务</summary><p className="note">删除此任务和它的历史版本，保留已保存的经验。</p><button className="danger" type="button" onClick={()=>{let list=db.tasks.filter(x=>x!==t);if(!list.length)list=[blank(s)];store({...db,current:list[0].id,tasks:list});reset();if(!list[0].versions.length)Go('input')}}><Trash2/>确认删除此任务</button></details></form>}
 {modal==='import'&&<><button className="importBox" onClick={()=>chooseFile()}><Upload/><b>选择文件或拖到这里</b><span>资料只在当前浏览器中处理</span></button><h3>款式图</h3><p className="note">JPG、PNG、WebP，供目视参考。请手选原型，刷新后需重选图片。</p><h3>成衣尺寸</h3><p className="note">单码 Excel、CSV、TSV、TXT、JSON 或带文字层的 PDF。支持胸围、衣长、袖长和全肩宽，厘米或毫米。</p><button className="link" onClick={()=>saveFile(template(t.form),'成衣尺寸.csv','text/csv')}><Download/>下载尺寸表示例</button><h3>版师参照</h3><p className="note">带三项袖山尺寸的复核表，或带 ZIYOR_CAP / SLEEVE_CAP 开放折线的毫米制 DXF。只读取指定图层。试改整份分片文件请从「DXF 试改」打开。</p><button className="link" onClick={()=>saveFile(referenceTemplate(t.target||s.truth),'袖山复核.csv','text/csv')}><Download/>下载复核表示例</button><p className="note">每类一份。图片、PDF、DXF、XLSX 各限 15 MB，其余 2 MB。</p></>}
 {modal==='image'&&<><img className="bigPicture" src={picURL} alt="款式附件"/><div className="row"><button className="secondary" onClick={()=>{pic({...picture,[t.id]:null});close()}}>移除图片</button><button className="primary" onClick={()=>chooseFile('image')}>替换</button></div></>}
 {modal==='export'&&<><p className="note">{s.id} · {fmt(t.active)} · {b.parts.length} 个版块。{dirty?'输入尚未重新生成，导出上次结果。':''}净样仅供审阅，未校验配缝、放码和面料。</p>{[['exchange','服装分片 DXF · AAMA 试导','每片独立图块，单码净样，无缝份和放码表'],['DXF','整款净样 DXF','通用 CAD 可编辑折线，含独立袖山参考线'],['versions','版本对照 CSV','每轮三项尺寸、误差、候选和去留'],['sizes','本单尺寸表 CSV','可重新导入的成衣尺寸'],['review','当前袖山复核表 CSV','可修改后导入作为版师参照'],['json','纸样与计算记录 JSON','轮廓、量值和各轮结果']].map(([k,x,d])=><button className="fileRow" key={k} onClick={()=>exportDoc(k)}><FileDownIcon/><span><b>{x}</b><small>{d}</small></span><Download/></button>)}</>}
 {modal==='ref'&&<Review t={t} truth={b.truth} upload={()=>chooseFile('ref')} clear={()=>changeRef(null)} apply={changeRef}/>}
 {modal==='rules'&&<Rules t={t} rules={rules} put={rules=>store(d=>({...d,rules}))} notify={msg} repeat={r=>{let x={...blank(getStyle(r.sid),r.name+' · 试用'),m:r.m};try{add(first(x,rules,'套用已启用的同款经验'));msg('新任务已独立生成')}catch(e){close();error(e)}}}/>}
 {modal==='exchange'&&<ExchangePanel parts={b.parts} fileName={(t.caseID||s.id)+'_'+fmt(t.active)}/>}
 {modal==='timelog'&&<TimeLog t={t} update={update} close={close}/>}
 {modal==='bench'&&<Bench/>}
 {modal==='candidates'&&<Candidates t={t} select={candidate}/>}
 {modal==='help'&&<><p className="note">本机按明确的部位、数值和单位解析指令。选择后可以编辑，再点击发送。</p>{['袖长缩短 2 cm','胸围增加 2 cm，肩宽增加 1 cm','衣长改为 '+round(+t.form.length+1,1)+' cm','并排对比','运行自进化','导出纸样'].map(x=><button className="cmd" key={x} onClick={()=>{update({text:x});close()}}>{x}<ArrowUpRight/></button>)}</>}
 {modal==='pref'&&<><h3>对比方式</h3><p className="note">按你在此浏览器的使用次数推荐。可设置为下次打开任务的默认视图。</p>{[['diff','叠图'],['pair','并排'],['wipe','滑动'],['single','输出']].sort((a,b)=>(db.modes[b[0]]||0)-(db.modes[a[0]]||0)).map(([k,label],i)=><button className="cmd" key={k} onClick={()=>{store({...db,pref:k});Z(k);msg('已设为默认视图')}}>{label} · {db.modes[k]||0} 次 {!i&&db.modes[k]?' · 常用':''}{(db.pref||'diff')===k&&<Check/>}</button>)}<p className="note">{privateMode?'存储不可用，请下载结果防止丢失。':'任务尺寸、文件名和规则保存在当前浏览器，清除站点数据后会丢失。不会上传资料。'}</p><button className="link" onClick={()=>M('about')}>了解工作台</button></>}
 {modal==='about'&&<><h3>从原型生成净样</h3><p className="note">款式图供人工选型，胸围为腋下整圈估值，衣长取前片高度，袖长含克夫，肩宽取两肩端水平距。尺寸允许在原型上下 20% 内调整。仅支持所列四种原型，插肩袖暂不支持。</p><p className="note">{s.note}</p><h3>复核与复用</h3><p className="note">开源基准来自 FreeSewing，改尺后按袖窿总长缩放为联动模板。ECX 以当前三项复核值定向校正袖山，保留均差下降且最大偏差不增的候选，其他部件沿用输入。三项命中不等于轮廓、工艺或工时达标。请另行验证样衣。</p><div className="flex"><a href="NOTICE.txt" target="_blank">纸样许可</a><a href="UI-LICENSES.txt" target="_blank">组件许可</a><a href="vendor/PDFJS-NOTICE.txt" target="_blank">PDF.js</a><a href="https://github.com/lzehao63-svg/ziyor-pattern-lab" target="_blank" rel="noreferrer">GitHub ↗</a></div></>}
 </Dialog>}
 </div>
}
const FileDownIcon=FileText
function Root(){
 const active=()=>location.hash==='#whole'||(!location.hash&&window.__wholeStart==='whole')
 const [show,go]=use(active)
 useEffect(()=>{const update=()=>go(active());window.addEventListener('hashchange',update);return()=>window.removeEventListener('hashchange',update)},[])
 const [opened,visited]=use(!show)
 useEffect(()=>{if(!show)visited(true)},[show])
 return <>{(opened||!show)&&<div hidden={show} inert={show}><Workbench/></div>}{show&&<WholePage/>}</>
}
createRoot(document.getElementById('root')).render(<Root/>)
