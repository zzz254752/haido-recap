export const modes=[2400,2401,2403,2405,2410,2450,3240,3270,3280]
export const fmt=n=>Number(n||0).toLocaleString('zh-CN',{maximumFractionDigits:1})
export const percent=(n,total)=>total?Number((n*100/total).toFixed(1))+'%':'—'
export const dt=(ts,fmt='MD')=>{
 const d=new Date(ts+8*3600000), p=x=>String(x).padStart(2,'0')
 const m=p(d.getUTCMonth()+1)+'/'+p(d.getUTCDate()),y=d.getUTCFullYear()
 return fmt==='YMD'?y+'/'+m:fmt==='day'?y+'-'+m.replace('/','-'):fmt==='time'?p(d.getUTCHours())+':'+p(d.getUTCMinutes()):fmt==='YM'?y+'.'+p(d.getUTCMonth()+1):m
}
export const playtime=seconds=>Math.floor(seconds/60)+'分'+String(seconds%60).padStart(2,'0')+'秒'
export const timeSpans=['凌晨','清晨','午后','傍晚','晚上']
export const spanLabels=['0–5 时','5–11 时','11–17 时','17–20 时','20–24 时']
export const dayNames=['周日','周一','周二','周三','周四','周五','周六']
export const cleanID=id=>String(id||'').normalize('NFC').trim().replace(/＃/g,'#').replace(/\s*#\s*/g,'#')
export const validID=v=>/^[^#\/\\\x00-\x1f]{1,32}#[a-zA-Z0-9\u4e00-\u9fff]{1,12}$/u.test(cleanID(v))
const short=(s,n)=>String(s||'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,n)
const int=(v,m=1e8)=>Number.isSafeInteger(v)&&v>=0&&v<=m?v:0
const ids=(a,n)=>Array.isArray(a)?a.slice(0,n).map(x=>int(x,999999)).filter(Boolean):[]
const uniq=arr=>[...new Set(arr)]
export const isHex=g=>modes.includes(g.mode)||g.hex===true
export const settled=rows=>rows.filter(g=>!g.incomplete&&g.sec>=240)
export const HEX_LIMIT=1000
export function verifiedHex(rows){return settled(merge(rows).filter(isHex)).slice(0,HEX_LIMIT)}
export const pickMode=(rows,scope)=>scope==='all'?rows:rows.filter(g=>scope==='hex'?isHex(g):String(g.mode)===scope)
export function pickPeriod(rows,period,now=Date.now()){
 if(period==='all')return rows
 if(period==='1000')return settled(rows).slice(0,HEX_LIMIT)
 if(period==='20'||period==='100'||period==='500')return rows.slice(0,Number(period))
 if(period==='year')return rows.filter(g=>dt(g.ts,'day').slice(0,4)===dt(now,'day').slice(0,4))
 if(/^\d{4}\.\d\d$/.test(period))return rows.filter(g=>dt(g.ts,'YM')===period)
 return rows.filter(g=>g.ts>=now-parseInt(period)*86400000)
}
export function normal(row,wide=false){
 if(!row||typeof row!=='object'||(!wide&&!isHex(row))||!Number.isInteger(row.mode)||row.mode<0||row.mode>100000||!int(row.ch,10000)||!/^[\w-]{1,40}$/.test(row.id)||!row.id||!Number.isSafeInteger(row.ts)||row.ts<1262304000000||row.ts>Date.now()+86400000||!Number.isInteger(row.sec)||row.sec<0||row.sec>86400||((row.sec<240||row.incomplete===true)&&!wide)||typeof row.win!=='boolean'||!['k','d','a'].every(k=>Number.isInteger(row[k])&&row[k]>=0&&row[k]<=1000))return null
 const g={id:String(row.id),ts:row.ts,ch:row.ch,sec:row.sec,mode:row.mode,win:row.win,items:ids(row.items,7),aug:uniq(ids(row.aug,6).filter(x=>x!==3176))}
 if(row.incomplete===true||row.sec<240)g.incomplete=true
 if(row.hex===true&&!modes.includes(row.mode))g.hex=true
 for(let k of ['k','d','a','triple','quad','penta','damage','taken','heal','gold','crit','multi','streak'])g[k]=int(row[k])
 if(Array.isArray(row.others)&&row.others.length===9&&row.others.every(x=>x&&typeof x.ally==='boolean'&&int(x.ch,10000))&&row.others.filter(x=>x.ally).length===4)g.others=row.others.map(p=>({name:short(p.name,15),peer:short(p.peer,32),ally:p.ally,ch:p.ch,items:ids(p.items,7),kills:int(p.kills),damage:int(p.damage),...(Number.isInteger(p.deaths)&&Number.isInteger(p.assists)?{deaths:int(p.deaths),assists:int(p.assists),gold:int(p.gold),aug:ids(p.aug,6)}:{})}))
 return g
}
export function merge(...sets){
 let byId=new Map()
 for(const group of sets)for(let r of group){
  const g=normal(r,true)
  if(!g)continue
  const old=byId.get(g.id)
  if(old?.others&&!g.others)g.others=old.others
  byId.set(g.id,g)
 }
 return Array.from(byId.values()).sort((a,b)=>b.ts-a.ts||b.id.length-a.id.length||b.id.localeCompare(a.id))
}
export function readArchive(input){
 if(!['hex-recap/1','hex-recap/2'].includes(input?.format)||!Array.isArray(input.rows)||!validID(input.player))throw Error('bad_file')
 const rows=merge(input.rows)
 if(!rows.length)throw Error('bad_file')
 return {player:cleanID(input.player),region:short(input.region,16),own:false,level:int(input.level,5000),icon:int(input.icon),rows,source:input.example?'demo':'file',updated:int(input.updated,1e14),seen:Math.max(rows.length,int(input.seen,1e6)),cap:!!input.cap}
}
export function archive(p){
 return {format:'hex-recap/2',player:p.player,region:p.region,level:p.level,icon:p.icon,updated:p.updated,seen:p.seen,example:p.source==='demo',cap:p.cap,rows:p.rows}
}
export function group(list,key){
 let map=new Map()
 for(let g of list)for(let id of uniq([key(g)].flat().filter(x=>x!==undefined&&x!==null))){
  let e=map.get(id)||{id,n:0,w:0,k:0,d:0,a:0,damage:0,played:g.ts}
  e.n++;e.w+=+g.win;e.k+=g.k;e.d+=g.d;e.a+=g.a;e.damage+=g.damage;e.played=Math.max(e.played,g.ts)
  map.set(id,e)
 }
 return Array.from(map.values()).map(e=>({...e,wr:e.w/e.n,kda:(e.k+e.a)/Math.max(1,e.d)})).sort((a,b)=>b.n-a.n||b.w-a.w||b.played-a.played)
}
const hour=g=>new Date(g.ts+28800000).getUTCHours()
const span=g=>[5,11,17,20,24].findIndex(h=>hour(g)<h)
const best=(arr,key)=>arr.reduce((a,b)=>a[key]>=b[key]?a:b)
export function buildType(parts,catalog){
 let ap=0,ad=0,apCount=0,adCount=0
 for(const i of parts){
  const val=catalog.item[i]
  if(!val||val[1]<1800||val[4])continue
  if(val[2]>0){apCount++;ap+=val[2]}
  if(val[3]>0){adCount++;ad+=val[3]}
 }
 if(apCount>=2&&ap>ad&&apCount>adCount)return 'ap'
 if(adCount>=2&&ad>ap&&adCount>apCount)return 'ad'
 return 'other'
}
export function analyse(rows,db){
 if(!rows.length)throw Error('empty')
 const games=settled(rows).sort((a,b)=>b.ts-a.ts)
 if(!games.length)throw Error('empty')
 const n=games.length,totals={}
 for(const k of ['k','d','a','sec','penta','quad','triple','damage','taken','heal','gold','win'])totals[k]=games.reduce((s,g)=>s+Number(g[k]||0),0)
 const champs=group(games,g=>g.ch),augs=group(games,g=>g.aug),items=group(games,g=>g.items.filter(i=>db.item[i]?.[1]>=1800&&!db.item[i]?.[4])),shoes=group(games,g=>g.items.filter(i=>db.item[i]?.[4]))
 const days=group(games,g=>dt(g.ts,'day')),months=group(games,g=>dt(g.ts,'YM')).sort((a,b)=>a.id.localeCompare(b.id))
 const weekdays=group(games,g=>new Date(g.ts+8*3600000).getUTCDay()),hours=group(games,span)
 let streak=0,winMax=0,lossMax=0,life=0,daysMax=0,last=-1
 for(const g of games){streak=g.win?Math.max(0,streak)+1:Math.min(0,streak)-1;winMax=Math.max(winMax,streak);lossMax=Math.max(lossMax,-streak)}
 for(const day of days.map(x=>Date.parse(x.id)).sort((a,b)=>a-b)){life=day-last===86400000?life+1:1;daysMax=Math.max(daysMax,life);last=day}
 const full=games.filter(g=>g.others?.length===9)
 const style=[22,35,48].map(ch=>({ch,ally:0,enemy:0,other:0,ad:0,me:0,mine:0}))
 const friends=new Map(),foes=new Map()
 let shares=0,teamKills=0,contributed=0,topDmg=0
 for(const g of games){
  const self=style.find(s=>s.ch===g.ch)
  if(self){self.mine++;if(buildType(g.items,db)==='ap')self.me++}
  if(!g.others)continue
  const mates=g.others.filter(x=>x.ally)
  shares+=g.damage/Math.max(1,g.damage+mates.reduce((s,m)=>s+m.damage,0))
  teamKills+=g.k+mates.reduce((s,m)=>s+m.kills,0);contributed+=g.k+g.a
  if(g.damage&&mates.every(x=>x.damage<g.damage))topDmg++
  for(const p of g.others){
   const s=style.find(x=>x.ch===p.ch)
   if(s){let type=buildType(p.items,db);s[type==='ap'?(p.ally?'ally':'enemy'):type]++}
   if(!p.peer)continue
   const map=p.ally?friends:foes, v=map.get(p.peer)||{name:p.name,n:0,w:0,ch:p.ch,latest:g.ts}
   v.n++;v.w+=+g.win;map.set(p.peer,v)
  }
 }
 const repeated=m=>[...m.values()].filter(x=>x.n>=2).sort((a,b)=>b.n-a.n||b.latest-a.latest)
 const kda=(totals.k+totals.a)/Math.max(1,totals.d),wr=totals.win/n
 const title=totals.penta>0?'五杀收藏家':winMax>=6?'连胜发动机':totals.taken>1.36*totals.damage&&totals.taken>0?'雪桥守护者':totals.a>=totals.k*3&&totals.a?'团战编织者':totals.k/n>=12?'深渊收割者':champs.length/n>.75&&n>=8?'全能探险家':kda>=4?'不倒的传说':'雪桥漫游者'
 return {games,n,totals,wr,kda,title,champs,augs,items,shoes,days,months,hours,weekdays,winMax,lossMax,daysMax,full:full.length,style,friends:repeated(friends),foes:repeated(foes),share:full.length?shares/full.length:null,kp:teamKills?Math.min(1,contributed/teamKills):null,topDmg,peaks:Object.fromEntries(['damage','taken','heal','k','a','sec','gold','crit','penta'].map(k=>[k,best(games,k)]))}
}
export function sample(){
 let seed=4219
 const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
 const pick=arr=>arr[rnd(arr.length)]
 const pool=[103,103,103,103,222,222,222,81,81,157,157,99,99,555,238,22,63,64,51,21,18,84,80,236,17,48,35,11,8,91,161,432,25,101,40,13,126,150,134,202,498,145,110,43,27,86,89,201]
 const mages=[103,99,63,17,84,161,8,432,25,101,40,13,134,43,27]
 const games=[]
 for(let i=0;i<128;i++){
  const ch=pick(pool),mage=mages.includes(ch),ts=Date.UTC(2026,11,18,14,21)-Math.floor(i/4)*86400000*3-rnd(16)*3600000-i*60000
  const win=rnd(100)<53, sec=rnd(850)+550
  let k=rnd(15)+(win?6:1),d=rnd(10)+4,a=rnd(23)+8
  const ap=[3089,6655,6653,3100,3157,3135,4628,4645,2503],ad=[3031,3072,6672,3036,3094,3085,6676,3078,6692,3153]
  const roll=(arr,n)=>{let c=arr.slice();return Array.from({length:n},()=>c.splice(rnd(c.length),1)[0])}
  const others=Array.from({length:9},(_,j)=>{
   const pch=pick(pool),fr=j===0&&i%3===0
   return {ally:j<4,peer:fr?'f01':'sp'+rnd(700),name:fr?'晚···风':'雪···',ch:pch,items:[22,35,48].includes(pch)?roll(rnd(10)>4?ap:ad,4):[],kills:rnd(18)+2,damage:rnd(43000)+8000}
  })
  games.push({id:'example-'+i,ts,sec,win,ch,k,d,a,damage:Math.round((1400+rnd(1400))*sec/60),taken:rnd(30000)+10800,heal:rnd(8800)+500,gold:rnd(13000)+8000,mode:2400,penta:i===15||i===84?1:0,quad:i%12===0?1:0,triple:rnd(3),crit:mage?0:rnd(1300),multi:i===15||i===84?5:3,items:[...roll(mage?ap:ad,3+rnd(3)),mage?3020:3006],aug:roll([1022,1134,1029,1030,1195,1048,1053,1133,1129,1238,1336,1373,2129,1346,1047,1225,1205],3+rnd(3)),others})
 }
 return {player:'极光小狐狸#2026',source:'demo',level:218,region:'HN1',rows:merge(games),seen:128,updated:Date.UTC(2026,11,19)}
}
