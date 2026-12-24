// Public records only. No raw ID goes into query strings, referrers, logs or cookies.
import {cleanID,validID} from './core.js'
import {readPublicReport} from './records.js'
import {publicLookup} from './gateway.js'
const utf8=new TextEncoder()
const fail=key=>{throw Error(key)}
const hash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('')
export async function indexKey(id){
 if(!validID(id))fail('invalid')
 if(!globalThis.crypto?.subtle)fail('old_browser')
 return hash(utf8.encode('haido/v1/id/'+cleanID(id).toLowerCase()))
}
async function resource(path,limit,signal){
 if(signal?.aborted)fail('cancel')
 const controller=new AbortController(),abort=()=>controller.abort(),timer=setTimeout(abort,24000)
 signal?.addEventListener('abort',abort,{once:true})
 try{
  const response=await fetch(path,{method:'GET',signal:controller.signal,cache:'no-cache',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
  if(!response.ok)fail('directory_down')
  if(Number(response.headers.get('content-length'))>limit)fail('too_large')
  const reader=response.body?.getReader()
  if(!reader)fail('directory_down')
  const chunks=[];let total=0
  try{
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    total+=value.byteLength
    if(total>limit){await reader.cancel();fail('too_large')}
    chunks.push(value)
   }
  }finally{reader.releaseLock()}
  const bytes=new Uint8Array(total)
  let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length}
  return bytes
 }catch(e){
  if(signal?.aborted)fail('cancel')
  fail(e.message==='too_large'?'too_large':'directory_down')
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
const parse=bytes=>{try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{fail('format')}}
async function getIndex(signal){
 const index=parse(await resource('records/index.json',4*1024*1024,signal))
 if(index?.format!=='haido-index/1'||typeof index.reports!=='object'||!index.reports||Array.isArray(index.reports))fail('format')
 return index
}
export async function availability(){
 if(globalThis.location?.protocol==='file:')return {offline:true}
 const index=await getIndex()
 return {count:Object.keys(index.reports).length,until:index.gateway?.enabled===true&&Number.isSafeInteger(index.gateway.until)?index.gateway.until:0}
}
export async function directoryLookup(id,progress,signal){
 if(!validID(id))fail('invalid')
 if(globalThis.location?.protocol==='file:')fail('not_indexed')
 progress('查找公开战报','正在按完整游戏 ID 匹配已收录的记录',10)
 const key=await indexKey(id)
 const index=await getIndex(signal)
 if(!Object.hasOwn(index.reports,key)){
  if(index.gateway?.enabled===true&&index.gateway.until>Date.now())return publicLookup(id,index.gateway.publicKey,progress,signal)
  fail('not_indexed')
 }
 const digest=index.reports[key]
 if(typeof digest!=='string'||!/^[0-9a-f]{64}$/.test(digest))fail('format')
 progress('已找到玩家','正在核对海斗战绩，最多 1,000 场',55)
 const raw=await resource('records/'+digest+'.json',8*1024*1024,signal)
 if(await hash(raw)!==digest)fail('format')
 if(signal?.aborted)fail('cancel')
 const doc=readPublicReport(parse(raw),id)
 return {...doc,channel:'index',direct:true}
}
