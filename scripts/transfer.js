// Only the two paired browsers have the random key. The relay sees an opaque URL and ciphertext.
// No account tokens, settings, URLs, files or executable instructions are accepted from the peer.
import {archive,readArchive,validID,cleanID} from './core.js'

export const LIFE=6*60*60000, OFFER=5*60000
const CHARS='23456789ABCDEFGHJKLMNPQRSTUVWXYZ', MAX=32*1024*1024
const encode=new TextEncoder(), decode=new TextDecoder()
const b=s=>encode.encode(s)
const fail=s=>{throw Error(s)}
const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
const rnd=n=>crypto.getRandomValues(new Uint8Array(n))
export const newCode=()=>Array.from(rnd(26),x=>CHARS[x%32]).join('')
export const compact=s=>String(s??'').trim().toUpperCase().replace(/[\s-]/g,'')
export const isCode=s=>typeof s==='string'&&/^[2-9A-HJ-NP-Z]{26}$/.test(s)
const isId=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s)
const wait=t=>new Promise(r=>setTimeout(r,t))
const safeInt=n=>Number.isSafeInteger(n)&&n>=0&&n<10000000?n:0
export function supported(){return !!globalThis.crypto?.subtle&&typeof AbortController==='function'}
export async function makeBox(code){
 if(!isCode(code))fail('pair_code')
 if(!supported())fail('old_browser')
 const base=await crypto.subtle.importKey('raw',b(code),'HKDF',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:b('hex-report/v1'),info:b('encrypted message')},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 const root=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b('hex-report/route/'+code))))
 return {root,key}
}
export async function collect(stream,max){
 const r=stream.getReader(),parts=[];let n=0
 try{
  while(true){
   const {done,value}=await r.read()
   if(done)break
   n+=value.byteLength
   if(n>max){await r.cancel();fail('too_large')}
   parts.push(value)
  }
 }finally{r.releaseLock()}
 const out=new Uint8Array(n);let i=0
 for(const v of parts){out.set(v,i);i+=v.length}
 return out
}
async function pack(box,tag,obj,zip){
 const iv=rnd(12)
 let data=b(JSON.stringify(obj))
 if(data.length>MAX)fail('too_large')
 const compressed=zip&&data.length>12000&&typeof CompressionStream==='function'
 if(compressed)data=await collect(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip')),MAX)
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:b('hr1/'+tag+'/'+Number(compressed))},box.key,data)
 const out=new Uint8Array(13+encrypted.byteLength)
 out[0]=compressed?1:0;out.set(iv,1);out.set(new Uint8Array(encrypted),13)
 return out
}
async function unpack(box,tag,raw,max){
 if(raw.length<30||raw[0]>1)fail('pair_invalid')
 try{
  let bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.subarray(1,13),additionalData:b('hr1/'+tag+'/'+raw[0])},box.key,raw.subarray(13))
  if(raw[0])bytes=await collect(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),max)
  if(bytes.byteLength>max)fail('too_large')
  return JSON.parse(decode.decode(bytes))
 }catch(e){fail(e.message==='too_large'?'too_large':'pair_invalid')}
}
export async function io(box,tag,signal,ms,obj,max=8192,zip=false){
 const send=obj!==undefined
 const address=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b(box.root+'/'+tag))))
 const body=send?await pack(box,tag,obj,zip):undefined
 const ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,ms)
 signal?.addEventListener('abort',abort,{once:true})
 try{
  if(signal?.aborted)fail('cancel')
  const response=await fetch('https://ppng.io/hex-v1-'+address,{
    method:send?'POST':'GET',body,credentials:'omit',referrerPolicy:'no-referrer',
    headers:send?{'Content-Type':'text/plain'}:{},redirect:'error',cache:'no-store',signal:ctrl.signal
  })
  if(!response.ok)fail(response.status===429?'rate':'relay')
  const data=await collect(response.body,send?2500:max+64)
  if(send){
   if(!/Sent successfully/i.test(decode.decode(data)))fail('relay')
   return
  }
  return await unpack(box,tag,data,max)
 }catch(e){
  if(signal?.aborted)fail('cancel')
  if(ctrl.signal.aborted)fail('pair_timeout')
  if(['too_large','pair_invalid','rate'].includes(e.message))throw e
  fail('relay')
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
const lost=new Set(['changed','login','offline','restart','expired','absent','session','rights','bridge'])
const clientErrors=new Set([...lost,'too_large','rate','timeout','private','no_history','no_mode','not_found','client','regional','format','unavailable','invalid','cancel'])
function cleanReport(obj){
 const result=readArchive(obj)
 if(obj.example||obj.rows.length!==result.rows.length||!result.rows.every(row=>/^\d{1,20}$/.test(row.id))||!(/^[A-Z0-9]{2,14}$/.test(result.region)))fail('format')
 return {...archive(result),own:obj.own===true,serverN:safeInt(obj.serverN),localN:safeInt(obj.localN),unavailable:safeInt(obj.unavailable),partial:!!obj.partial,ended:!!obj.ended,channel:obj.channel==='regional'?'regional':'client'}
}
function reportFrom(x){
 const raw=cleanReport({...archive(x),...{own:x.own,serverN:x.serverN,localN:x.localN,unavailable:x.unavailable,partial:x.partial,ended:x.ended,channel:x.channel}})
 return raw
}
export async function join(code,signal){
 const box=await makeBox(compact(code)),id=hex(rnd(16)),key=newCode()
 await io(box,'offer',signal,22000,{id,key,kind:'take'})
 const current=await makeBox(key)
 const reply=await io(current,'accept-'+id,signal,22000)
 if(reply?.id!==id||reply.kind!=='allow')fail('pair_invalid')
 return {key,expires:Date.now()+LIFE}
}
export async function remoteLookup(s,id,update,signal){
 if(!s||Date.now()>=s.expires)fail('need_pc')
 if(id!==null&&!validID(id))fail('invalid')
 const box=await makeBox(s.key),uid=hex(rnd(16))
 update('正在联系游戏电脑','请保持游戏大厅、电脑配对页和本页开启',null)
 const request={id:uid,kind:'report',player:id===null?null:cleanID(id),zip:typeof DecompressionStream==='function'}
 await io(box,'request',signal,24000,request)
 update('已连接游戏电脑','正在查询可见战绩，首次同步可能需要几分钟',null)
 const end=Date.now()+15*60000
 for(let frame=0;frame<104&&Date.now()<end;frame++){
  const x=await io(box,'response-'+uid+'-'+frame,signal,76000,undefined,MAX)
  if(!x||x.id!==uid)fail('pair_invalid')
  if(x.kind==='error')fail(clientErrors.has(x.reason)?x.reason:'client')
  if(x.kind==='progress'){
   const n=safeInt(x.count)
   update('正在整理战绩',n?'已检查 '+n+' 场，正在核对记录':'游戏电脑正在核对战绩，请保持网页开启',null)
   continue
  }
  if(x.kind!=='result')fail('pair_invalid')
  const doc=cleanReport(x.data)
  if(id===null&&!doc.own)fail('changed')
  return {...readArchive(doc),...doc,source:'live',remote:true}
 }
 fail('pair_timeout')
}
export async function leave(s){
 if(!s||s.expires<=Date.now())return
 await io(await makeBox(s.key),'request',null,5000,{kind:'disconnect',id:hex(rnd(16))})
}
async function receive(box,name,signal,until,onState){
 let errors=0
 while(!signal.aborted&&Date.now()<until){
  try{
   const item=await io(box,name,signal,Math.min(76000,until-Date.now()))
   if(item&&isId(item.id))return item
  }catch(e){
   if(signal.aborted)fail('cancel')
   if(e.message==='pair_timeout'){errors=0;continue}
   if(++errors>5)fail(e.message)
   onState?.('retry')
   await wait(Math.min(12000,errors*2000))
  }
 }
 fail(signal.aborted?'cancel':'pair_expired')
}
export async function host({code,guard,lookup,signal,onState,until=Date.now()+OFFER}){
 const account=await guard()
 if(!account)fail('login')
 let box=await makeBox(code)
 const hello=await receive(box,'offer',signal,until,onState)
 if(hello.kind!=='take'||!isCode(hello.key))fail('pair_invalid')
 box=await makeBox(hello.key)
 if(account!==await guard())fail('changed')
 await io(box,'accept-'+hello.id,signal,23000,{id:hello.id,kind:'allow'})
 const expiry=Date.now()+LIFE
 onState('paired',expiry)
 const seen=new Set()
 let windowStart=0,n=0
 while(Date.now()<expiry&&!signal.aborted){
  const req=await receive(box,'request',signal,expiry,onState)
  if(seen.has(req.id))continue
  seen.add(req.id)
  if(req.kind==='disconnect')return
  if(req.kind!=='report')continue
  let frame=0
  const reply=(obj)=>io(box,'response-'+req.id+'-'+frame++,signal,24000,{...obj,id:req.id},8192,req.zip===true)
  if(Date.now()-windowStart>60000){windowStart=Date.now();n=0}
  const active=new AbortController(),end=()=>active.abort()
  const tm=setTimeout(end,Math.max(1,Math.min(expiry-Date.now(),14*60000)))
  signal.addEventListener('abort',end,{once:true})
  try{
   if(++n>8)fail('rate')
   const player=req.player
   if(player!==null&&(typeof player!=='string'||player.length>48||!validID(player)))fail('invalid')
   if(account!==await guard())fail('changed')
   onState('working',expiry)
   let count=0
   const result=Promise.resolve().then(()=>lookup(player,(title,m)=>{
    const a=String(m).match(/(?:已检查|已核实|已核对)\s*([0-9,]+)/)
    if(a)count=Number(a[1].replace(/,/g,''))
   },active.signal)).then(data=>({data}),err=>({err}))
   while(!active.signal.aborted){
    let timer
    const item=await Promise.race([result,new Promise(r=>{timer=setTimeout(r,15500)})])
    clearTimeout(timer)
    if(item?.err)throw item.err
    if(item?.data){
     if(signal.aborted||active.signal.aborted||Date.now()>=expiry)fail('cancel')
     if(account!==await guard())fail('changed')
     if(player===null&&!item.data.own)fail('changed')
     await reply({kind:'result',data:reportFrom(item.data)})
     break
    }
    await reply({kind:'progress',count})
   }
  }catch(e){
   if(signal.aborted)fail('cancel')
   if(clientErrors.has(e.message))await reply({kind:'error',reason:e.message}).catch(()=>{})
   if(lost.has(e.message))throw e
  }finally{
   clearTimeout(tm);end();signal.removeEventListener('abort',end)
  }
  onState('paired',expiry)
 }
 if(!signal.aborted)fail('pair_expired')
}
