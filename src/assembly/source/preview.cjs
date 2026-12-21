/* Read final, validated pixels only. For MP4 pass an empty scratch directory as argv[2]. */
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process'),R=path.dirname(__dirname)
const S=path.join(R,'../motion'),D=path.join(R,'../look')
const fromSource=require('node:module').createRequire(path.join(S,'source/build.cjs'))
const {gif,apng,png,conf,hash,paletteFor}=fromSource('./build.cjs'),{PNG}=fromSource('pngjs')
const {GIFEncoder}=fromSource('gifenc')
const {stableColors,baseImages}=fromSource('./panel-colors.cjs')
const {createCanvas,loadImage}=fromSource('@napi-rs/canvas')
const {frame}=require(path.join(D,'source/web.cjs'))
const dir=path.join(R,'preview'),filepath=p=>path.join(dir,p)
function save(p,data){fs.mkdirSync(path.dirname(filepath(p)),{recursive:true});fs.writeFileSync(filepath(p),data)}
const encoded=fs.readFileSync(path.join(R,'spritesheet.png')),atlas=PNG.sync.read(encoded)
const validation=require(path.join(R,'qa/validation.json'))
assert(validation.ok&&validation.sha256===hash({data:encoded}))
const order=['idle','running-right','running-left','waving','jumping','failed','waiting','running','review']
const ids=['waving','failed','running','review','idle','waiting','jumping','running-right','running-left']
const hero=[1,4,2,2,0,2,2,4,4]
const cn=['上','上偏右','右上','右偏上','右','右偏下','右下','下偏右','下','下偏左','左下','左偏下','左','左偏上','左上','上偏左']
const states=conf.states,images={},decoded={}
const label=id=>id==='look'?'鼠标跟随':states[id].label
const duration=id=>id==='look'?new Array(16).fill(190):states[id].ms
const total=a=>a.reduce((x,y)=>x+y,0)
const W=864,H=544
const muted='#885f78',ink='#422841',wine='#824965',paper='#faf8f7'
const yes=process.argv[2]&&path.resolve(process.argv[2])
const fill=(g,c,x,y,w,h,r=0)=>{g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()}
function line(g,c,x,y,w,h=1){g.fillStyle=c;g.fillRect(x,y,w,h)}
function circ(g,x,y,r,c,stroke=false){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);if(stroke){g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}
}
function star(g,x,y,r,c){
 g.beginPath();g.moveTo(x,y-r)
 for(let k=0;k<4;k++){
   let t=k*Math.PI/2
   g.quadraticCurveTo(x,y,x+Math.cos(t)*r,y+Math.sin(t)*r)
 }
 g.fillStyle=c;g.fill()
}
function text(g,s,x,y,f,c=ink,align='center'){
 g.fillStyle=c;g.font=f;g.textAlign=align;g.textBaseline='middle';g.fillText(s,x,y)
}
const font=n=>'bold '+n+'px "Songti SC", "STSong", "Hiragino Sans GB", serif'
const ui=n=>n+'px "PingFang SC", "Hiragino Sans GB", sans-serif'
const rom=n=>'italic '+n+'px Georgia,serif'
function art(g,key,i,x,y,w=192,poses=images){
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
 g.drawImage(poses[key][i],x,y,w,w*13/12)
}
function atmosphere(g,x,y,w,h,r=22){
 const c=g.createRadialGradient(x+w*.51,y+h*.48,10,x+w*.51,y+h*.47,h*.75)
 c.addColorStop(0,'#fffaf6');c.addColorStop(.54,'#f8edf1');c.addColorStop(1,'#e1dff2')
 fill(g,c,x,y,w,h,r)
}
function rowPanel(id,i,poses=images){
 const canvas=createCanvas(W,H),g=canvas.getContext('2d')
 fill(g,paper,0,0,W,H)
 atmosphere(g,12,12,448,H-24)
 circ(g,236,262,185,'#ddc5d5',true)
 g.setLineDash([2,6]);circ(g,236,262,191,'#c99eb7',true);g.setLineDash([])
 star(g,79,159,7,'#c892ad');star(g,385,379,6,'#cba4b4')
 text(g,'Columbina',37,42,rom(22),wine,'left')
 text(g,'A2.3',430,42,rom(17),muted,'right')
 art(g,id,i,68,74,336,poses)
 if(id==='look'){
    let angle=i*Math.PI/8
    circ(g,236+Math.sin(angle)*185,262-Math.cos(angle)*185,13,'#fbf5f6')
    star(g,236+Math.sin(angle)*185,262-Math.cos(angle)*185,13,'#ab587d')
 }
 text(g,id==='look'?cn[i]+'  ·  '+i*22.5+'°':label(id),236,476,font(23))
 const n=duration(id).length,w=id==='look'?10:20
 for(let k=0;k<n;k++)fill(g,k===i?wine:'#d9c5d4',236-(w+4)*n/2+k*(w+4)+2,502,w,4,2)
 text(g,'哥伦比娅',488,44,font(26),ink,'left')
 text(g,'九组动作   /   十六个朝向',837,45,ui(14),muted,'right')
 ids.forEach((key,j)=>{
   const x=484+j%3*121,y=81+Math.floor(j/3)*128,active=id===key
   fill(g,active?'#aa6b8b':'#e9e2e6',x,y,111,117,13)
   fill(g,active?'#f7e7ee':'#fffeff',x+(active?2:1),y+(active?2:1),111-(active?4:2),117-(active?4:2),active?11:12)
   art(g,key,active?i:hero[j],x+13.5,y-1,84,poses)
   text(g,label(key),x+55.5,y+98,ui(14),active?wine:ink)
   if(active)star(g,x+13,y+13,6,'#a55a7c')
 })
 fill(g,id==='look'?'#f2e1ed':'#f0ebf1',484,473,353,46,13)
 text(g,'鼠标跟随',500,496,ui(15),wine,'left')
 for(let k=0;k<16;k++){let a=599+k*14.6;circ(g,a,496,2.9,k%4?'#c1a9bb':'#a4849d');if(id==='look'&&i===k){circ(g,a,496,6.1,wine);circ(g,a,496,2.4,'white')}}
 return canvas
}
function contact(){
 const width=1000,h=107,canvas=createCanvas(width,h*11+93),g=canvas.getContext('2d')
 fill(g,'#f8f6f7',0,0,width,canvas.height)
 text(g,'哥伦比娅',24,42,font(29),ink,'left')
 text(g,'A2.3',164,43,rom(21),wine,'left')
 text(g,'57 帧动作   ·   1 帧静止   ·   16 个朝向',975,42,ui(17),muted,'right')
 ;[...order,'look','look'].forEach((id,j)=>{
   let y=75+h*j
   fill(g,j%2?'#f0edf5':'#f6ecf0',13,y,width-26,h-4,13)
   text(g,String(j).padStart(2,'0'),29,y+33,rom(15),muted,'left')
   text(g,id==='look'?(j===9?'环视 · 右半圈':'环视 · 左半圈'):label(id),28,y+61,font(18),ink,'left')
   for(let k=0;k<8;k++){
     let x=145+105*k,idx=j===10?8+k:k
     if(!j&&k===6){
       art(g,'neutral',0,x+5,y-4,92)
       text(g,'A',x+9,y+15,rom(16),wine)
     }else if(idx<images[id].length){
       if(id==='look')text(g,idx*22.5+'°',x+13,y+12,rom(11),wine)
       art(g,id,idx,x+5,y-4,92)
     }
   }
 })
 save('图集一览.png',canvas.toBuffer('image/png'))
}
function stills(){
 const canvas=createCanvas(864,271),g=canvas.getContext('2d')
 fill(g,'#faf8f8',0,0,864,271)
 ids.slice(0,4).forEach((id,j)=>{
  const x=216*j,i=hero[j]
  atmosphere(g,x+5,5,206,261,16)
  art(g,id,i,x+12,0)
  text(g,label(id),x+108,217,font(18),ink)
  text(g,'第 '+(i+1)+' 帧   ·   '+total(duration(id).slice(0,i))+' ms',x+108,244,ui(13),muted)
 })
 save('定稿四帧.png',canvas.toBuffer('image/png'))
}
// 双辫同位置对照。沿用同一眼神与口型，只切换远侧发束。
async function compareBraids(){
 const {extra}=fromSource('./build.cjs').readScene()
 const list=[['neutral','待机与回中'],['waving','歪头挥手'],['running','轻敲三角铁'],['review','双眼偷看']]
 const canvas=createCanvas(1376,742),g=canvas.getContext('2d')
 fill(g,'#faf8f8',0,0,1376,742)
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
 for(let row=0;row<2;row++){
   const y=58+row*339
   fill(g,row?'#854860':'#eee4e9',12,y,60,325,17)
   Array.from(row?'双辫':'原稿').forEach((c,j)=>text(g,c,42,y+144+j*35,font(25),row?'#fffafa':wine))
 }
 for(const [i,[id,title]] of list.entries()){
   const x=86+i*323
   text(g,title,x+156,31,font(24),ink)
   const orig=id==='neutral'?fs.readFileSync(path.join(S,'refs/neutral.png')):png(extra.refs[id])
   const current=fs.readFileSync(path.join(S,'keyframes',id+'.png'))
   for(const [row,src] of [orig,current].entries()){
     const y=58+row*339
     atmosphere(g,x,y,312,325,16)
     const img=await loadImage(src)
     g.save();g.beginPath();g.roundRect(x,y,312,325,16);g.clip()
     g.drawImage(img,354,129,936,975,x,y,312,325)
     g.restore()
   }
 }
 save('双辫对比.png',canvas.toBuffer('image/png'))
}
async function main(){
 if(yes)fs.mkdirSync(yes,{recursive:true})
 for(const key of [...order,'look','neutral']){
   let a=key==='neutral'?[frame(atlas,0,6)]:duration(key).map((m,i)=>key==='look'?frame(atlas,9+(i>>3),i%8):frame(atlas,states[key].row,i))
   decoded[key]=a
   images[key]=await Promise.all(a.map(p=>loadImage(png(p))))
   if(key==='neutral')continue
   const stem=key==='look'?'环视':'states/'+key
   save(stem+'.gif',gif(a,duration(key),key))
   save(stem+'.png',apng(a,duration(key)))
 }
 const jump=['idle','jumping','idle']
 const frames=jump.flatMap(k=>decoded[k]),ms=jump.flatMap(duration)
 save('待机起跳.gif',gif(frames,ms,'idle-jump-idle'));save('待机起跳.png',apng(frames,ms))
 contact();stills();await compareBraids()
 const moves=['idle','waving','running-right','running-left','jumping','idle','waiting','running','failed','review','look']
 const plan=[]
 for(let id of moves){
   for(let i=0;i<duration(id).length;i++)plan.push({id,i,ms:duration(id)[i]})
 }
 const pixels=canvas=>canvas.getContext('2d').getImageData(0,0,W,H).data
 const before=await baseImages()
 before.look=images.look
 const palette=paletteFor('动作与环视')
 const enc=GIFEncoder();let frameCount=0
 let prev,last
 for(let [k,step] of plan.entries()){
   const {id,i,ms:dt}=step
   const cn=rowPanel(id,i)
   const w=stableColors(pixels(rowPanel(id,i,before)),pixels(cn),palette),indices=w.slice()
   if(prev)for(let n=0;n<w.length;n++)if(w[n]===prev[n])indices[n]=255
   prev=w
   enc.writeFrame(indices,W,H,{transparent:true,transparentIndex:255,dispose:1,palette:k?undefined:palette,delay:dt,repeat:0})
   if(yes){
      last=id+'-'+i+'.png'
      fs.writeFileSync(path.join(yes,last),cn.toBuffer('image/png'))
      for(let j=0;j<dt/10;j++){
         const dest=path.join(yes,'motion-'+String(frameCount++).padStart(5,'0')+'.png')
         fs.linkSync(path.join(yes,last),dest)
      }
   }
 }
 const seconds=total(plan.map(k=>k.ms))/1000
 enc.finish();save('动作与环视.gif',enc.bytes())
 if(yes){
   assert.equal(frameCount,Math.round(100*seconds))
   const v=spawnSync(process.env.FFMPEG||'ffmpeg',['-nostdin','-loglevel','error','-y','-framerate','100','-i','motion-%05d.png','-an','-t',String(seconds),'-c:v','libx264','-crf','15','-threads','4','-preset','medium','-pix_fmt','yuv420p','-r','100','-movflags','+faststart',filepath('动作与环视.mp4')],{cwd:yes,encoding:'utf8'})
   if(v.status!==0)throw Error(v.error?.message||v.stderr)
 }
 const manifest={source:'spritesheet.png',sha256:validation.sha256,seconds,width:W,height:H,frames:plan}
 fs.writeFileSync(path.join(R,'qa/timeline.json'),JSON.stringify(manifest,null,2)+'\n')
 console.log('state preview',plan.length,seconds,enc.bytes().length)
}
main().catch(e=>{console.error(e);process.exitCode=1})
