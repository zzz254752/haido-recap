import {paths} from './icons.js'
import {modes,isHex,fmt,percent,dt,playtime,timeSpans,spanLabels,dayNames,group,buildType} from './core.js'
export const el=id=>document.getElementById(id)
export const ico=(name,size=18)=>'<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||paths.sparkles)+'</svg>'
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export const button=(act,title,icon='',cls='subbtn')=>'<button class="'+cls+'" data-act="'+act+'">'+(icon?ico(icon):'')+title+'</button>'
export const closeBtn=()=>'<button class="x" data-act="close" aria-label="关闭">'+ico('x',21)+'</button>'
export const rank=(n)=>String(n).padStart(2,'0')
let DB
export function setDb(data){DB=data}
export const hero=i=>DB.champ[i]?.[0]||'英雄 '+i
export const item=i=>DB.item[i]?.[0]||'装备 '+i
export const aug=i=>DB.aug[i]?.[0]||'海克斯 '+i
export const region=x=>({HN1:'艾欧尼亚',HN2:'祖安',HN3:'诺克萨斯',HN4:'班德尔城',HN5:'皮尔特沃夫',HN6:'战争学院',HN7:'巨神峰',HN8:'雷瑟守备',HN9:'裁决之地',HN10:'黑色玫瑰',HN11:'暗影岛',HN12:'钢铁烈阳',HN13:'均衡教派',HN14:'水晶之痕',HN15:'影流',HN16:'守望之海',HN17:'征服之海',HN18:'卡拉曼达',HN19:'皮城警备',WT1:'比尔吉沃特',WT2:'德玛西亚',WT3:'弗雷尔卓德',WT4:'无畏先锋',WT5:'恕瑞玛',WT6:'扭曲丛林',WT7:'巨龙之巢',BGP1:'教育网专区',HN1A:'艾欧尼亚',HN10A:'黑色玫瑰',TJ100:'峡谷之巅'})[x]||x||'国服'
export const big=n=>n>=10000?(n/10000).toFixed(1)+'万':fmt(n)
export const dates=s=>dt(s.games.at(-1).ts,'YMD')+' – '+dt(s.games[0].ts,'YMD')
export const sec2Clock=sec=>Math.floor(sec/60)+':'+rank(sec%60)
export const tile=(type,id,size=40)=>{
 const data=type==='c'?DB.champ[id]:type==='i'?DB.item[id]:DB.aug[id], name=(type==='c'?hero:type==='i'?item:aug)(id)
 const shape=type==='a'?' '+(data?.[1]||''):''
 return '<span class="tile '+type+shape+'" style="--size:'+size+'px" title="'+esc(name)+'">'+(data?.at(-1)===true?'<img src="assets/'+type+'/'+id+'.png" alt="'+esc(name)+'" loading="lazy">':ico(type==='i'?'sword':type==='a'?'gem':'user',Math.min(26,size*.65)))+'</span>'
}
const caption=(title,icon,extra='')=>'<div class="caption">'+ico(icon,20)+'<h3>'+title+'</h3>'+extra+'</div>'
export function blank(title,desc='',icon='snowflake'){return '<div class="blank">'+ico(icon,28)+'<b>'+title+'</b><span>'+desc+'</span></div>'}
export const tabs=[['概览','layout-grid'],['英雄与出装','swords'],['海克斯','gem'],['活跃时间','calendar-days'],['队友与对手','users'],['对局明细','list']]
export const periods=[['all','全部记录'],['1000','近 1,000 场有效局'],['20','近 20 场'],['100','近 100 场'],['500','近 500 场'],['7d','近 7 天'],['30d','近 30 天'],['90d','近 90 天'],['year','今年']]
export const queueName=mode=>DB.queue?.[mode]||'模式 '+mode
export const scopeName=scope=>scope==='hex'?'海克斯大乱斗':scope==='all'?'全部模式':queueName(scope)
export const choose=(id,label,opts,value,icon='')=>'<label class="range">'+(icon?ico(icon,16):'')+'<select id="'+id+'" aria-label="'+esc(label)+'">'+opts.map(([v,l])=>'<option value="'+esc(v)+'" '+(String(value)===String(v)?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select>'+ico('chevron-down',15)+'</label>'
export function header(p,s,tab,period,stored,scope='all',visible=p.rows){
 const [name,line]=p.player.split('#'),defaultTitle=p.source==='demo'?'示例数据':p.source==='file'?'导入战报':p.source==='saved'?'本地档案':p.channel==='index'?'公开战报':p.direct?'实时查询':p.remote?'异地查询':p.channel==='regional'?'大区战绩':'客户端战绩'
 let f=s?.champs[0]?.id??visible[0]?.ch??p.rows[0]?.ch
 const datesLabel=visible.length?dt(visible.at(-1).ts,'YMD')+' – '+dt(visible[0].ts,'YMD'):'当前范围无记录'
 const months=[...new Set(p.rows.map(g=>dt(g.ts,'YM')))].map(x=>[x,x.replace('.',' 年 ')+' 月'])
 const queues=group(p.rows,g=>g.mode),hexTotal=p.rows.filter(isHex).length
 const scopes=[['all','全部模式 · '+fmt(p.rows.length)]]
 if(hexTotal)scopes.push(['hex','海克斯大乱斗 · '+fmt(hexTotal)])
 for(const q of queues)if(!modes.includes(q.id)||q.n!==hexTotal)scopes.push([q.id,queueName(q.id)+' · '+fmt(q.n)])
 const summary=p.source==='demo'?'演示数据':p.direct?(p.partial?'部分记录':p.channel==='index'?'已收录':'公开战绩'):p.partial?'部分记录 · 可重试':p.source==='live'&&p.ended?'已查至末页':p.source==='live'&&p.cap?'客户端页已去重':'来源与范围'
 return '<div class="identity">'+
 '<div class="face">'+tile('c',f,62)+'</div><div class="playerTitle"><div class="titleline"><h2>'+esc(name)+' <small>#'+esc(line)+'</small></h2><span class="tag '+(p.source==='demo'?'demo':'')+'">'+defaultTitle+'</span></div>'+
 '<div class="details"><span>'+esc(region(p.region))+'</span><i>·</i><span>'+datesLabel+'</span>'+(p.source==='demo'?'<i>·</i><span>虚构对局</span>':'')+'</div></div>'+
 '<div class="acts">'+(p.source==='demo'?'':button('save',stored?'已存档':'存到本机',stored?'bookmark-check':'bookmark','toolbtn'))+(s?button('story','播放战报','circle-play','toolbtn play'):'')+button('share','导出','download','toolbtn')+'</div></div>'+
 '<div class="scopeLine"><div class="choices">'+choose('queue','游戏模式',scopes,scope,'swords')+choose('period','统计范围',periods.concat(months),period,'calendar-range')+'</div>'+
 '<button class="sourceBtn '+(p.partial||p.cap?'warn':'')+'" data-act="coverage" title="查看来源与统计范围">'+ico(p.partial||p.cap?'info':'circle-check',16)+'<span>'+summary+'</span><em></em>'+(visible.length===p.rows.length?'共 '+fmt(visible.length)+' 场':'已选 '+fmt(visible.length)+' / '+fmt(p.rows.length)+' 场')+' · 计入 '+fmt(s?.n||0)+' 场'+ico('chevron-right',15)+'</button></div>'+
 '<div class="tabs"><div id="tablist" role="tablist" aria-label="战报章节">'+tabs.map(([t,i],k)=>'<button role="tab" data-tab="'+k+'" aria-selected="'+(tab===k)+'" class="'+(tab===k?'selected':'')+'">'+ico(i,17)+t+'</button>').join('')+'</div>'+(p.source==='live'?button('refresh','更新战绩','refresh-cw','refresh'):p.source==='demo'?button('focus','查我的 ID','search','refresh'):'')+'</div>'
}
const wave=(vals,color,uid)=>{
 const mx=Math.max(...vals,1),mn=Math.min(...vals,0),range=mx-mn||1
 const coords=vals.map((v,i)=>[(i/Math.max(1,vals.length-1))*150,32-((v-mn)/range)*29])
 if(coords.length===1)coords.push([150,coords[0][1]])
 const d='M'+coords.map(([x,y])=>x.toFixed(1)+','+y.toFixed(1)).join(' L')
 return '<svg class="spark" aria-hidden="true" viewBox="0 0 150 36" preserveAspectRatio="none"><defs><linearGradient id="gr'+uid+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".38"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs><path d="'+d+' V36 H0 Z" fill="url(#gr'+uid+')"/><path d="'+d+'" stroke="'+color+'" stroke-width="1.7" vector-effect="non-scaling-stroke" fill="none" stroke-linejoin="round"/></svg>'
}
function overview(s){
 const {n,totals:t,wr,kda}=s,steps=s.games.slice(0,14).reverse()
 const scores=[
  ['swords','对局场次',fmt(n),'共 '+(t.sec/3600).toFixed(1)+' 小时','#7d9dff',steps.map(x=>x.sec)],
  ['trophy','胜率',percent(t.win,n),t.win+' 胜 · '+(n-t.win)+' 负','#4ae1c4',null],
  ['target','KDA',kda.toFixed(2),[t.k,t.d,t.a].map(x=>(x/n).toFixed(1)).join(' / '),'#ba92ff',steps.map(x=>(x.k+x.a)/Math.max(x.d,1))],
  ['flame','场均伤害',fmt(Math.round(t.damage/n)),'最高 '+fmt(s.peaks.damage.damage),'#ffac70',steps.map(x=>x.damage)]
 ]
 return '<div class="metrics">'+scores.map(([i,l,v,caption,color,line],idx)=>'<article class="measure" style="--tone:'+color+'"><div class="label">'+ico(i,18)+l+'</div><strong>'+v+'</strong><p>'+caption+'</p>'+(line?wave(line,color,idx):'<div class="ring" style="--deg:'+(wr*360)+'deg"></div>')+'</article>').join('')+'</div>'+
 '<div class="twocol trendcol"><article class="box chart">'+caption('近期表现','activity','<div class="switch"><button class="on" data-metric="damage">伤害</button><button data-metric="kda">KDA</button><button data-metric="taken">承伤</button></div>')+'<div id="plot">'+plot(s,'damage')+'</div></article>'+
 '<article class="box">'+caption('本命英雄','crown','<button data-tab="1" class="more">全部英雄'+ico('chevron-right',15)+'</button>')+ranking(s.champs.slice(0,4),'c')+'</article></div>'+
 '<div class="twocol"><article class="box">'+caption('常选海克斯','gem','<button data-tab="2" class="more">详情'+ico('chevron-right',15)+'</button>')+ranking(s.augs.slice(0,4),'a')+
 '</article><article class="box">'+caption('高光时刻','sparkles')+'<div class="highlights">'+[['最长连胜',s.winMax+' 场','flame'],['五杀次数',t.penta+' 次','swords'],['四杀次数',t.quad+' 次','zap'],['最高击杀',s.peaks.k.k+' 个','crosshair'],['最高助攻',s.peaks.a.a+' 次','heart-pulse'],['英雄池',s.champs.length+' 位','users-round']].map(([l,v,i])=>'<div>'+ico(i,19)+'<div><b>'+v+'</b><p>'+l+'</p></div></div>').join('')+'</div><div class="typebar">'+ico('award',21)+'战斗称号<strong>'+s.title+'</strong></div></article></div>'+
 '<article class="box recent">'+caption('最近对局','history','<button data-tab="5" class="more">查看明细'+ico('chevron-right',15)+'</button>')+history(s.games.slice(0,5))+'</article>'
}
export function plot(s,metric){
 const list=s.games.slice(0,20).reverse(),vals=list.map(g=>metric==='kda'?+((g.k+g.a)/Math.max(1,g.d)).toFixed(2):g[metric])
 const top=Math.max(1,...vals),unit=metric==='kda'?1:top>12000?5000:500,mx=Math.ceil(top/4/unit)*unit*4
 const W=620,H=153
 const points=vals.map((v,i)=>[list.length===1?W/2:i/(list.length-1)*W,H-v/mx*H])
 const line='M'+points.map(p=>p.join(' ')).join(' L')
 return '<div class="legend"><b class="vwin"></b>胜利<b class="vloss"></b>失败<span>最近 '+list.length+' 场</span></div><div class="graph">'+[4,3,2,1,0].map((v,i)=>'<i style="top:'+i*25+'%"><span>'+big(mx*v/4)+'</span></i>').join('')+
 '<svg class="line" preserveAspectRatio="none" viewBox="0 0 620 153"><defs><linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#6996ff" stop-opacity=".4"/><stop offset="1" stop-color="#6996ff" stop-opacity=".01"/></linearGradient></defs><path d="'+line+' V153 H0 Z" fill="url(#ice)"/><path d="'+line+'" fill="none" stroke="#8aaaff" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>'+
 points.map(([x,y],i)=>{
  const g=list[i],t=dt(g.ts)+' '+hero(g.ch)+' · '+(g.win?'胜':'负')+' · '+fmt(vals[i])
  return '<button class="pt '+(g.win?'vwin':'vloss')+'" style="left:'+x/W*100+'%;top:'+y/H*100+'%" data-game="'+iD(g)+'" aria-label="'+esc(t)+'"><span style="--shift:'+(x<W*.23?'0':x>W*.77?'-100%':'-50%')+'">'+esc(t)+'</span></button>'
 }).join('')+'</div><div class="axis"><span>'+dt(list[0].ts)+'</span><span>对局时间</span><span>'+dt(list.at(-1).ts)+'</span></div>'
}
function ranking(data,type){
 if(!data.length)return blank('暂时没有可统计的记录')
 return '<div class="ranks">'+data.map((a,i)=>'<div class="row"><em>'+rank(i+1)+'</em>'+tile(type,a.id,40)+'<div class="rankname"><strong>'+esc((type==='c'?hero:type==='a'?aug:item)(a.id))+'</strong><span>'+a.n+' 场</span></div><div class="rate"><b>'+percent(a.w,a.n)+'</b><span>胜率</span></div></div>').join('')+'</div>'
}
const iD=g=>esc(g.id)
const badges=(g,size)=>g.aug.map(id=>tile('a',id,size)).join('')
export function history(games){
 return '<div class="games">'+games.map(g=>'<button class="game '+(g.incomplete?'incomplete':g.win?'won':'lost')+'" data-game="'+iD(g)+'"><div class="outcome">'+(g.incomplete?'未计入':g.win?'胜利':'失败')+'<small>'+dt(g.ts)+'</small></div>'+tile('c',g.ch,42)+'<div class="hname">'+esc(hero(g.ch))+'<small>'+esc(queueName(g.mode))+'</small></div><div class="score">'+g.k+' / <span>'+g.d+'</span> / '+g.a+'<small>'+sec2Clock(g.sec)+' · '+((g.k+g.a)/Math.max(1,g.d)).toFixed(2)+' KDA</small></div><div class="mini">'+badges(g,29)+'</div><div class="mini gear">'+g.items.map(i=>tile('i',i,26)).join('')+'</div><div class="damage">'+fmt(g.damage)+'<small>英雄伤害</small></div>'+ico('chevron-right',16)+'</button>').join('')+'</div>'
}
const scoreboard=g=>{
 if(!g.others)return ''
 const people=[{ch:g.ch,ally:true,self:true,kills:g.k,deaths:g.d,assists:g.a,damage:g.damage,items:g.items,aug:g.aug,gold:g.gold},...g.others]
 const mx=Math.max(1,...people.map(x=>x.damage))
 return ['我方','对方'].map((t,j)=>'<h4 class="side-title">'+t+'<small>击杀 / 死亡 / 助攻　·　英雄伤害</small></h4><div class="sideRoster">'+people.filter(x=>x.ally===!j).map(x=>{
  const s=x.deaths===undefined?x.kills+' 击杀':x.kills+' / '+x.deaths+' / '+x.assists
  return '<div class="rosterRow '+(x.self?'self':'')+'">'+tile('c',x.ch,34)+'<div><b>'+esc(hero(x.ch))+'</b><small>'+(x.self?'本人':esc(x.name||'匿名玩家'))+'</small></div><div><b>'+s+'</b><small>'+(x.gold?fmt(x.gold)+' 金':'')+'</small></div><div class="sideDmg">'+fmt(x.damage)+'<i style="--pct:'+100*x.damage/mx+'%;--tone:'+(x.ally?'var(--aqua)':'var(--red)')+'"></i></div><div class="sideGear">'+x.items.map(i=>tile('i',i,22)).join('')+(x.aug?.length?'<span></span>'+x.aug.map(i=>tile('a',i,23)).join(''):'')+'</div></div>'
 }).join('')+'</div>').join('')
}
export function match(g){
 return '<div class="modal-title">'+tile('c',g.ch,46)+'<div><h2>'+esc(hero(g.ch))+' <span class="'+(g.incomplete?'muted':g.win?'good':'bad')+'">'+(g.incomplete?'未计入':g.win?'胜利':'失败')+'</span></h2><p>'+esc(queueName(g.mode))+' · '+dt(g.ts,'YMD')+' '+dt(g.ts,'time')+' · '+playtime(g.sec)+'</p></div></div>'+
 (g.incomplete?'<p class="muted">短局、重开或未正常结算，保留记录，不计入胜率和其他统计。</p>':'')+
 '<div class="miniGrid">'+[['击杀 / 死亡 / 助攻',g.k+' / '+g.d+' / '+g.a],['KDA',((g.k+g.a)/Math.max(1,g.d)).toFixed(2)],['伤害',fmt(g.damage)],['承伤',fmt(g.taken)],['金币',fmt(g.gold)],['治疗',fmt(g.heal)]].map(([t,v])=>'<div><small>'+t+'</small><b>'+v+'</b></div>').join('')+'</div>'+
 [['海克斯强化',g.aug,'a',aug],['终局装备',g.items,'i',item]].filter(x=>x[1].length||x[2]!=='a'||isHex(g)).map(([t,a,k,f])=>'<h4>'+t+'</h4><div class="iconList">'+(a.map(i=>'<span>'+tile(k,i,30)+esc(f(i))+'</span>').join('')||'暂无记录')+'</div>').join('')+scoreboard(g)+
 (g.id.startsWith('shared-')?'':'<p class="muted matchId">对局编号　'+iD(g)+'</p>')
}
export function longRank(data,type,sort='n',limit=24){
 let name=type==='c'?hero:type==='i'?item:aug
 let list=[...data].sort((a,b)=>b[sort]-a[sort]||b.n-a.n)
 if(!list.length)return blank('这段时间还没有相应记录')
 return '<div class="ranktable"><div class="thead"><span>'+(type==='c'?'英雄':type==='a'?'海克斯':'装备')+'</span><span>场次</span><span>胜率</span><span>KDA</span><span>场均伤害</span></div>'+
 list.slice(0,limit).map(x=>'<div class="trow"><div>'+tile(type,x.id,40)+'<b>'+esc(name(x.id))+'</b></div><span>'+x.n+'</span><span class="'+(x.wr>=.5?'good':'')+'">'+percent(x.w,x.n)+'</span><span>'+x.kda.toFixed(2)+'</span><span>'+fmt(Math.round(x.damage/x.n))+'</span></div>').join('')+'</div>'+(list.length>limit?button('moreRank','继续显示（余 '+(list.length-limit)+' 项）','plus','subbtn center'):'')
}
export function breakdown(s,type){
 let data=type==='a'?s.augs:type==='i'?s.items:s.champs
 return '<article class="box detailbox">'+caption(type==='a'?'海克斯强化 · '+data.length+' 种':'英雄与出装',type==='a'?'gem':'swords',type==='a'?'':'<div class="switch"><button data-rank="c" class="'+(type==='c'?'on':'')+'">英雄</button><button data-rank="i" class="'+(type==='i'?'on':'')+'">成装</button></div>')+
 '<div class="linebar"><p>'+(type==='a'?'按终局持有统计，同一局内相同强化只算一次。':type==='i'?'按终局持有统计，计入总价至少 1800 金币的非鞋类装备。':'胜率受场次影响，建议结合使用次数查看。')+'</p><label class="range"><select id="rankSort" aria-label="排序"><option value="n">场次优先</option><option value="wr">胜率优先</option><option value="kda">KDA 优先</option></select>'+ico('chevron-down',16)+'</label></div><div id="rankinner">'+longRank(data,type)+'</div></article>'+
 (type==='i'?'<article class="box">'+caption('常穿的鞋子','zap')+ranking(s.shoes.slice(0,6),'i')+'</article>':'')
}
const bars=(data,titles,labels)=>{
 const max=Math.max(1,...data.map(x=>x.n))
 return '<div class="bars">'+titles.map((t,i)=>{
  let a=data.find(x=>x.id===i)||{w:0,n:0}
  return '<div class="barrow"><div>'+t+'<small>'+(labels?.[i]||'')+'</small></div><div class="rail"><div style="width:'+100*a.n/max+'%"></div></div><small>'+a.n+' 场</small><b>'+percent(a.w,a.n)+'</b></div>'
 }).join('')+'</div>'
}
function schedule(s){
 let d=s.days[0],first=s.games.at(-1).ts,last=s.games[0].ts
 return '<div class="summaryline">'+[['活跃天数',s.days.length+' 天'],['连续活跃',s.daysMax+' 天'],['最忙的一天',d.id.slice(5).replace('-','/')+' · '+d.n+' 场'],['平均用时',playtime(Math.round(s.totals.sec/s.n))]].map(([k,v])=>'<article class="box"><span>'+k+'</span><b>'+v+'</b></article>').join('')+'</div><div class="twocol"><article class="box">'+caption('时段分布','clock-3')+bars(s.hours,timeSpans,spanLabels)+'</article><article class="box">'+caption('每周表现','calendar-days')+bars(s.weekdays,dayNames)+'</article></div><article class="box">'+caption('月度记录','history')+'<div class="linebar"><p>北京时间 · '+dt(first,'YMD')+' 至 '+dt(last,'YMD')+' · 横条表示场次，右侧为胜率</p></div>'+bars(s.months.map((e,i)=>({...e,id:i})),s.months.map(x=>x.id))+'</article>'
}
function social(s){
 let names=['寒冰','小丑','巨魔']
 const encounters=(data,alone)=>data.length?'<div class="ranks">'+data.slice(0,10).map(x=>'<div class="row">'+tile('c',x.ch,42)+'<div class="rankname"><strong>'+esc(x.name||'匿名玩家')+'</strong><span>最近使用 '+hero(x.ch)+'</span></div><div class="rate"><b>'+x.n+' 场</b><span>我方胜率 '+percent(x.w,x.n)+'</span></div></div>').join('')+'</div>':blank('暂未发现多次'+alone+'的玩家','只列出至少相遇 2 场且有可识别记录的玩家。','users')
 if(!s.full)return '<article class="box">'+blank('还没有十人对局详情','仅凭单人战绩无法统计队友、对手和流派。','users')+'</article>'
 return '<div class="summaryline">'+[['十人详情',s.full+' / '+s.n+' 场'],['场均伤害占比',percent(s.share,1)],['参团率',s.kp==null?'—':percent(s.kp,1)],['队内伤害第一',s.topDmg+' 场']].map(([k,v])=>'<article class="box"><span>'+k+'</span><b>'+v+'</b></article>').join('')+'</div>'+
 '<article class="box">'+caption('遇见多少次 AP 寒冰？','snowflake')+'<div class="specials">'+s.style.map((a,i)=>'<div><div>'+tile('c',a.ch,46)+'<div><b>AP '+names[i]+'</b><strong>'+(a.ally+a.enemy)+' 次</strong></div></div><p>队友 '+a.ally+' 次　对手 '+a.enemy+' 次</p><p>物理流 '+a.ad+' 次　不确定 '+a.other+' 次</p><p>自己玩了 '+a.mine+' 局，其中 '+a.me+' 局偏法强</p></div>').join('')+'</div><p class="subnote">根据终局装备估算。法强成装至少两件且数量多于攻击力装，累计法强高于攻击力时记为 AP。混合出装可能无法归类。</p></article>'+
 '<div class="twocol"><article class="box">'+caption('多次并肩的队友','handshake')+encounters(s.friends,'同队')+'</article><article class="box">'+caption('反复遇见的对手','swords')+encounters(s.foes,'对战')+'</article></div><p class="subnote">仅统计已取得十人详情的对局。重复同队不代表主动组队，其他玩家昵称已打码。</p>'
}
export function details(s,games=s?.games||[]){
 const champs=group(games,g=>g.ch).sort((a,b)=>hero(a.id).localeCompare(hero(b.id),'zh-CN'))
 const incomplete=games.filter(g=>g.incomplete).length
 return '<article class="box detailbox">'+caption('对局明细 · '+fmt(games.length)+' 场','list',button('csv','导出表格','download','more'))+
 '<div class="filters">'+choose('outcomes','按胜负筛选',[['all','全部结果'],['win','仅胜利'],['loss','仅失败'],['incomplete','未计入 · '+incomplete]],'all')+
 choose('chFilter','选择英雄',[['all','全部英雄'],...champs.map(x=>[x.id,hero(x.id)+' · '+x.n])],'all')+
 choose('order','时间顺序',[['new','最新在前'],['old','最早在前'],['damage','伤害最高'],['kills','击杀最多']],'new')+
 '<span class="subnote">点开一场可查看详情</span></div><div id="historyList">'+rowsList(games)+'</div></article>'
}
export function rowsList(rows,page=1){
 if(!rows.length)return blank('没有匹配的对局','可切换模式、月份、胜负或英雄。')
 const n=rows.length,pages=Math.ceil(n/25),i=Math.max(1,Math.min(page,pages)),start=(i-1)*25
 const nav=pages<=1?'':'<div class="paging"><span>第 '+(start+1)+'–'+Math.min(n,start+25)+' 场，共 '+fmt(n)+' 场</span><div>'+
 '<button data-page="1" '+(i===1?'disabled':'')+'>首页</button><button data-page="'+(i-1)+'" aria-label="上一页" '+(i===1?'disabled':'')+'>'+ico('chevron-left',16)+'</button>'+
 '<select aria-label="跳转页码" class="pageJump">'+Array.from({length:pages},(_,j)=>'<option value="'+(j+1)+'" '+(i===j+1?'selected':'')+'>'+(j+1)+' / '+pages+'</option>').join('')+'</select>'+
 '<button data-page="'+(i+1)+'" aria-label="下一页" '+(i===pages?'disabled':'')+'>'+ico('chevron-right',16)+'</button><button data-page="'+pages+'" '+(i===pages?'disabled':'')+'>末页</button></div></div>'
 return nav+history(rows.slice(start,start+25))+nav
}
export function renderPanel(s,tab,visible=s?.games||[]){
 if(!visible.length)return blank('所选范围内没有对局','可将统计范围改为“全部记录”或切换游戏模式。','calendar-range')
 if(tab===5)return details(s,visible)
 if(!s)return blank('这段时间没有可计入统计的对局','短局、重开及未正常结束的比赛保留在对局明细。','calendar-range')+details(s,visible)
 return [overview,x=>breakdown(x,'c'),x=>breakdown(x,'a'),schedule,social][tab](s)
}
