// No account credentials on the public site. Requests are one-shot and bound to this service.
import {cleanID,validID,HEX_LIMIT} from './core.js'
import {readPublicReport} from './records.js'
import {newCode,makeBox,io,collect,supported} from './transfer.js'
const utf=new TextEncoder()
const safeErr=new Set(['not_found','private','no_mode','no_history','invalid','service_off','rate','service_busy','format','limited','cancel'])
const reject=name=>{throw Error(name)}
export const commandLabel=utf.encode('haido-report-lookup-v1')
const opts={name:'RSA-OAEP',hash:'SHA-256'}
const encryptOpts={name:'RSA-OAEP',label:commandLabel}
export async function publicService(publicKey){
 if(!supported())reject('old_browser')
 if(typeof publicKey!=='string'||!/^[A-Za-z0-9_-]{512}$/.test(publicKey))reject('format')
 const key=await crypto.subtle.importKey('jwk',{kty:'RSA',n:publicKey,e:'AQAB',alg:'RSA-OAEP-256',ext:true},opts,false,['encrypt'])
 const tag=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode('haido-inbox/v1/'+publicKey))),a=>a.toString(16).padStart(2,'0')).join('')
 return {key,url:'https://ppng.io/haido-inbox-v1-'+tag}
}
async function submit(url,body,signal){
 const ac=new AbortController(),stop=()=>ac.abort()
 if(signal?.aborted)reject('cancel')
 signal?.addEventListener('abort',stop,{once:true})
 const timer=setTimeout(stop,9000)
 try{
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain'},body,signal:ac.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error'})
  if(!response.ok)reject(response.status===429?'rate':response.status===400||response.status===409?'service_busy':'service_off')
  const bytes=await collect(response.body,2048)
  if(!/Sent successfully/i.test(new TextDecoder().decode(bytes)))reject('service_off')
 }catch(e){if(signal?.aborted)reject('cancel');reject(safeErr.has(e.message)?e.message:'service_off')}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',stop)}
}
export async function publicLookup(id,n,progress,signal){
 if(!validID(id))reject('invalid')
 if(signal?.aborted)reject('cancel')
 const player=cleanID(id),{key,url}=await publicService(n)
 const secret=newCode(),box=await makeBox(secret)
 const request={v:1,player,secret,time:Date.now(),zip:typeof DecompressionStream==='function'}
 const raw=utf.encode(JSON.stringify(request))
 if(raw.byteLength>318)reject('invalid')
 const body=await crypto.subtle.encrypt(encryptOpts,key,raw)
 progress('查找玩家','正在连接公开战绩服务',6)
 await submit(url,body,signal)
 const end=Date.now()+7*60000
 for(let frame=0;frame<50&&Date.now()<end;frame++){
  let x
  try{x=await io(box,'direct/'+frame,signal,frame===0?18000:39000,undefined,8*1024*1024)}
  catch(e){if(signal?.aborted||e.message==='cancel')reject('cancel');reject(e.message==='rate'?'rate':'service_off')}
  if(x.kind==='error')reject(safeErr.has(x.reason)?x.reason:'service_off')
  if(x.kind==='result')return readPublicReport(x.report,player)
  if(x.kind!=='progress')reject('format')
  const seen=Number.isSafeInteger(x.seen)&&x.seen>=0&&x.seen<=1000000?x.seen:0
  const count=Number.isSafeInteger(x.count)&&x.count>=0&&x.count<=HEX_LIMIT?x.count:0
  progress('核对公开海斗战绩',seen?'已检查 '+seen.toLocaleString('zh-CN')+' 场，找到 '+count.toLocaleString('zh-CN')+' 场有效海斗':'按游戏 ID 匹配玩家，只读取公开战绩',Math.min(97,10+count*.087))
 }
 reject('service_off')
}

