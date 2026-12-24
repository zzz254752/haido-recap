import {el,ico,esc,button} from './view.js'
import {dt,validID} from './core.js'
import {ask,local,fetchReport,saved,storedProfiles} from './data.js'
import {join,newCode,host,compact,isCode,leave,supported,remoteLookup,OFFER,LIFE} from './transfer.js'
import {PUBLIC_SITE} from './site.js'
import {directoryLookup,availability} from './directory.js'

const sessionKey='haido-session-v1'
const matches={not_indexed:'没有找到这个 ID 的公开战报。当前未接入可实时查询的国服数据源。',directory_down:'暂时无法加载公开战报库，请检查网络后重试。',service_off:'实时战绩服务暂时离线，请稍后再试。',service_busy:'战绩服务正在处理其他查询，请稍后再试。',limited:'暂时没有可确认的记录，请稍后重试。',no_mode:'可见记录中没有已正常结算的海斗对局。',old_browser:'浏览器不支持安全配对，请用新版 Edge、Chrome 或 Safari 打开。',pair_code:'请输入电脑上完整的 26 位配对码。',pair_invalid:'配对信息不匹配，请重新在游戏电脑上生成配对码。',pair_timeout:'没有收到游戏电脑的回应。请确认配对码有效、电脑已联网且配对页仍开着。',pair_expired:'配对已到期，请重新在电脑上配对。',relay:'暂时连不上战报传输服务。请稍后重试，或在电脑上导出 JSON 文件后导入。',too_large:'战报过大，请在游戏电脑上导出 JSON 后导入。',cancel:'已取消。'}
const dl='<a class="subbtn" href="./HexReport-Windows.zip" download>'+ico('download')+'下载 Windows 连接器</a>'
const t=x=>dt(x,'YMD')+' '+dt(x,'time')
const showCode=s=>s.match(/.{1,5}/g).join(' ')
const session=()=>{try{
 const data=JSON.parse(sessionStorage.getItem(sessionKey)||'null')
 return data&&isCode(data.key)&&data.expires>Date.now()&&data.expires<=Date.now()+LIFE+30000?data:null
}catch{return null}}
export function setupPortal(ui){
 const {modal,close,toast,check,msgs,connection,cred,archives,focus}=ui
 Object.assign(msgs,matches)
 let access=null,peer=local?null:session(),desktop=null,code='',lastId=undefined,joining=null
 const readQr=()=>{
  if(local)return false
  const match=/^#pair=([2-9A-HJ-NP-Z]{26})$/.exec(location.hash)
  if(!match)return false
  code=match[1]
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  return true
 }
 readQr()
 const popup=()=>el('dialog').open
 const dialogActive=id=>!!el(id)&&popup()
 function clearPeer(){peer=null;try{sessionStorage.removeItem(sessionKey)}catch{};repaint()}
 function repaint(){
  if(local){
   const b=el('localPair');b.hidden=false;b.textContent=desktop?.linked?'手机已配对':desktop?'等待配对':'异地配对'
   b.classList.toggle('paired',!!desktop?.linked)
   el('cloudHint').textContent='通过 WeGame 进入英雄联盟大厅，输入完整游戏 ID。'
   return
  }
  const paired=peer&&peer.expires>Date.now()
  const b=el('status')
  b.classList.toggle('ready',!!paired)
  b.innerHTML=(paired?'<i></i>':ico('plug-zap',16))+(paired?'已配对':'配对电脑')
  let hint='输入完整 ID 查已收录的公开战报，最多 1,000 场海斗。'
  if(access&&!access.offline){
   if(access.until>Date.now())hint='输入 ID 查公开海斗，最多 1,000 场 · 经 ppng.io 加密传送'
   else if(!access.count)hint='国服实时查询未开启 · 可查本机存档或导入战绩'
   else hint='已收录 '+access.count.toLocaleString('zh-CN')+' 份公开战报 · 最多 1,000 场海斗'
  }
  el('cloudHint').textContent=paired?'已配对游戏电脑，可查询当前大区的可见战绩。':hint
 }
 function init(){
  repaint()
  if(!local){
   const refreshAccess=()=>availability().then(a=>{access=a;repaint()}).catch(()=>{})
   refreshAccess()
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAccess()})
   if(code)connect()
   addEventListener('hashchange',()=>{if(readQr()&&!joining)connect()})
   setInterval(()=>{if(peer&&peer.expires<=Date.now()){clearPeer();toast(matches.pair_expired)}if(access?.until&&access.until<=Date.now()){access.until=0;repaint()}},15000)
  }else{
   addEventListener('pagehide',disconnectHost)
  }
 }
 function disconnectHost(){
  if(desktop){desktop.ctrl.abort();clearTimeout(desktop.timer)}
  desktop=null;repaint()
 }
 function hostStatus(){
  if(!desktop)return
  const d=desktop
  const alert=d.state==='retry'?'<p class="warnText">传输服务连接不稳定，正在重试。也可改用文件导入。</p>':''
  if(d.linked){
   modal('已配对手机','<div id="hostState" class="infoBlock">'+ico('circle-check',25)+'<div><strong>'+(d.state==='working'?'正在发送战报':'可在手机上查询')+'</strong><p>有效至 '+t(d.expires)+'（北京时间）。页面和游戏大厅需保持开启。</p></div></div>'+alert+'<p>仅限一台设备。关闭此标签页、断开配对或更换游戏账号后，需重新配对。</p><div class="modBtns">'+button('stopHost','断开配对','unplug')+button('close','完成','','primary')+'</div>')
   return
  }
  modal('用手机扫码配对','<div id="hostState" class="hostState"><div id="pairQR"></div><p>'+(PUBLIC_SITE?'用系统相机扫码并确认，或在手机网页输入配对码。':'在手机网站点「配对电脑」，输入下方配对码。')+'</p><strong class="pairDigits">'+esc(showCode(d.code))+'</strong><small>5 分钟内有效 · 仅可使用一次</small></div>'+alert+'<p>配对码相当于查询许可，请勿截图分享。游戏大厅和本机页面需保持打开。</p><div class="modBtns">'+button('stopHost','取消配对','unplug')+button('copyCode','复制配对码','copy','primary')+'</div>')
  if(PUBLIC_SITE){
   const node=el('pairQR')
   import('./qr.js').then(m=>m.renderQR(node,PUBLIC_SITE+'#pair='+d.code)).catch(()=>{node.textContent='二维码暂时无法显示，请使用下方配对码。'})
  }
 }
 async function localPair(){
  if(!local)return
  if(desktop)return hostStatus()
  await check()
  if(cred()!=='ok')return connection()
  modal('配对自己的手机','<p>用 QQ 登录 WeGame 并进入游戏大厅。手机可通过此电脑，查询当前大区允许访问的战绩。</p><p>配对最长 6 小时。双方通过 ppng.io 传送加密的查询与战报，传输服务可看到网络地址、时间和数据大小。游戏登录信息不会传给网页或传输服务。</p><p>战报包含游戏 ID、对局时间、对局编号、统计数据和打码的同场记录。请只和自己的设备配对。</p><div class="modBtns">'+button('close','取消')+button('offer','生成配对码','plug-zap','primary')+'</div>')
 }
 async function offer(b){
  if(!local||desktop)return
  if(!supported())throw Error('old_browser')
  b.disabled=true
  try{
   const guard=async()=>(await ask({op:'pair_identity'})).guard
   const identity=await guard()
   if(!identity)throw Error('login')
   const d={ctrl:new AbortController(),code:newCode(),expires:Date.now()+OFFER,linked:false}
   desktop=d
   d.timer=setTimeout(()=>d.ctrl.abort(),OFFER)
   hostStatus();repaint()
   const onState=(state,expires)=>{
    if(desktop!==d)return
    if(state==='paired'&&!d.linked){
     d.linked=true;d.code='';d.expires=expires;clearTimeout(d.timer)
     d.timer=setTimeout(()=>d.ctrl.abort(),Math.max(1,expires-Date.now()))
     toast('配对成功，可在手机上查询战绩。')
    }
    d.state=state;repaint()
    if(dialogActive('hostState'))hostStatus()
   }
   host({code:d.code,until:d.expires,guard:async()=>{if(await guard()!==identity)throw Error('changed');return identity},lookup:fetchReport,onState,signal:d.ctrl.signal}).then(()=>finish('手机已断开。'),e=>finish(e.message==='cancel'?matches.pair_expired:msgs[e.message]||msgs.relay))
   function finish(message){
    if(desktop!==d)return
    disconnectHost()
    if(dialogActive('hostState'))modal('配对已结束','<p>'+esc(message)+'</p><div class="modBtns">'+button('close','关闭')+button('localPair','重新配对','plug-zap','primary')+'</div>')
    else toast(message)
   }
  }finally{b.disabled=false}
 }
 function connect(){
  if(local)return localPair()
  if(peer&&peer.expires>Date.now()){
   if(code){
    modal('改用新电脑？','<p>这个标签页已配对。更换时会先断开原配对，再由你确认新的配对码。</p><div class="modBtns">'+button('keepPeer','保留原配对')+button('replacePeer','更换电脑','plug-zap','primary')+'</div>')
    return
   }
   modal('管理配对','<div class="infoBlock">'+ico('plug-zap',24)+'<div><strong>游戏电脑已配对</strong><p>有效至 '+t(peer.expires)+'（北京时间）。保留此标签页，游戏电脑需保持在线。</p></div></div><div class="modBtns">'+button('unpair','断开配对','unplug')+button('self','我的战报','user-round','primary')+'</div>')
   return
  }
  const resume=lastId===undefined?'确认配对':'配对并查询'
  modal('配对 WeGame 游戏电脑','<p class="pairLead">电脑和手机可以使用不同的网络，无需注册网站账号。</p>'+
   '<ol class="steps"><li>电脑上用 QQ 登录 WeGame，启动国服英雄联盟进入大厅。</li><li>下载并解压连接器，双击「启动海斗档案.cmd」，按提示授权只读查询。</li><li>在电脑本机页面点击「异地配对」，扫码或输入一次性配对码。</li></ol>'+
   '<div class="modBtns getCompanion">'+dl+button('copyLink','复制下载链接','copy')+'</div><p id="copyNote" role="status"></p>'+
   '<label class="pairInput">配对码<input id="joinCode" value="'+esc(code)+'" maxlength="36" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="26 位，可直接粘贴"></label>'+
   '<p class="muted">仅输入自己电脑生成的码。配对后，通过 ppng.io 传送加密的游戏 ID 与战报，最长 6 小时。保持两端页面打开。</p>'+
   '<p class="bad" role="alert" id="joinError"></p><div class="modBtns">'+button('palm','改用掌盟截图','image')+button('join',''+resume,'plug-zap','primary')+'</div>')
  code=''
 }
 async function joinPC(b){
  if(local||joining||!el('joinCode'))return
  const error=el('joinError'),val=compact(el('joinCode').value)
  if(!isCode(val)){error.textContent=matches.pair_code;return}
  const ctrl=new AbortController();joining=ctrl
  const d=el('dialog'),onClose=()=>ctrl.abort()
  d.addEventListener('close',onClose,{once:true})
  b.disabled=true;const before=b.innerHTML;b.textContent='正在配对…';error.textContent=''
  try{
   const s=await join(val,ctrl.signal)
   if(!dialogActive('joinCode')||ctrl.signal.aborted){leave(s).catch(()=>{});return}
   peer=s;try{sessionStorage.setItem(sessionKey,JSON.stringify(s))}catch{}
   const resume=lastId;lastId=undefined
   repaint();close();toast('已配对，请保持两端页面打开。')
   if(resume!==undefined)ui.lookup(resume)
   else focus()
  }catch(e){error.textContent=msgs[e.message]||matches.relay}
  finally{d.removeEventListener('close',onClose);b.innerHTML=before;b.disabled=false;joining=null}
 }
 async function remote(id,progress,signal,update=false){
  if(!peer||peer.expires<=Date.now()){
   if(id!==null){
    if(!validID(id))throw Error('invalid')
    if(!update){
     const old=await saved(id).catch(()=>null)
     if(old)return old
    }
    lastId=id
    return directoryLookup(id,progress,signal)
   }
   if(!update&&(await storedProfiles().catch(()=>[])).length)throw Error('choose_saved')
   lastId=null;throw Error('need_pc')
  }
  try{return await remoteLookup(peer,id,progress,signal)}
  catch(e){if(['changed','expired','absent','restart','offline','session','login','rights'].includes(e.message))clearPeer();throw e}
 }
 function problem(reason){
  if(reason==='need_pc'){connect();return true}
  if(reason==='choose_saved'){archives().catch(()=>toast(msgs.storage));return true}
  if(['pair_timeout','pair_invalid','relay','pair_expired'].includes(reason)){
   modal('暂时无法连接','<p>'+esc(msgs[reason])+'</p><div class="modBtns">'+button('saved','我的档案','archive')+button('import','导入文件','upload')+button('connect','管理配对','plug-zap','primary')+'</div>');return true
  }
  return false
 }
 function help(){
  modal('如何生成海斗总结','<div class="qa"><h4>用游戏 ID 查询</h4><p>输入完整的「名字#编号」，优先查本机档案和已收录的公开战报。只有取得公开战绩的数据源在线时才能查未收录的玩家。按时间从新到旧选取最多 1,000 场有效海斗，实际数量取决于数据范围和公开状态。</p><h4>用掌上英雄联盟</h4><p>打开掌盟的端游战绩列表，截取海克斯大乱斗场次，在本站点「掌盟截图」。识别后请核对英雄、胜负和击杀/死亡/助攻。图片在本设备上处理。</p><h4>用 WeGame 电脑</h4><p>用 QQ 进入英雄联盟大厅，打开连接器并配对。再在手机输入完整「名字#编号」。只能查询当前区允许查看的战绩，隐藏和已过期记录可能缺失。</p><h4>电脑不在身边</h4><p>在「我的档案」查看已保存的记录，或导入旧版本导出的 JSON 文件。记录不足时，页面只展示实际取得的场次。</p><h4>隐私与退出</h4><p>不用注册，无需输入 QQ 凭据。实时查询或配对时，游戏 ID 和战报通过 ppng.io 加密传送。中转服务可看到网络地址、时间与数据量。点击「已配对」可断开。记得在共享电脑上移除本机档案。</p></div><div class="modBtns">'+button('method','统计口径','info')+button('connect','配对电脑','plug-zap','primary')+'</div>')
 }
 return {init,connect,remote,help,problem,disconnectHost,
  actions:{localPair,offer,join:joinPC,async copyCode(){if(!desktop?.code)return;try{await navigator.clipboard.writeText(desktop.code);toast('配对码已复制。请勿分享给其他人。')}catch{toast('请选中配对码长按复制。')}},
  async copyLink(){
   const a=el('dialogInner').querySelector('a[download]'),note=el('copyNote')
   if(!a||!note)return
   const link=a.href
   try{await navigator.clipboard.writeText(link);note.textContent='已复制，可在自己的 Windows 电脑上打开。'}
   catch{note.textContent=link}
  },
  keepPeer(){code='';close()},
  replacePeer(){const old=peer;clearPeer();lastId=undefined;leave(old).catch(()=>{});connect()},
  unpair(){const s=peer;clearPeer();lastId=undefined;close();leave(s).catch(()=>{});toast('本机已断开。')},
  stopHost(){disconnectHost();close();toast('已停止接收手机查询。')}}
 }
}
