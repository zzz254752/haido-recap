import {arrange} from './ocr-lines.js'
import {button,ico,esc,el,blank} from './view.js'
import {download,safeName} from './data.js'
import {dt} from './core.js'
import {rowOf,parsePalm,palmStats,palmFile,tidy} from './palm-data.js'

const store='hex-palm-reports-1'
function archiveList(){
 try{
  const list=JSON.parse(localStorage.getItem(store)||'[]')
  if(!Array.isArray(list))return []
  return list.slice(0,50).flatMap(x=>{try{return [palmFile(x)]}catch{return []}})
 }catch{return []}
}
function listSave(list){try{localStorage.setItem(store,JSON.stringify(list))}catch{throw Error('storage')}}
function findHero(db,label){
 const q=label.toLowerCase()
 const hit=Object.entries(db?.champ||{}).find(([,x])=>x.slice(0,3).some(a=>String(a).toLowerCase()===q))
 return hit?hit[0]:null
}
function inputRow(r,i){
 const id=i+1
 const kda=['击杀','死亡','助攻'].map((name,j)=>{
  const prop=['k','d','a'][j]
  return '<input aria-label="第 '+id+' 场'+name+'" data-f="'+prop+'" inputmode="numeric" maxlength="3" placeholder="'+name+'" value="'+esc(r[prop])+'">'
 }).join('')
 return '<div data-i="'+i+'" class="shotRow"><span>'+id+'</span><input aria-label="第 '+id+' 场英雄" data-f="hero" list="heroList" maxlength="20" placeholder="英雄" value="'+esc(r.hero)+'"><select aria-label="第 '+id+' 场胜负" data-f="result"><option value="">胜负</option><option value="胜" '+(r.result==='胜'?'selected':'')+'>胜利</option><option value="负" '+(r.result==='负'?'selected':'')+'>失败</option></select><div class="kdaFields">'+kda+'</div><button aria-label="移除第 '+id+' 场" data-act="palmRemove" data-i="'+i+'">'+ico('x',17)+'</button></div>'
}
function renderResult(s,db){
 return '<div class="shotHeading"><b>'+esc(s.title)+'</b><span>手动核对 · 海克斯大乱斗</span></div>'+
 '<div class="shotStats"><div><span>已核对场次</span><strong>'+s.n+'</strong><small>'+s.w+' 胜 · '+s.l+' 负</small></div><div><span>胜率</span><strong>'+s.rate+'</strong><small>仅按已选对局</small></div><div><span>综合 KDA</span><strong>'+s.score+'</strong><small>'+s.known+' 场数据完整</small></div></div>'+
 (s.known?'<div class="shotPanel"><span>场均击杀 / 死亡 / 助攻</span><b>'+s.avg+'</b><p>合计 '+s.k+' 次击杀、'+s.d+' 次死亡、'+s.a+' 次助攻。'+(s.best?'单局最高击杀 '+esc(s.best.k)+' 次'+(s.best.hero?'，使用'+esc(s.best.hero):'')+'。':'')+'</p></div>':'')+
 (s.heroes.length?'<div class="shotPanel"><span>常用英雄 · '+s.heroes.length+' 位</span>'+s.heroes.slice(0,6).map(h=>{
  const index=findHero(db,h.hero)
  return '<div class="shotHero">'+(index?'<img alt="" src="assets/c/'+index+'.png">':ico('user-round',24))+'<strong>'+esc(h.hero)+'</strong><span>'+h.n+' 场</span><b>'+Math.round(h.w/h.n*100)+'%</b></div>'
 }).join('')+'</div>':'')+
 '<p class="muted">来源为掌盟截图或手动补录。未填写的英雄和击杀数据不计入对应指标。不会补造装备、海克斯或比赛时长。</p>'
}
function savePoster(doc){
 const s=palmStats(doc.rows),cv=document.createElement('canvas')
 cv.width=1080;cv.height=1520
 const ctx=cv.getContext('2d'),bg=ctx.createLinearGradient(900,0,140,1450)
 bg.addColorStop(0,'#19386a');bg.addColorStop(.5,'#101a36');bg.addColorStop(1,'#0a101f')
 ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1520)
 const label=(msg,x,y,size,color='#f4f8ff',bold=600,align='left',width=880)=>{
  ctx.fillStyle=color;ctx.textAlign=align
  ctx.font=bold+' '+size+'px Space,"Microsoft YaHei",sans-serif'
  ctx.fillText(String(msg),x,y,width)
 }
 const aqua='#78f6df',muted='#b4c3e3'
 label('海斗档案    /    海克斯大乱斗',78,112,34,aqua)
 label(s.title,72,274,90)
 label('从 '+s.n+' 场对局里，回顾你的极地之旅',78,358,36,muted)
 ctx.fillStyle='#849dff';ctx.fillRect(80,411,92,7)
 label(s.rate,72,593,130,aqua)
 label('胜率    '+s.w+' 胜  /  '+s.l+' 负',80,665,40)
 label(s.score,760,561,76)
 label('综合 KDA',760,625,33,muted)
 label('场均击杀   /   死亡   /   助攻',80,790,34,muted)
 label(s.known?s.avg:'未填写',78,880,66)
 label('常用英雄',80,1008,36,muted)
 if(!s.heroes.length)label('未填写',80,1096,44)
 for(const [i,h] of s.heroes.slice(0,3).entries()){
  label(h.hero,80,1097+i*86,45,'white',600,'left',465)
  label(h.n+' 场',695,1097+i*86,40,muted,600,'right')
  label(Math.round(h.w/h.n*100)+'%',995,1097+i*86,41,aqua,600,'right')
 }
 label('截图及手动核对数据   ·   '+s.known+' 场含完整 KDA   ·   非官方统计',80,1439,29,muted)
 cv.toBlob(blob=>{if(blob)download(blob,'海斗总结-'+s.n+'场.png')},'image/png')
}
export function setupPalm(ui){
 const {modal,close,toast,db,id}=ui
 let rows=[],player='',urls=[],savedDoc=null,worker=null,ticket=0,source='',draft=false,scans=0
 const clearImages=()=>{for(const u of urls)URL.revokeObjectURL(u);urls=[];scans=0}
 const cleanup=()=>{ticket++;worker?.terminate().catch(()=>{});worker=null;clearImages()}
 el('dialog').addEventListener('close',()=>{if(!el('dialog').open){cleanup();draft=false;rows=[];source=''}})
 function palm(){
  cleanup();savedDoc=null;draft=true;player=tidy(id());rows=[];source=''
  modal('从掌盟生成海斗总结','<div class="infoBlock">'+ico('image',24)+'<div><strong>用战绩列表截图生成总结</strong><p>在掌上英雄联盟中选择端游战绩，筛到海克斯大乱斗。截图应包含每局胜负和击杀 / 死亡 / 助攻。</p></div></div>'+
   '<p>可一次选择多张。请避免重复、整局十人详情或非海斗模式。识别结果会先让你核对。</p><div class="modBtns">'+button('palmPick','选择截图','image','primary')+button('palmManual','手动录入','list')+button('palmList','已存总结','archive')+'</div>'+
   '<p class="muted">首次识别需下载约 9 MB 识别组件，截图仅在本设备处理。也可以直接粘贴手机提取的文字。</p>')
 }
 function readForm(){
  if(!el('palmForm'))return
  player=tidy(el('shotName').value)
  source=el('shotRaw').value
  const values=[]
  for(const item of el('shotRows').querySelectorAll('.shotRow')){
   const fields={time:rows[+item.dataset.i]?.time||''}
   for(const f of item.querySelectorAll('[data-f]'))fields[f.dataset.f]=f.value
   values.push(fields)
  }
  rows=values
 }
 function drawRows(){
  el('shotRows').innerHTML=rows.map(inputRow).join('')
  el('shotNum').textContent='共 '+rows.length+' 场'
 }
 function review(msg='',openText=false){
  draft=true
  modal('核对海斗战绩','<div id="palmForm"><p>每行一场，只保留本人的海斗记录。请删除重叠截图中的重复行和重开局。胜负必填，其余数据可留空。</p>'+
   (urls.length?'<details class="shotOriginal"><summary>对照原图 · '+urls.length+' 张</summary><div>'+urls.map((u,i)=>'<img alt="待核对的战绩截图 '+(i+1)+'" src="'+u+'">').join('')+'</div></details>':'')+
   '<label class="pairInput">玩家 ID 或昵称（可选）<input id="shotName" maxlength="48" placeholder="仅用于本机区分战报" value="'+esc(player)+'"></label>'+
   '<details class="shotText" '+(openText?'open':'')+'><summary>粘贴或修改战绩文字</summary><textarea maxlength="32000" id="shotRaw" aria-label="战绩文字" placeholder="胜利 阿狸 12/4/19&#10;失败 提莫 3/8/10">'+esc(source)+'</textarea><button class="subbtn" data-act="palmParse">按文字重新识别</button></details>'+
   '<datalist id="heroList">'+Object.values(db()?.champ||{}).map(c=>'<option value="'+esc(c[0])+'">'+esc(c[2])+'</option>').join('')+'</datalist>'+
   '<div class="shotSub"><strong id="shotNum"></strong><span>击杀 / 死亡 / 助攻</span></div><div id="shotRows"></div><p role="alert" class="bad" id="palmErr">'+esc(msg)+'</p>'+
   '<div class="modBtns shotActions"><button class="subbtn" data-act="palmAdd">＋ 添加一场</button>'+button('palmPick','追加截图','image')+button('palmDone','生成总结','sparkles','primary')+'</div></div>',true)
  drawRows()
 }
 function summary(){
  const doc=savedDoc,s=palmStats(doc.rows)
  draft=false
  modal(doc.player?esc(doc.player)+' 的海斗总结':'我的海斗总结',renderResult(s,db())+'<div class="modBtns shotActions">'+button('palmPoster','保存海报','image','primary')+button('palmSave','存到本机','bookmark')+button('palmEdit','修改记录','list')+button('palmExport','导出文件','download')+'</div><p class="muted" id="saveNote">海报默认隐藏游戏 ID，战绩文件会包含填写的 ID。</p>',true)
 }
 function showList(){
  const files=archiveList()
  cleanup();draft=false
  modal('已存的截图总结',(files.length?'<div class="fileList">'+files.map((f,i)=>'<div class="fileRow"><button data-act="palmOpen" data-index="'+i+'"><b>'+esc(f.player||'我的海斗总结')+'</b><small>'+f.rows.length+' 场 · '+dt(f.updated,'YMD')+' '+dt(f.updated,'time')+'</small></button><button class="manage bad" data-index="'+i+'" data-act="palmTrash">删除</button></div>').join('')+'</div>':blank('还没有截图总结','导入掌盟战绩后点「存到本机」。','image'))+
   '<div class="modBtns">'+button('palm','导入截图','image','primary')+button('saved','我的档案','archive')+'</div>')
 }
 function loadFile(f){cleanup();savedDoc=palmFile(f);summary()}
 function stopOCR(){ticket++;worker?.terminate().catch(()=>{});worker=null}
 async function images(files){
  if(!files.length)return
  if(!draft)return
  readForm()
  const batch=files.filter(f=>['image/webp','image/png','image/jpeg'].includes(f.type)&&f.size<18*1024*1024)
  if(!batch.length||batch.length!==files.length||batch.length>10||scans+batch.length>20){
   review('请每次选择 1–10 张、每张小于 18 MB 的 PNG、JPG 或 WebP 图，一份总结最多 20 张。');return
  }
  const version=++ticket
  modal('正在识别掌盟战绩','<div class="busyBox">'+ico('loader-circle',28)+'<div><h3 id="palmProgress">准备本机识别组件</h3><p>请保持此页面打开，截图不会上传。</p><progress id="ocrProgress" max="100" aria-label="识别进度"></progress></div></div><div class="modBtns">'+button('palmCancel','停止识别')+'</div>')
  const ready=()=>ticket===version&&el('dialog').open&&el('palmProgress')
  const initialCount=urls.length
  let index=0,before=rows.length,err=''
  try{
   const {default:Tesseract}=await import('../ocr/tesseract.esm.min.js')
   const base=new URL('ocr/',document.baseURI).href
   if(!ready())return
   let cancel,watchdog,abandoned=false
   const failure=new Promise((_,reject)=>{cancel=()=>reject(Error('init'));watchdog=setTimeout(cancel,120000)})
   const starting=Tesseract.createWorker(['chi_sim','eng'],1,{
    workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',langPath:base,
    workerBlobURL:false,cacheMethod:'none',errorHandler:()=>cancel(),logger:msg=>{
     if(!ready())return
     const labels={'loading tesseract core':'正在加载识别引擎','loading language traineddata':'正在准备中文和数字识别','initializing api':'正在启动识别'}
     if(labels[msg.status]){
      el('palmProgress').textContent=labels[msg.status]
      el('ocrProgress').removeAttribute('value')
     }
     if(msg.status==='recognizing text'){
      el('palmProgress').textContent='识别第 '+(index+1)+' / '+batch.length+' 张'
      el('ocrProgress').value=Math.round(100*(index+msg.progress)/batch.length)
     }
    }
   })
   starting.then(e=>{if(abandoned)e.terminate().catch(()=>{})},()=>{})
   let engine
   try{engine=await Promise.race([starting,failure])}
   catch(e){abandoned=true;throw e}
   finally{clearTimeout(watchdog)}
   if(!ready()){await engine.terminate();return}
   worker=engine
   await engine.setParameters({tessedit_pageseg_mode:'11',preserve_interword_spaces:'1'})
   const known=new Set(rows.filter(r=>r.time).map(r=>JSON.stringify([r.time,r.k,r.d,r.a])))
   for(const file of batch){
    if(!ready())return
    const src=URL.createObjectURL(file);urls.push(src);scans++
    const img=new Image();img.src=src;await img.decode()
    if(!ready())return
    const scale=Math.min(1.5,1800/img.naturalWidth,4200/img.naturalHeight,Math.sqrt(4800000/(img.naturalWidth*img.naturalHeight)))
    const cv=document.createElement('canvas')
    cv.width=Math.max(1,Math.round(img.naturalWidth*scale));cv.height=Math.max(1,Math.round(img.naturalHeight*scale))
    const ctx=cv.getContext('2d');ctx.drawImage(img,0,0,cv.width,cv.height)
    const result=await engine.recognize(cv,{},{text:true,blocks:true})
    const report=arrange(result.data,ctx.getImageData(0,0,cv.width,cv.height))
    cv.width=1;cv.height=1
    if(!ready())return
    source=(source+'\n'+report).trim().slice(0,32000)
    for(const row of parsePalm(report,db())){
     const k=JSON.stringify([row.time,row.k,row.d,row.a])
     if(row.time&&known.has(k))continue
     if(row.time)known.add(k)
     if(rows.length<2000)rows.push(row)
    }
    index++
   }
  }catch{
   err='未能完整识别，已保留选中的截图。请对照原图补录或粘贴手机提取的文字。'
   if(ready())for(const file of batch.slice(index)){
    if(urls.length>=20)break
    if(file===batch[index]&&urls.length>initialCount+index)continue
    urls.push(URL.createObjectURL(file));scans++
   }
  }
  finally{if(ticket===version){worker?.terminate().catch(()=>{});worker=null}}
  if(!ready())return
  if(!err&&rows.length===before)err='没有读到新的击杀 / 死亡 / 助攻，请对照原图手动填写。'
  if(!rows.length)rows.push(rowOf())
  review(err,!!err)
 }
 function openByPlayer(id){
  const f=archiveList().find(o=>o.player.toLowerCase()===String(id).toLowerCase())
  if(!f)return false
  loadFile(f);return true
 }
 return {images,loadFile,openByPlayer,actions:{
  palm,palmList:showList,palmManual(){if(!rows.length)rows=[rowOf()];review('',true)},
  palmPick(){readForm();el('palmPhotos').click()},
  palmCancel(){stopOCR();review('已停止，可继续手动核对。',!rows.length)},
  palmParse(){readForm();const found=parsePalm(source,db());if(!found.length){el('palmErr').textContent='没有找到有效的击杀 / 死亡 / 助攻，例如 12/3/9。';return}rows=found;review()},
  palmAdd(){readForm();if(rows.length>=2000)return;rows.push(rowOf());drawRows();el('shotRows').scrollTop=el('shotRows').scrollHeight;el('shotRows').lastElementChild?.querySelector('input')?.focus()},
  palmRemove(b){readForm();rows.splice(+b.dataset.i,1);drawRows()},
  palmDone(){readForm();try{savedDoc=palmFile({format:'hex-palm/1',player,rows});summary()}catch(e){el('palmErr').textContent=e.message}},
  palmEdit(){rows=savedDoc.rows.map(rowOf);player=savedDoc.player;review()},
  palmSave(){const all=archiveList().filter(f=>f.updated!==savedDoc.updated);if(all.length>=50){el('saveNote').textContent='已存 50 份，请先导出和整理旧档案。';return}try{listSave([savedDoc,...all]);el('saveNote').textContent='已保存到「我的档案 → 截图总结」。原始截图未保存。'}catch{el('saveNote').textContent='存储空间不足，请用「导出文件」备份。'}},
  palmOpen(b){loadFile(archiveList()[+b.dataset.index])},
  palmTrash(b){const f=archiveList()[+b.dataset.index];if(f)modal('删除这份截图总结？','<p>'+esc(f.player||'本机战报')+'，共 '+f.rows.length+' 场。删除后不可撤销。</p><div class="modBtns">'+button('palmList','取消')+'<button data-act="palmDelete" data-stamp="'+f.updated+'" class="subbtn bad">确认删除</button></div>')},
  palmDelete(b){listSave(archiveList().filter(f=>f.updated!==+b.dataset.stamp));showList()},
  palmExport(){download(new Blob([JSON.stringify(savedDoc)],{type:'application/json'}),safeName(savedDoc.player||'我的')+'-掌盟战报.json');el('saveNote').textContent='已生成战绩备份，包含填写的游戏 ID，可在其他设备导入。'},
  palmPoster(){savePoster(savedDoc);el('saveNote').textContent='已生成匿名海报，请查看浏览器下载记录。'}
 }}
}
