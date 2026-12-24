import {normal,merge,archive,readArchive,validID,cleanID,dt} from './core.js'
export const localBase='http://127.0.0.1:17369'
export const local=globalThis.location?.origin===localBase
export const keyId=id=>cleanID(id).toLowerCase().replace(/\s+/g,'')
export async function ask(arg,signal){
 const timer=new AbortController()
 const id=setTimeout(()=>timer.abort(),arg.op==='link'?160000:32000)
 const cancel=()=>timer.abort()
 if(signal?.aborted)cancel()
 signal?.addEventListener('abort',cancel)
 try{
  const response=await fetch(localBase+'/api',{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json','X-Hex-Recap':'1'},body:JSON.stringify(arg),signal:timer.signal})
  const v=await response.json()
  if(!response.ok||v.error)throw Object.assign(new Error(v.error||'client'),{fromClient:true})
  return v
 }catch(e){
  if(signal?.aborted)throw Error('cancel')
  if(e.fromClient)throw e
  throw Error(e.name==='AbortError'?'timeout':'bridge')
 }finally{clearTimeout(id);signal?.removeEventListener('abort',cancel)}
}
export async function fetchReport(id,update,signal,req=ask){
 const p=await req(id?{op:'resolve',id:cleanID(id),history:true}:{op:'resolve',self:true,history:true},signal)
 if(!p.session||!p.player||!validID(p.player))throw Error('format')
 const rows=[],session=p.session,issues=[],ids=new Set()
 let region='',seen=0,modes=0,cap=false,ended=false,channel='client',serverN=0,localN=0,unavailable=0,skipped=0,partial=false
 function add(group){
  let n=0
  for(const raw of group||[]){
   const g=normal(raw,true)
   if(!g||ids.has(g.id))continue
   ids.add(g.id);rows.push(g);n++
  }
  return n
 }
 function checkAbort(){if(signal?.aborted)throw Error('cancel')}
 async function read(op){
  for(let tries=0;;tries++){
   checkAbort()
   try{return await req({op,session},signal)}
   catch(e){
    if(!['regional','timeout','client','bridge','offline'].includes(e.message)||tries>=2)throw e
    update('连接暂时中断','已保留 '+rows.length+' 场，正在第 '+(tries+1)+' 次重试',null)
    await new Promise(r=>setTimeout(r,1100*(tries+1)))
   }
  }
 }
 for(let i=0;;i++){
  checkAbort()
  update('读取可见历史',i?('已检查 '+seen+' 场'+(rows.length?' · 已到 '+dt(rows.at(-1).ts,'YMD'):'')+' · 正在读取下一页'):'正在连接游戏大区，核对玩家身份',null)
  let pg
  try{pg=await read('page')}
  catch(e){
   if(!rows.length||['cancel','expired','changed','private','session'].includes(e.message))throw e
   partial=true;issues.push(e.message==='rate'?'遇到查询频率限制，稍后可重新查询':'大区查询中途停止，可重新查询补全');break
  }
  seen=pg.seen||seen;modes+=pg.modes||0;skipped=pg.skipped||0
  if(pg.region)region=pg.region
  if(pg.source)channel=pg.source
  const n=add(pg.rows)
  if(pg.duplicate||(!n&&pg.rows?.length)){cap=true;break}
  if(pg.stop){ended=!!pg.end;break}
  if(!pg.rows?.length&&!pg.seen)throw Error('format')
 }
 serverN=rows.length
 if(!p.history&&channel==='client'&&rows.length)issues.push('连接器版本较旧，升级后可查大区历史')
 if(p.history&&p.own&&!partial){
  let progress
  try{
   do{
    checkAbort()
    update('核对本机旧对局',progress?'已核对 '+(progress.refs-progress.remaining)+' / '+progress.refs+' 个编号，补回 '+progress.added+' 场':'比对游戏日志、回放和 WeGame 对局编号',progress?80+14*(progress.refs-progress.remaining)/Math.max(1,progress.refs):null)
    progress=await read('supplement')
    localN+=add(progress.rows);seen=progress.seen||seen;unavailable=progress.unavailable||0
   }while(!progress.stop)
  }catch(e){
   if(['cancel','expired','changed','private'].includes(e.message))throw e
   partial=true;issues.push('本机旧对局未全部核对，可稍后重试')
  }
 }
 if(!rows.length)throw Object.assign(new Error(!seen?'no_history':modes?'invalid_games':'no_mode'),{seen})
 const missing=channel==='client'?rows.filter(r=>!r.others&&!r.incomplete):[]
 let bad=0,miss=0
 for(let i=0;i<missing.length;i++){
  checkAbort()
  const row=missing[i]
  update('统计英雄与同场玩家','正在读取十人详情 · '+(i+1)+' / '+missing.length,94+5*i/missing.length)
  try{
   const detail=await req({op:'detail',id:row.id,session},signal)
   const others=normal({...row,others:detail.others},true)?.others
   if(!others)throw Error('no_detail')
   row.others=others;miss=0
  }catch(e){
   if(e.message==='cancel')throw e
   bad++;miss++
   if(miss>=3||['rate','bridge','timeout','offline','expired'].includes(e.message))break
  }
 }
 checkAbort()
 if(bad)issues.push('部分十人详情暂时不可用')
 if(skipped)issues.push(skipped+' 场数据不全或无法匹配玩家，未计入')
 update('整理战报','已核实 '+rows.length+' 场不重复对局',100)
 return {source:'live',player:p.player,region,own:p.own,icon:p.icon,level:p.level,rows:merge(rows),seen,channel,ended,partial,serverN,localN,unavailable,cap,issues,updated:Date.now()}
}
const access=()=>new Promise((resolve,reject)=>{
 if(!window.indexedDB)return reject(Error('storage'))
 const conn=indexedDB.open('hex-recap-archive',1)
 conn.onupgradeneeded=()=>conn.result.createObjectStore('profiles')
 conn.onerror=()=>reject(Error('storage'))
 conn.onsuccess=()=>resolve(conn.result)
})
async function run(write,fn){
 const db=await access()
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('profiles',write?'readwrite':'readonly')
   const req=fn(tx.objectStore('profiles'))
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=tx.onerror=()=>reject(Error('storage'))
  })
 }finally{db.close()}
}
export const storedProfiles=async()=> (await run(false,x=>x.getAll())).sort((a,b)=>b.updated-a.updated).map(p=>({player:p.player,n:p.rows.length,updated:p.updated,region:p.region}))
export async function saved(id){
 const obj=await run(false,x=>x.get(keyId(id)))
 return obj?{...readArchive(obj),source:'saved',own:obj.own===true}:null
}
export const erase=id=>run(true,x=>x.delete(keyId(id)))
export async function remember(p){
 if(p.source==='demo')return
 await run(true,x=>x.put({...archive(p),own:!!p.own},keyId(p.player)))
}
export function combine(p,prior){
 if(!prior||keyId(prior.player)!==keyId(p.player)||p.source==='demo'||p.region&&prior.region&&p.region!==prior.region)return p
 const rows=merge(prior.rows,p.rows)
 return {...p,rows,extra:rows.length-p.rows.length,updated:Math.max(p.updated||0,prior.updated||0)}
}
export function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
export const safeName=s=>String(s).replace(/[\\/:*?"<>|]/g,'_').slice(0,50)


