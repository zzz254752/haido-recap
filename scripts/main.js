import {isHex,pickMode,pickPeriod,settled,fmt,analyse,sample,archive,cleanID,validID,readArchive,dt} from './core.js'
import {scopeName,queueName,hero,item,aug,header,renderPanel,el,ico,esc,button,closeBtn,plot,match,longRank,breakdown,rowsList,setDb,blank,region} from './view.js'
import {ask,fetchReport,local,localBase,saved,remember,combine,storedProfiles,erase,download,safeName} from './data.js'
import {setupPalm} from './palm.js'
import {setupPortal} from './portal.js'
import {play,poster} from './story.js'
let p,s,scope='all',visible=[],tab=0,period='all',stored=false,active,cred='unknown',last='',rankType='c',limit=24,page=1,timer,files=[]
const input=el('player'),dlg=el('dialog'),submit=el('submit')
const msgs={
 session:'当前大区登录状态失效，请重新进入大厅。',changed:'游戏账号或大区已更换，请重新查询。',regional:'大区服务器未响应，请稍后重试。',
 invalid:'请输入完整的游戏 ID，例如 提莫#12345。',offline:'客户端连接已断开，请回到游戏大厅后再查。',rights:'英雄联盟以管理员权限运行，需在本机确认只读连接。',bridge:'无法连接本机。请先在游戏电脑上启动海斗连接器。',restart:'本机连接已过期，请关闭并重新启动连接器。',absent:'请先启动英雄联盟，登录并进入游戏大厅。',login:'英雄联盟尚未登录完成，请进入大厅后再试。',unavailable:'当前客户端没有提供可用的本地连接，请重启客户端和连接器。',windows:'国服实查需要 Windows 游戏电脑。',client:'客户端暂时没有返回可用数据，请检查大厅连接后重试。',timeout:'读取超时，请稍后重试。',rate:'查询过于频繁，请等一分钟再查。',private:'该玩家的战绩未公开，或当前账号没有查看权限。',not_found:'当前区服未找到该玩家。请核对名字、编号和登录大区。',no_history:'客户端没有返回该玩家可见的战绩。',format:'客户端返回的数据格式暂不支持，未生成报告。',invalid_games:'有海斗记录，但均为重开、时长不足或数据不完整。',expired:'查询已过期或游戏账号已更换，请重新查询。',storage:'浏览器无法读写本地档案，请检查存储权限。',bad_file:'无法识别文件，请选择由海斗档案导出的 JSON 战绩文件。',internal:'本机连接器暂时无法处理，请重新打开连接器。'
}
function toast(t){el('toast').textContent=t;el('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>el('toast').hidden=true,3700)}
function modal(title,body,wide=false){
 el('dialogInner').innerHTML=closeBtn()+(title?'<h2>'+title+'</h2>':'')+body
 dlg.classList.toggle('wide',wide)
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function close(){if(dlg.open)dlg.close()}
function status(code){
 cred=code
 el('status').innerHTML='<i></i>'+(code==='ok'?'国服已连接':code==='loading'?'检查连接':code==='unknown'?'连接国服':code==='rights'?'待授权':'未连接')
 el('status').classList.toggle('ready',code==='ok')
}
async function check(){
 status('loading')
 try{await ask({op:'status'});status('ok')}catch(e){status(e.message)}
}
function connection(){
 if(!local)return portal.connect()
 const ok=cred==='ok'
 modal(ok?'已连接英雄联盟大厅':'连接游戏客户端',
 '<div class="infoBlock">'+ico(ok?'circle-check':'plug-zap',24)+'<div><strong>'+(ok?'可以生成战报':'Windows · 本机只读连接')+'</strong><p>'+(ok?'当前游戏大区支持查询的记录都可以读取。':msgs[cred]||'用 QQ 登录 WeGame，启动英雄联盟并进入大厅。')+'</p></div></div>'+
 '<p>本机只读查询当前大区可见对局。网页不会要求输入 QQ 密码。若提示权限不足，请核对系统弹窗中的程序位置后再授权。</p>'+
 '<div class="modBtns">'+(cred==='rights'?button('unlock','授权只读连接','plug-zap','primary'):'')+button('recheck','检测连接','refresh-cw')+(ok?button('self','我的战报','user-round','primary')+button('localPair','异地配对','plug-zap'):'')+'</div><p class="footlink"><button data-act="stop">关闭本机连接器</button></p>')
}
function help(){
 if(!local)return portal.help()
 modal('如何生成战报', '<div class="qa"><h4>怎么查询其他玩家？</h4><p>进入英雄联盟大厅，输入对方的完整游戏 ID，例如「提莫#12345」。可以查询当前大区中客户端允许查看的玩家，跨区和未公开的战绩可能无法读取。</p><h4>能看到多早的对局？</h4><p>按页读取大区返回的全部可见战绩。查询自己时，还会用本机游戏日志、回放与 WeGame 截图文件名中的对局编号补回旧局。过期或已不可见的记录可能缺失。点击模式旁的场次可查看覆盖范围。建议点「存到本机」。以后在同一个浏览器、同一个网址再次查询时，会自动合并新旧场次并去重。要换设备，请导出战绩文件后导入。</p><h4>本地档案会保存什么？</h4><p>只保存你主动选择的玩家和比赛统计，其他人的昵称会打码。你可以在本地档案中逐一删除。示例使用虚构对局，不会替代查询结果。</p><h4>战报能发给朋友吗？</h4><p>点「导出」保存竖版海报。也可以在「播放战报」里浏览每一页，或导出视频。分享前可隐藏游戏 ID。</p></div><div class="modBtns">'+button('connect','连接国服','plug','primary')+button('method','查看统计口径','info')+'</div>')
}
function method(){
 modal('数据来源与统计口径','<div class="qa"><h4>最近 1,000 场海斗</h4><p>先按对局编号去重，筛选海克斯大乱斗，排除重开、短局及未结算对局，再按时间从新到旧取最多 1,000 场。可见场次不足时按实际数量计算。切换到「全部记录」可以查看已取得的更多历史。</p><h4>统计范围</h4><p>用已登录的客户端向腾讯当前大区逐页查询，遇到空页或重复页停止。仅本人的查询会核对本机留存的对局编号。服务端有保留范围，显示的是可核实的记录。按对局编号去重，支持全部模式、海克斯大乱斗和各模式筛选。时长不足 4 分钟、重开、未正常结算或胜负不明的比赛仅列在明细，不计入统计。训练和自定义可能缺少十人详情。按北京时间划分自然日。</p><h4>胜率与 KDA</h4><p>胜率为胜场除以有效场次。KDA 为总击杀加总助攻，再除以总死亡，死亡为 0 时分母取 1。胜负以每局最终结果为准。战斗称号按五杀、连胜、承伤、助攻等规则生成，仅供娱乐。</p><h4>海克斯、装备与同场玩家</h4><p>按终局持有的强化和装备统计，局内替换的强化可能没有记录。仅完整十人详情参与队友、流派与参团统计。AP、物理流派按至少两件对应属性成装估计，未知装备不会强行归类。参团率为总击杀助攻之和占团队击杀数的比例。没有官方隐藏分。</p><h4>素材和声明</h4><p>英雄和装备资料来自 <a target="_blank" rel="noreferrer" href="https://developer.riotgames.com/docs/lol#data-dragon">Riot Data Dragon 16.24.1</a>，强化资料来自 <a href="https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/zh_cn/v1/cherry-augments.json" target="_blank" rel="noreferrer">CommunityDragon</a>，可能与游戏更新存在时间差。图标使用 Lucide，数字字体使用 Space Grotesk。海斗档案与腾讯及 Riot Games 无隶属或合作关系，相关游戏内容归各自权利人所有。</p></div>')
}
function openDemo(scroll=true){
 close();active?.abort();active=null;busy(false);input.value="";el("clear").hidden=true;p=sample();stored=false;tab=0;period='all';scope='all';el('error').hidden=true;render(true,scroll)
}
function setError(message,helpAct=''){
 el('error').innerHTML=esc(message)+(helpAct?button(helpAct,'查看连接','plug','linkbtn'):'')
 el('error').hidden=false
}
function clearError(){el('error').hidden=true;el('error').replaceChildren()}
function busy(on){
 el('loading').hidden=!on
 el('submit').disabled=on
 el('submit').innerHTML=on?ico('loader-circle',18)+'查询中':local?'生成战报':'查询战报'
 el('profile').hidden=el('panel').hidden=on
 el('lookup').setAttribute('aria-busy',on?'true':'false')
}
function progress(title,msg,n){
 el('loading').innerHTML='<div class="busyBox">'+ico('loader-circle',31)+'<div><h3>'+esc(title)+'</h3><p>'+esc(msg)+'</p><progress aria-label="查询进度" '+(n==null?'':'value="'+n+'"')+' max="100"></progress></div>'+button('cancel','取消')+'</div>'
}
async function lookup(id,update=false){
 close()
 if(active){active.abort();active=null}
 clearError()
 if(id!==null){
  id=cleanID(id)
  if(!validID(id)){setError(msgs.invalid);input.focus();busy(false);return}
  input.value=id;el('clear').hidden=false
 }
 last=id
 const a=new AbortController();active=a
 busy(true)
 progress('正在查找玩家',local?'连接本机英雄联盟客户端':'按完整游戏 ID 核对公开战报与本机档案',4)
 try{
  if(!local){
   const data=await portal.remote(id,progress,a.signal,update)
   if(a.signal.aborted)return
   if(data.source==='saved'){active=null;await use(data,true);return}
   if(data.direct){active=null;await use(data,false);return}
   const old=await saved(data.player).catch(()=>null)
   if(a.signal.aborted)return
   const result=combine(data,old)
   let kept=false
   if(old&&old.region===data.region){try{await remember(result);kept=true}catch{toast('请手动导出备份。')}}
   if(a.signal.aborted)return
   active=null;await use(result,kept);return
  }
  const data=await fetchReport(id,progress,a.signal)
  if(a.signal.aborted)return
  let previous=null
  try{previous=await saved(data.player)}catch{}
  if(a.signal.aborted)return
  p=combine(data,previous)
  stored=false
  if(previous&&previous.region===data.region){try{await remember(p);stored=true}catch{toast('本机档案更新失败，可手动导出备份。')}}
  if(a.signal.aborted)return
  status('ok');tab=0;period=initialPeriod(p);scope=initialMode(p)
  input.value=p.player;el('clear').hidden=false
  busy(false);render(true,true)
 }catch(e){
  if(a.signal.aborted||e.message==='cancel')return
  if(!local){
   if(['need_pc','not_indexed','service_off','directory_down'].includes(e.message)&&id&&!update&&palm.openByPlayer(id))return
   if(!portal.problem(e.message)){
    busy(false);active=null
    const message=msgs[e.message]||msgs.relay
    setError(message)
    el('profile').hidden=true
    el('panel').innerHTML='<div class="publicEmpty">'+ico('search',27)+'<h2>'+esc(id||'我的战报')+'</h2><p>'+esc(e.message==='not_indexed'?'未收录不代表没有比赛。可用自己的战绩文件生成完整战报，也可用掌盟截图生成总结。':message)+'</p><div class="modBtns">'+button('import','导入战绩文件','upload','primary')+button('palm','掌盟截图','image')+button('connect','配对自己的电脑','plug-zap')+button('demo','查看示例','circle-play')+'</div></div>'
   }
   return
  }
  const code=e.message,link=['absent','offline','rights','bridge','restart','unavailable','windows','login'].includes(code)
  if(link)status(code)
  if(['not_found','private','no_history','no_mode','invalid_games'].includes(code))status('ok')
  const message=code==='no_mode'?'最近 '+e.seen+' 场可见对局里未找到海克斯大乱斗。':msgs[code]||msgs.client
  setError(message,link?'connect':'')
  if(link)connection()
  else if(id&&await saved(id).catch(()=>null))modal('暂时无法更新','<p>'+esc(message)+'</p><div class="modBtns">'+button('fallback','查看已保存的战报','archive','primary')+'</div>')
 }finally{if(active===a){busy(false);active=null}}
}
function initialMode(data){return data.rows.some(g=>isHex(g)&&!g.incomplete)?'hex':'all'}
function initialPeriod(data){return initialMode(data)==='hex'?'1000':'all'}
function filtered(){
 return pickPeriod(pickMode(p.rows,scope),period)
}
function render(reset=true,scroll=false){
 if(reset){
  visible=filtered()
  const list=settled(visible)
  s=list.length?analyse(list,DB):null
  if(s)s.scope=scope==='all'&&list.every(isHex)?'海克斯大乱斗':scopeName(scope)
  el('profile').innerHTML=header(p,s,tab,period,stored,scope,visible)
  const current=el('tablist').querySelector('.selected')
  if(current)el('tablist').scrollLeft=Math.max(0,current.offsetLeft-50)
 }else{
  for(const b of el('tablist').children){let on=Number(b.dataset.tab)===tab;b.setAttribute('aria-selected',String(on));b.classList.toggle('selected',on)}
 }
 rankType=tab===2?'a':'c';limit=24;page=1
 const info=[]
 if(p.source==='demo')info.push('当前为虚构示例，查询后将替换为实际战报。')
 else{

  if(p.remote)info.push('已由配对电脑只读查询，仅在当前浏览器显示。')
  if(p.direct)info.push((p.channel==='index'?'已收录公开战报':'公开战绩服务')+' · 数据截至 '+dt(p.updated,'YMD')+'。仅保留最近不超过 1,000 场有效海斗。')
  else if(p.source==='live')info.push((p.channel==='regional'?'大区战绩':'客户端')+' '+fmt(p.serverN)+' 场'+(p.localN?'，本机补回 '+fmt(p.localN)+' 场':'')+(p.extra?'，存档另有 '+fmt(p.extra)+' 场':'')+'。')
  info.push('去重后共 '+fmt(p.rows.length)+' 场，含 '+fmt(p.rows.filter(isHex).length)+' 场海克斯大乱斗。')
  if(s)info.push('当前范围内 '+fmt(s.full)+' 场有十人详情。')
  if(p.unavailable)info.push(p.unavailable+' 条本机旧记录无法核实。')
  if(p.issues?.length)info.push(p.issues.join('。')+'。')
 }
 const interrupted=!p.direct&&(p.partial||p.cap||p.channel==='client'&&p.source==='live')
 el('panel').innerHTML='<div class="reportBody" role="tabpanel">'+
 (p.direct?'<div class="coverage">'+ico('info',16)+'<span>'+esc(publicNote(p))+'</span>'+button('coverage','查看范围','','more')+'</div>':'')+
 (interrupted?'<div class="coverage">'+ico('info',16)+'<span>'+(p.partial?'查询中断，已显示能核实的对局。':'大区历史暂不可用，仅展示客户端和本机能核实的对局。')+'</span>'+button('refresh','重新查询','','more')+'</div>':'')+
 renderPanel(s,tab,visible)+'</div><div class="sourceNote">'+ico('info',16)+'<span>'+esc(info.join(' '))+'</span></div>'
 if(scroll)el('dashboard').scrollIntoView({behavior:'smooth',block:'start'})
}
function publicNote(data){
 const n=data.serverN
 const detail=data.channel==='index'?'收录于 '+dt(data.updated,'YMD')+'。':'已核对 '+fmt(data.seen)+' 场可见对局。'
 return detail+(data.partial?'数据源未返回完整历史，本次核实 '+fmt(n)+' 场有效海斗。':n===1000?'已取得最近 1,000 场有效海斗。':'实际取得 '+fmt(n)+' 场有效海斗，按实有场次统计。')
}
function coverage(){
 const count=visible.filter(r=>r.incomplete).length
 const live=p.source==='live'
 const source=p.direct?(p.channel==='index'?'已收录公开战报':'实时公开战绩'):live?(p.channel==='regional'?'腾讯大区战绩':'本机客户端'):p.source==='demo'?'虚构示例':p.source==='file'?'导入的本机文件':'已保存的档案'
 const groups=[[source,live?p.serverN:p.rows.length]]
 if(p.direct&&p.seen>p.serverN)groups.unshift(['检查过的对局',p.seen])
 if(live&&p.own)groups.push(['本机旧局补回',p.localN])
 if(p.extra)groups.push(['历史存档追加',p.extra])
 if(!p.direct){
  groups.push(['有效海斗记录',settled(p.rows.filter(isHex)).length])
  groups.push(['合并去重后',p.rows.length],['当前筛选',visible.length],['短局、重开或未结算',count])
 }else if(p.serverN!==visible.length)groups.push(['当前筛选',visible.length])
 groups.push(['计入统计',visible.length-count])
 modal('数据覆盖范围','<p>'+dt(p.rows.at(-1).ts,'YMD')+' 至 '+dt(p.rows[0].ts,'YMD')+' · '+esc(region(p.region))+'</p>'+
 '<div class="sourceList">'+groups.map(([n,k])=>'<div><span>'+n+'</span><b>'+fmt(k)+' 场</b></div>').join('')+'</div>'+
 '<div class="qa">'+
 (p.direct?'<p>'+esc(publicNote(p))+' 同场其他玩家匿名显示。</p>':live?'<p>'+(p.ended?'已逐页查到大区服务返回空页。更早未开放或已过期的记录可能缺失。':p.partial?'本次未能查到末页，重新查询可继续补全。':'客户端只提供近期记录，大区历史未读完。')+'</p>':'')+
 (live&&p.own?'<p>用游戏电脑留存的游戏日志、回放和 WeGame 截图文件名查对局编号，再向游戏客户端核实玩家身份。没有读取截图内容。'+(p.unavailable?'有 '+p.unavailable+' 条编号无法核实，未收录。':'')+'</p>':'')+
 (p.source==='demo'?'<p>示例包含虚构对局，输入游戏 ID 后查看真实记录。</p>':(local?'<p>存到本机后，同浏览器下再次查询会自动合并新旧记录。建议定期导出 JSON 备份。</p>':'<p>点「存到本机」保留在当前浏览器。换设备请先导出 JSON 文件。</p>'))+
 '</div><div class="modBtns">'+button('method','统计口径','info')+(live?button('refresh','更新战绩','refresh-cw','primary'):'')+'</div>')
}
function saveFile(){download(new Blob([JSON.stringify(archive(p))],{type:'application/json'}),safeName(p.player)+'-海斗战绩.json');close()}
function share(){
 modal('导出战报','<p>当前选择 '+esc(scopeName(scope))+'，共 '+fmt(visible.length)+' 场，计入统计 '+fmt(s?.n||0)+' 场。</p>'+(s?'<label class="checkbox"><input type="checkbox" id="mask" checked> 隐藏我的游戏 ID</label>':'')+'<div class="exports">'+
 (s?button('poster','<span><b>竖版海报</b><small>PNG · 1080 × 1920，适合发给朋友</small></span>','image','export')+
 button('video','<span><b>竖屏战报视频</b><small>在当前浏览器录制数据卡片，无声</small></span>','circle-play','export'):'')+
 button('csv','<span><b>对局明细表</b><small>CSV · 当前筛选的 '+fmt(matchList().length)+' 场，适合用 Excel 打开</small></span>','list','export')+
 button('file','<span><b>全部战绩文件</b><small>JSON · 含完整游戏 ID 和 '+fmt(p.rows.length)+' 场记录，供本人备份或导入</small></span>','file-json','export')+'</div>')
}
async function archives(){
 try{files=await storedProfiles()}catch{toast(msgs.storage);return}
 modal('我的档案','<div class="modBtns">'+button('palm','掌盟截图','image')+button('palmList','截图总结','archive')+'</div><p>仅保存在当前浏览器。已存档的玩家再次查询时会自动合并新战绩。</p>'+
 (files.length?files.map((o,i)=>'<div class="fileRow"><button data-index="'+i+'" data-act="load"><b>'+esc(o.player)+'</b><small>'+esc(region(o.region))+' · '+o.n+' 场 · '+dt(o.updated,'YMD')+' 更新</small></button><button data-act="delete" data-index="'+i+'" aria-label="删除本地档案">'+ico('trash-2')+'</button></div>').join(''):blank('还没有完整战报','查询后点击「存到本机」即可保留战绩。','archive'))+'<div class="modBtns">'+button('connect','配对与连接','plug-zap')+button('import','导入战绩','upload')+button('focus','查询玩家','search','primary')+'</div>')
}
async function use(data,keep=true){
 if(!data){toast('该记录已失效');return}
 close();active?.abort();active=null;busy(false);stored=keep;p=data;tab=0;period=initialPeriod(p);scope=initialMode(p);clearError();input.value=p.player;el('clear').hidden=false;render(true,true)
}
async function importFile(f){
 if(!f)return
 try{
  if(f.size>80*1024*1024)throw Error()
  const json=JSON.parse((await f.text()).replace(/^\uFEFF/,''))
  if(json?.format==='hex-palm/1'){palm.loadFile(json);return}
  const obj=readArchive(json)
  await use(combine(obj,await saved(obj.player).catch(()=>null)),false)
  toast('已从文件加载 '+obj.rows.length+' 场记录')
 }catch{toast(msgs.bad_file)}
}
function sortTable(){
 if(!s)return
 let group=rankType==='c'?s.champs:rankType==='a'?s.augs:s.items
 el('rankinner').innerHTML=longRank(group,rankType,el('rankSort').value,limit)
}
function matchList(){
 if(!el('outcomes'))return visible
 const result=el('outcomes').value,ch=el('chFilter').value,sort=el('order').value
 const list=visible.filter(g=>(result==='all'||(result==='incomplete'?g.incomplete:!g.incomplete&&g.win===(result==='win')))&&(ch==='all'||String(g.ch)===ch))
 if(sort==='old')list.reverse()
 if(sort==='damage')list.sort((a,b)=>b.damage-a.damage)
 if(sort==='kills')list.sort((a,b)=>b.k-a.k)
 return list
}
function historyTable(scroll=false){
 el('historyList').innerHTML=rowsList(matchList(),page)
 if(scroll)el('historyList').scrollIntoView({block:'start'})
}
function csv(){
 const games=matchList()
 if(!games.length)return toast('当前筛选没有对局')
 const rows=[['对局编号','北京时间','模式','英雄','结果','时长（秒）','击杀','死亡','助攻','英雄伤害','承伤','治疗','金币','三杀','四杀','五杀','强化','装备','完整十人详情']]
 for(const g of games)rows.push([g.id,dt(g.ts,'YMD')+' '+dt(g.ts,'time'),queueName(g.mode),hero(g.ch),g.incomplete?'未计入':g.win?'胜利':'失败',g.sec,g.k,g.d,g.a,g.damage,g.taken,g.heal,g.gold,g.triple,g.quad,g.penta,g.aug.map(aug).join(' / '),g.items.map(item).join(' / '),g.others?'有':'无'])
 const quote=x=>'"'+String(x).replace(/^[=\-+@\t\r\n]/,m=>"'"+m).replace(/"/g,'""')+'"'
 download(new Blob(['\ufeff',rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'海斗档案-'+(p.source==='demo'?'示例-':'')+games.length+'场明细.csv')
 close();toast('已导出筛选后的 '+games.length+' 场对局')
}
const portal=setupPortal({modal,close,toast,check,msgs,connection,cred:()=>cred,archives,lookup,profile:()=>p,focus:()=>input.focus()})
const palm=setupPalm({modal,close,toast,db:()=>DB,id:()=>input.value})
const actions={
 ...portal.actions,...palm.actions,
 help,method,share,close,coverage,csv,refresh(){lookup(p.own?null:p.player,true)},
 focus(){close();input.focus();el('search').scrollIntoView({behavior:'smooth'})},
 clear(){input.value='';el('clear').hidden=true;input.focus();clearError()},
 cancel(){active?.abort();active=null;busy(false);toast('查询已取消')},
 import(){close();el('import').click()},
 demo(){openDemo()},self(){lookup(null)},connect:connection,
 async recheck(){await check();connection();if(cred==='ok')toast('已连接游戏大厅')},
 async unlock(){
  if(!local)return
  modal('等待系统确认','<p>请在 Windows 用户账户控制弹窗中核对 Python 并确认连接。连接器只查询当前腾讯大区的可见战绩，网页不会收到登录凭据。</p>')
  try{const r=await ask({op:'link'});await check();if(!r.ok||cred!=='ok'){connection();toast('未完成授权，请重启本机连接器');return}
  close();if(last===null||last)lookup(last);else toast('连接成功，可以查询了')}catch{connection()}
 },
 stop(){modal('关闭本机连接器？','<p>关闭后不会退出游戏。若要重新查战绩，请再次双击启动文件。</p><div class="modBtns">'+button('close','取消')+button('stopNow','确认关闭','unplug','primary')+'</div>')},
 async stopNow(){portal.disconnectHost();await ask({op:'stop'});close();status('bridge');toast('已关闭本机连接器')},
 async save(){
  if(stored){archives();return}
  if(p.source==='demo')return
  const old=await saved(p.player).catch(()=>null)
  p=combine(p,old);await remember(p);stored=true;render();toast('已保存到当前浏览器，后续查询将自动合并。')
 },
 saved:archives, async load(b){await use(await saved(files[b.dataset.index].player))},
 async fallback(){await use(await saved(last))},
 delete(b){let i=Number(b.dataset.index);modal('删除此档案？','<p>仅清除浏览器中 '+esc(files[i].player)+' 的本地记录，不影响游戏账号。</p><div class="modBtns">'+button('saved','取消')+'<button data-act="erase" data-index="'+i+'" class="subbtn bad">确认删除</button></div>')},
 async erase(b){let file=files[b.dataset.index];await erase(file.player);if(file.player===p.player){stored=false;render()}await archives()},
 file:saveFile,
 async poster(){let anonymous=el('mask').checked;await poster(p,s,anonymous);close();toast('海报已生成')},
 story(){play(p,s,false,false,toast)},video(){let hide=el('mask').checked;close();play(p,s,true,hide,toast)},
 moreRank(){limit+=36;sortTable()},

}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('button[data-act],button[data-page],button[data-tab],button[data-game],button[data-metric],button[data-rank]')
 if(!b||!DB)return
 const d=b.dataset
 try{
 if(d.act&&actions[d.act]){await actions[d.act](b);return}
 if(d.tab!==undefined){
  tab=Number(d.tab);render(false);if(!b.closest('#tablist'))el('dashboard').scrollIntoView({block:'start',behavior:'smooth'})
  const li=document.querySelector('#tablist .selected');if(li)li.parentElement.scrollLeft=Math.max(0,li.offsetLeft-li.parentElement.offsetLeft-45)
 }
 if(d.page){page=Number(d.page);historyTable(true);return}
 if(d.game){const g=visible.find(x=>x.id===d.game);if(g)modal('',match(g),true)}
 if(d.metric){el('plot').innerHTML=plot(s,d.metric);for(let btn of b.parentNode.children)btn.classList.toggle('on',btn===b)}
 if(d.rank){rankType=d.rank;limit=24;document.querySelector('.reportBody').innerHTML=breakdown(s,rankType)}
 }catch(e){toast(msgs[e.message]||'操作未完成，请重试。')}
})
dlg.addEventListener('click',ev=>{if(ev.target===dlg)close()})
document.addEventListener('change',ev=>{
 const t=ev.target
 if(t.id==='queue'){scope=t.value;if(period==='1000'&&scope!=='hex')period='all';render()}
 if(t.id==='period'){period=t.value;render()}
 if(t.id==='rankSort'){limit=24;sortTable()}
 if(['outcomes','chFilter','order'].includes(t.id)){page=1;historyTable()}
 if(t.matches?.('.pageJump')){page=Number(t.value);historyTable(true)}
 if(t.id==='palmPhotos'){palm.images(Array.from(t.files||[]));t.value=''}
 if(t.id==='import'){importFile(t.files?.[0]);t.value=''}
})
input.addEventListener('input',()=>{el('clear').hidden=!input.value;clearError()})
el('lookup').addEventListener('submit',ev=>{ev.preventDefault();if(DB)lookup(input.value)})
for(let span of document.querySelectorAll('[data-ico]'))span.outerHTML=ico(span.dataset.ico,span.dataset.ico==='search'?22:18)
let DB
try{
 DB=await (await fetch('assets/catalog.json')).json()
 setDb(DB);openDemo(false);input.disabled=false
 portal.init()
 if(local){await check();if(cred==='rights')connection()}
}catch(e){
 el('cloudHint').innerHTML='加载失败，请检查网络后 <a href="">重新加载</a>。'
 el('panel').innerHTML=blank('资料加载失败','请刷新页面后再试。','circle-alert')
 console.error(e)
}
