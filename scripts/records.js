// All ID-only providers must explicitly mark the profile public and return the requested ID.
// No user account identifiers or teammate names survive this boundary.
import {HEX_LIMIT,cleanID,validID,verifiedHex,normal,isHex} from './core.js'

const fail=reason=>{throw Error(reason)}
const fold=id=>cleanID(id).toLowerCase()
const area=r=>/^[A-Z][A-Z0-9_]{1,15}$/.test(r||'')&&typeof r==='string'
const num=x=>Number.isSafeInteger(x)&&x>0&&x<=1000000?x:0
function identity(input,id){
 if(!validID(id))fail('invalid')
 if(input?.visibility!=='public')fail('private')
 if(input.example||input.source==='demo'||!validID(input.player)||fold(input.player)!==fold(id)||!area(input.region))fail('format')
}
function safeRow(raw){
 if(!raw||!isHex(raw)||raw.incomplete||!/^[1-9][0-9]{0,19}$/.test(String(raw.id)))return null
 const row=normal(raw)
 if(!row)return null
 if(row.others)for(const other of row.others){other.name='匿名玩家';other.peer=''}
 return row
}
const endCodes=['target','end','repeat','limited','interrupted']
export function readPublicReport(wire,id){
 identity(wire,id)
 if(wire?.format!=='haido-public/1'||!Array.isArray(wire.rows)||wire.rows.length>HEX_LIMIT||!endCodes.includes(wire.stop))fail('format')
 const rows=verifiedHex(wire.rows.map(safeRow).filter(Boolean))
 if(!rows.length||rows.length!==wire.rows.length||(wire.stop==='target'&&rows.length!==HEX_LIMIT))fail('format')
 if(!Number.isSafeInteger(wire.updated)||wire.updated<1262304000000||wire.updated>Date.now()+86400000)fail('format')
 const seen=Math.max(rows.length,num(wire.checked))
 return {source:'live',channel:'direct',direct:true,own:false,player:cleanID(wire.player),region:wire.region,rows,
  ended:wire.stop==='end',partial:!['end','target'].includes(wire.stop),stop:wire.stop,
  seen,issues:[],serverN:rows.length,localN:0,updated:wire.updated}
}
// Page sources supply newest-first rows. A partial response is never marked as the last page.
export async function collectPublic(id,page,progress=()=>{},signal){
 if(!validID(id))fail('invalid')
 const found=new Map(),checked=new Set(),cursors=new Set()
 let cursor='',stop='limited',region='',player='',seen=0,n=0,updated=0,lastTs=Infinity,sorted=true
 for(;;){
  if(signal?.aborted)fail('cancel')
  if(cursors.has(cursor)){stop='repeat';break}
  if(++n>400){stop='limited';break}
  cursors.add(cursor)
  let data
  try{data=await page({id:cleanID(id),cursor,limit:HEX_LIMIT,signal})}
  catch(err){
   if(signal?.aborted)fail('cancel')
   if(!found.size||!['timeout','unavailable','rate','regional','interrupted'].includes(err.message))throw err
   stop='interrupted';break
  }
  if(signal?.aborted)fail('cancel')
  identity(data,id)
  if(region&&region!==data.region)fail('changed')
  if(!Array.isArray(data.rows)||data.rows.length>2500)fail('format')
  region=data.region;player=cleanID(data.player)
  updated=updated||numTime(data.updated)
  const initial=checked.size
  for(const raw of data.rows){
   if(!raw||!/^[1-9][0-9]{0,19}$/.test(String(raw.id)))continue
   const gid=String(raw.id)
   if(checked.has(gid))continue
   checked.add(gid)
   const g=safeRow(raw)
   if(!g)continue
   if(lastTs<g.ts)sorted=false
   lastTs=g.ts
   found.set(gid,g)
  }
  seen=Math.max(seen,checked.size,num(data.checked))
  progress(Math.min(HEX_LIMIT,found.size),seen)
  if(data.limited){stop='limited';break}
  if(found.size>=HEX_LIMIT&&sorted){stop='target';break}
  if(data.end===true){stop=found.size>=HEX_LIMIT?'target':'end';break}
  if(!data.rows.length&&data.next===undefined){stop='limited';break}
  if(data.rows.length&&initial===checked.size){stop='repeat';break}
  if(typeof data.next!=='string'||!data.next||data.next.length>512){stop='limited';break}
  cursor=data.next
 }
 if(!found.size)fail(seen?'no_mode':'no_history')
 const rows=verifiedHex([...found.values()])
 return {format:'haido-public/1',visibility:'public',region,player,stop,rows,checked:seen,updated:updated||Date.now()}
}
function numTime(t){return Number.isSafeInteger(t)&&t>1262304000000&&t<Date.now()+86400000?t:0}

