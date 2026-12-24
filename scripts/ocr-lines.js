// Sparse text OCR returns individual columns out of order. Align by vertical centers.
// Require two clearly diagonal glyphs before restoring any separator in a KDA.
export function readScore(label,box,pixels){
 const text=label.normalize('NFKC').trim().replace(/\s/g,'').replace(/\\/g,'/')
 if(!/^[\d/IOol|]{4,11}$/.test(text)||/^\d{1,3}\/\d{1,3}\/\d{1,3}$/.test(text))return label
 const x0=Math.max(0,Math.floor(box.x0)-3),x1=Math.min(pixels.width,Math.ceil(box.x1)+3)
 const y0=Math.max(0,Math.floor(box.y0)-2),y1=Math.min(pixels.height,Math.ceil(box.y1)+2)
 const w=x1-x0,h=y1-y0
 if(w<24||h<10||w/h<1.9||w/h>15||w*h>1300000)return label
 const level=(x,y)=>{const i=((y+y0)*pixels.width+x+x0)*4,d=pixels.data;return (d[i]*3+d[i+1]*6+d[i+2])/10}
 const edge=[],tones=[]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const t=level(x,y)
  if(y===0||x===0||x===w-1||y===h-1)edge.push(t)
  if(!(x%2)&&!(y%2))tones.push(t)
 }
 edge.sort((a,b)=>a-b);tones.sort((a,b)=>a-b)
 const bg=edge[edge.length>>1],lo=tones[Math.floor(tones.length*.03)],hi=tones[Math.floor(tones.length*.97)]
 const light=hi-bg>bg-lo,threshold=Math.max(34,(light?hi-bg:bg-lo)*.48)
 function ink(x,y){const d=level(x,y)-bg;return light?d>=threshold:d<=-threshold}
 const bands=[];let start=-1
 for(let x=0;x<=w;x++){
  let count=0
  if(x<w)for(let y=0;y<h;y++)if(ink(x,y))count++
  if(count>=Math.max(1,h*.035)){if(start<0)start=x}
  else if(start>=0){if(x-start>1)bands.push([start,x]);start=-1}
 }
 function slash([left,right]){
  const centers=[]
  for(let y=0;y<h;y++){
   let n=0,sum=0
   for(let x=left;x<right;x++)if(ink(x,y)){n++;sum+=x}
   if(n)centers.push(sum/n)
  }
  if(centers.length<h*.66||centers.length<7||(right-left)/centers.length>.82)return false
  const mid=(centers.length-1)/2,mean=centers.reduce((a,b)=>a+b,0)/centers.length
  let num=0,den=0
  for(const [i,x] of centers.entries()){num+=(i-mid)*(x-mean);den+=(i-mid)**2}
  const slope=num/den
  if(slope>-.135||slope<-.8)return false
  const residual=centers.reduce((t,x,i)=>t+(x-mean-(i-mid)*slope)**2,0)
  return Math.sqrt(residual/centers.length)<Math.max(1.1,centers.length*.042)
 }
 const separators=bands.map(slash)
 if(separators.filter(Boolean).length!==2)return label
 const chars=[...text]
 let repaired=''
 if(bands.length===chars.length){
  for(let i=0;i<chars.length;i++){
   if(separators[i]&&!/[1lI|/]/.test(chars[i]))return label
   repaired+=separators[i]?'/':chars[i]
  }
 }else if(text.replace(/\//g,'').length===bands.length-2){
  const digits=text.replace(/\//g,'').split('')
  for(const sep of separators)repaired+=sep?'/':digits.shift()
 }else return label
 return /^\d{1,3}\/\d{1,3}\/\d{1,3}$/.test(repaired)?repaired:label
}
export function arrange(data,pixels){
 const lines=(data.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>p.lines||[]))
  .filter(l=>!!l.bbox&&l.text?.trim()).map(l=>{
   const box=l.bbox
   return {text:readScore(l.text.trim(),box,pixels),x:box.x0,y:(box.y0+box.y1)/2,h:box.y1-box.y0}
  }).sort((a,b)=>a.y-b.y)
 if(!lines.length)return data.text||''
 const sections=[]
 for(const line of lines){
  const row=sections.at(-1)
  if(row&&Math.abs(line.y-row.y)<Math.max(5,Math.min(row.h,line.h)*.68))row.items.push(line)
  else sections.push({y:line.y,h:line.h,items:[line]})
 }
 return sections.map(row=>row.items.sort((a,b)=>a.x-b.x).map(x=>x.text).join('  ')).join('\n')
}
