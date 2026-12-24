// A separate record type for screenshots: missing fields stay missing.
// There is no synthetic champion, date, game ID or damage total.
const field=n=>n===null||n===undefined||n===''?'':/^\d{1,3}$/.test(String(n))?String(+n):''
export const tidy=s=>String(s||'').normalize('NFKC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,48)
export function rowOf(v={}){
 return {hero:tidy(v.hero).slice(0,20),result:['胜','负'].includes(v.result)?v.result:'',k:field(v.k),d:field(v.d),a:field(v.a),time:tidy(v.time).slice(0,22)}
}
function result(s){
 const win=/胜利|获胜|WIN\b|VICTORY|(?:^|[ |])胜(?:[ |]|$)/i.test(s)
 const loss=/失败|战败|负场|LOSS\b|LOSE\b|DEFEAT|(?:^|[ |])负(?:[ |]|$)/i.test(s)
 return win===loss?'':win?'胜':'负'
}
const toNum=v=>v.replace(/[IOolLi|]/g,c=>/[oO]/.test(c)?'0':'1')
const kdaRe=/(?:^|[^\dA-Za-z/])([0-9OoIl]{1,3})\s*[/／∕\\]\s*([0-9OoIl]{1,3})\s*[/／∕\\]\s*([0-9OoIl]{1,3})(?![\d/])/gi
const labelTime=s=>s.match(/(?:^|[^\d/.\-])((?:(?:20\d\d[.\-/])?\d{1,2}[.\-/月]\d{1,2}日?|今天|昨天|前天)\s+[\d]{1,2}:[0-5]\d(?!\d))/)?.[1]?.replace(/\s+/g,' ')||''
export function parsePalm(raw,db){
 const lines=String(raw||'').normalize('NFKC').split(/[\n;；]+/).map(x=>x.trim()).filter(Boolean)
 const names=[]
 for(const row of Object.values(db?.champ||{})){
  for(const word of row.slice(0,3))if(typeof word==='string'&&word.length>=2)names.push([word.toLowerCase(),row[0]])
 }
 names.sort((a,b)=>b[0].length-a[0].length)
 const hero=s=>names.find(x=>s.replace(/\s+/g,'').toLowerCase().includes(x[0]))?.[1]||''
 const seen=new Set(),rows=[]
 let prev=''
 for(const [i,line] of lines.entries()){
  const s=line.replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g,'$1')
  const arr=[...s.matchAll(kdaRe)].filter(m=>/\d/.test(m[0])&&!/\b20\d{2}\/\d/.test(m[0]))
  if(!arr.length){
   if(result(s))prev=s
   else if(hero(s)||labelTime(s))prev=(prev+' '+s).slice(-96)
   continue
  }
  for(const [n,m] of arr.entries()){
   const start=n?m.index:0,end=arr[n+1]?.index||s.length
   const chunk=s.slice(start,end),time=labelTime(chunk)||labelTime(prev)
   const k=toNum(m[1]),d=toNum(m[2]),a=toNum(m[3])
   if([k,d,a].some(x=>!Number.isInteger(+x)||+x>199))continue
   const signature=[time,k,d,a].join('-')
   if(time&&seen.has(signature))continue
   if(time)seen.add(signature)
   const namestr=hero(chunk)||hero(prev)
   const next=lines[i+1]||''
   const nextOutcome=!Array.from(next.matchAll(kdaRe)).length&&/^(?:胜利|失败|战败|获胜)$/.test(next)
   const outcome=result(chunk)||result(prev)||(nextOutcome?result(next):'')
   rows.push(rowOf({hero:namestr,result:outcome,k,d,a,time}))
   prev=''
   if(rows.length>=300)return rows
  }
 }
 return rows
}
export function checkRows(input){
 if(!Array.isArray(input)||!input.length||input.length>2000)throw Error('请先添加至少一场海斗记录。')
 return input.map((raw,i)=>{
  const row=rowOf(raw||{})
  const fields=['k','d','a']
  if(!row.result)throw Error('请核对第 '+(i+1)+' 场的胜负。')
  if(fields.some(k=>raw?.[k]!==''&&raw?.[k]!=null&&row[k]===''))throw Error('第 '+(i+1)+' 场的击杀、死亡或助攻超出范围。')
  if(!fields.every(k=>row[k]!=='')&&!fields.every(k=>row[k]===''))throw Error('第 '+(i+1)+' 场请填全击杀、死亡、助攻，或全部留空。')
  return row
 })
}
export function palmStats(input){
 const rows=checkRows(input)
 const n=rows.length,w=rows.filter(r=>r.result==='胜').length,known=rows.filter(r=>r.k!=='')
 const total=f=>known.reduce((v,r)=>v+Number(r[f]),0)
 const k=total('k'),d=total('d'),a=total('a')
 const tally=new Map()
 for(const r of rows)if(r.hero){
  const x=tally.get(r.hero)||{hero:r.hero,n:0,w:0}
  x.n++;x.w+=Number(r.result==='胜');tally.set(r.hero,x)
 }
 const heroes=[...tally.values()].sort((a,b)=>b.n-a.n||b.w-a.w)
 const best=known.slice().sort((x,y)=>+y.k-x.k||+y.a-x.a||+x.d-y.d)[0]
 const avg=x=>known.length?(x/known.length).toFixed(1):'—'
 const score=known.length?((k+a)/Math.max(1,d)).toFixed(2):'—'
 const rate=(w*100/n).toFixed(1)+'%'
 const title=!known.length?'海斗记录员':+avg(a)>=25?'团战指挥官':+avg(k)>=15?'收割专家':+score>=4?'峡谷常胜客':heroes.length>=8?'全能探险家':'极地冒险家'
 return {rows,n,w,l:n-w,rate,known:known.length,k,d,a,avg:[avg(k),avg(d),avg(a)].join(' / '),score,heroes,best,title}
}
export function palmFile(x){
 if(!x||x.format!=='hex-palm/1'||!Array.isArray(x.rows))throw Error('无法识别掌盟战绩文件。')
 return {format:'hex-palm/1',player:tidy(x.player),rows:checkRows(x.rows),updated:Number.isSafeInteger(x.updated)&&x.updated>0?x.updated:Date.now()}
}
