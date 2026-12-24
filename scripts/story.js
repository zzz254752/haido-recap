import {fmt,dt,percent} from './core.js'
import {dates,hero,aug,item,el,ico,region} from './view.js'
import {download,safeName} from './data.js'
const mint='#69f3dd',white='#f5f8ff',muted='#afbedc',periwinkle='#b0baff'
const image=new Image();image.src='assets/aurora.png'
const font='"Space", "Microsoft YaHei", sans-serif'
export function pages(p,s){
 const t=s.totals,n=s.n,top=s.champs[0],peek=s.peaks,style=s.style[0]
 const out=[]
 out.push(['这一段峡谷之旅',s.title,'在 '+s.days.length+' 个不同的日子里，打了 '+n+' 场对局。',[
 ['胜率',percent(t.win,n)],['获胜',t.win+' 场'],['KDA',s.kda.toFixed(2)],['出场英雄',s.champs.length+' 位'],['最长连胜',s.winMax+' 场'],['五杀',t.penta+' 次']]])
 out.push(['本命英雄',hero(top.id),'最常玩的英雄，累计出场 '+top.n+' 次。',[
 ['场次占比',percent(top.n,n)],['胜率',percent(top.w,top.n)],['KDA',top.kda.toFixed(2)],['场均伤害',fmt(Math.round(top.damage/top.n))],['累计击杀',fmt(top.k)],['累计助攻',fmt(top.a)]]])
 if(s.augs.length)out.push(['最常拿的海克斯',aug(s.augs[0].id),'你一共用过 '+s.augs.length+' 种强化。',s.augs.slice(0,6).map(a=>[aug(a.id),a.n+' 次 / '+percent(a.w,a.n)])])
 if(s.items.length)out.push(['终局常见装备',item(s.items[0].id),'在 '+s.items[0].n+' 场比赛结束时，你都带着它。',s.items.slice(0,6).map(a=>[item(a.id),a.n+' 场 / '+percent(a.w,a.n)])])
 out.push(['高光瞬间',fmt(peek.damage.damage)+' 伤害',dt(peek.damage.ts,'MD')+'，'+hero(peek.damage.ch)+' 打出了你的最高伤害。',[
 ['最多击杀',peek.k.k+' 次'],['最多助攻',peek.a.a+' 次'],['最高承伤',fmt(peek.taken.taken)],['最高治疗',fmt(peek.heal.heal)],['三杀',t.triple+' 次'],['四杀',t.quad+' 次']]])
 out.push(['最忙碌的一天',s.days[0].n+' 场对局',s.days[0].id+'，那天赢了 '+s.days[0].w+' 场。',[
 ['总时长',(t.sec/3600).toFixed(1)+' 小时'],['平均每场',(t.sec/n/60).toFixed(1)+' 分钟'],['最长连续活跃',s.daysMax+' 天'],['活跃天数',s.days.length+' 天'],['单场最长',Math.floor(peek.sec.sec/60)+' 分钟'],['最常开局时段',['凌晨','清晨','午后','傍晚','晚上'][s.hours[0].id]]]])
 if(s.full)out.push(['对局名场面',style.ally+style.enemy+' 次 AP 寒冰','按 '+s.full+' 场十人详情中的终局装备估算。',[
 ['在我方',style.ally+' 次'],['在对面',style.enemy+' 次'],['遇见物理流',style.ad+' 次'],['流派不确定',style.other+' 次'],['我用过寒冰',style.mine+' 场'],['我玩法强流',style.me+' 场']]])
 if(s.full)out.push(['并肩作战',s.topDmg+' 场伤害第一','按已取得十人详情的 '+s.full+' 场比赛统计。',[
 ['队内伤害占比',percent(s.share,1)],['参团率',s.kp==null?'—':percent(s.kp,1)],['重复同队',s.friends.length+' 人'],['重复对手',s.foes.length+' 人'],['最多同队',s.friends[0]?s.friends[0].n+' 场':'无重复'],['最多交手',s.foes[0]?s.foes[0].n+' 场':'无重复']]])
 out.push([(s.scope||'海克斯大乱斗')+' · 个人战报',s.title,hero(top.id)+' · '+top.n+' 场  /  '+(s.augs[0]?aug(s.augs[0].id)+' · '+s.augs[0].n+' 次':'共使用 '+s.champs.length+' 位英雄'),[
 ['场次',n+' 场'],['胜率',percent(t.win,n)],['KDA',s.kda.toFixed(2)],['五杀',t.penta+' 次'],['场均伤害',fmt(Math.round(t.damage/n))],['最长连胜',s.winMax+' 场']]])
 return out
}
function draw(canvas,p,s,data,hide,f=1){
 const ctx=canvas.getContext('2d',{alpha:false})
 const [a,title,note,stats]=data
 ctx.setTransform(2,0,0,2,0,0);ctx.globalAlpha=1
 ctx.fillStyle='#0b1023';ctx.fillRect(0,0,540,960)
 if(image.naturalWidth){
  const w=1050,h=1050*image.naturalHeight/image.naturalWidth
  ctx.drawImage(image,540-w,0,w,h)
 }
 const grad=ctx.createLinearGradient(0,166,0,960)
 grad.addColorStop(0,'rgba(8,14,32,0)');grad.addColorStop(.25,'#101a36');grad.addColorStop(.78,'#0b1023');grad.addColorStop(1,'#151735')
 ctx.fillStyle=grad;ctx.fillRect(0,0,540,960)
 const txt=(text,x,y,size,color=white,weight=700,w=462)=>{
  ctx.fillStyle=color;ctx.font=weight+' '+size+'px '+font
  while(size>13&&ctx.measureText(text).width>w)ctx.font=weight+' '+(--size)+'px '+font
  ctx.fillText(text,x,y,w)
 }
 txt('✦   海 斗 档 案',36,55,18,white)
 const tag=(p.source==='demo'?'虚构示例  /  ':'')+(hide?'神秘召唤师':p.player)+'    ·    '+region(p.region)
 txt(tag,36,330,18,white,600)
 ctx.save();ctx.globalAlpha=f;ctx.translate(0,(1-f)*23)
 txt(a,36,380,19,mint)
 txt(title,34,448,51)
 txt(note,36,488,19,muted,500)
 stats.forEach(([name,value],i)=>{
  const x=36+i%2*239,y=524+Math.floor(i/2)*101
  ctx.fillStyle='#ffffff09';ctx.strokeStyle='#b2cdff29';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(x,y,228,90,13);ctx.fill();ctx.stroke()
  txt(name,x+18,y+29,16,muted,500,192);txt(value,x+18,y+67,28,i===0?mint:white,700,192)
 })
 ctx.restore()
 txt(dates(s)+'    /    '+s.n+' 场有效对局',36,871,17,muted,500)
 ctx.fillStyle='#394261';ctx.fillRect(36,896,468,1)
 txt('H E X   R E C A P',36,931,15,periwinkle)
 txt('英雄联盟非官方战报',347,931,15,muted,500,160)
}
function make(){let c=document.createElement('canvas');c.width=1080;c.height=1920;return c}
async function ready(){await Promise.all([image.decode().catch(()=>{}),document.fonts.ready])}
export async function poster(p,s,hide){
 await ready()
 const c=make();draw(c,p,s,pages(p,s).at(-1),hide)
 const blob=await new Promise(r=>c.toBlob(r,'image/png'))
 if(!blob)throw Error('image')
 download(blob,(hide?'海斗档案':safeName(p.player))+'-战报'+(p.source==='demo'?'-示例':'')+'.png')
}
let running=false
export async function play(p,s,record,hide,toast){
 if(running)return
 await ready()
 const dlg=el('story'),stage=el('stage'),data=pages(p,s),c=make()
 const format=window.MediaRecorder&&['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
 if(record&&(!format||!c.captureStream)){toast('当前浏览器不支持录制，请使用新版 Chrome 或 Edge。');return}
 running=true
 let pos=0,paused=false,dead=false,rec,stream,chunks=[],done=false,t0=performance.now(),frame=0,dt=0
 const duration=record?3500:4800
 stage.innerHTML='<div id="strips">'+data.map(()=>'<i><b></b></i>').join('')+'</div><div id="storyControls"><span id="meter"></span>'+(record?'<span>正在导出，请保持此页可见</span>':'<button aria-label="上一页" id="prev">'+ico('chevron-left',23)+'</button><button id="halt" aria-label="暂停播放">'+ico('pause',21)+'</button><button aria-label="下一页" id="next">'+ico('chevron-right',23)+'</button>')+'<button id="stopPlay" aria-label="关闭">'+ico('x',23)+'</button></div>'
 stage.prepend(c)
 const bars=Array.from(stage.querySelectorAll('#strips b'))
 function finish(){
  if(dead)return
  dead=true;running=false;cancelAnimationFrame(frame)
  if(rec&&rec.state!=='inactive')rec.stop()
  stream?.getTracks().forEach(t=>t.stop())
  window.removeEventListener('keydown',keys)
  document.removeEventListener('visibilitychange',visibility)
  if(dlg.open)dlg.close()
  stage.replaceChildren()
 }
 function change(d){pos=(pos+d+data.length)%data.length;t0=performance.now();dt=0;render(0)}
 function toggle(){paused=!paused;el('halt').innerHTML=ico(paused?'play':'pause',21);el('halt').setAttribute('aria-label',paused?'继续播放':'暂停播放');t0=performance.now()-dt}
 function keys(e){if(record)return;if(e.key==='ArrowLeft')change(-1);if(e.key==='ArrowRight')change(1);if(e.code==='Space'){e.preventDefault();toggle()}}
 function visibility(){
  if(document.hidden&&record){finish();toast('已停止录制。导出时请保持页面可见。')}
  else if(document.hidden&&!paused&&!dead)toggle()
 }
 function render(t){
  draw(c,p,s,data[pos],hide,paused?1:1-Math.pow(1-Math.min(1,(t+60)/510),3))
  el('meter').textContent=(pos+1)+' / '+data.length
  bars.forEach((e,i)=>e.style.width=(i<pos?100:i===pos?Math.min(100,t/duration*100):0)+'%')
 }
 let last=-100
 function tick(now){
  if(dead)return
  if(!paused){
   dt=Math.max(0,now-t0)
   if(dt>=duration){
    if(pos===data.length-1){
     if(record){done=true;finish();return}
     dt=duration;toggle()
    }else change(1)
   }
   if(now-last>33){render(dt);last=now}
  }else if(last>-1){render(dt);last=-1}
  frame=requestAnimationFrame(tick)
 }
 dlg.oncancel=e=>{e.preventDefault();finish()};el('stopPlay').onclick=finish
 window.addEventListener('keydown',keys);document.addEventListener('visibilitychange',visibility)
 dlg.showModal();render(0)
 if(!record){
  el('prev').onclick=()=>change(-1);el('next').onclick=()=>change(1);el('halt').onclick=()=>{if(paused&&dt>=duration)change(1);toggle()}
  c.onclick=e=>change(e.offsetX/c.clientWidth<.33?-1:1)
 }else{
  try{
   stream=c.captureStream(24);rec=new MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:4000000})
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   rec.onerror=()=>{done=false;finish();toast('录制失败，请尝试使用新版 Chrome。')}
   rec.onstop=()=>{
    if(done&&chunks.length){download(new Blob(chunks,{type:format}),(hide?'海斗档案':safeName(p.player))+(p.source==='demo'?'-示例':'')+(format.includes('mp4')?'.mp4':'.webm'));toast('视频已生成')}
   }
   rec.start(1000)
  }catch{finish();toast('当前浏览器无法编码视频，请改用 Chrome 或 Edge。');return}
 }
 t0=performance.now();frame=requestAnimationFrame(tick)
}

