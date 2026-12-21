/* 四组同步预览。桌宠节奏读取正式动作时长，右侧慢放与网页使用相同的三秒插值。 */
'use strict'
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{once}=require('node:events')
const {createCanvas,ImageData}=require('@napi-rs/canvas')
const {GIFEncoder}=require('gifenc')
const {stableColors}=require('./panel-colors.cjs')
const {conf,readScene,paletteFor}=require('./build.cjs'),{StageAnimations}=require('./animations.js')
const out=path.join(__dirname,'../preview')
const {model,images,extra}=readScene(),engine=StageAnimations.instantiate(model,images,conf,extra)
const ids=['waving','failed','running','review'],format=i=>String(i).padStart(2,'0')
function art(id,frame,render=engine.render){
  const image=render(id,frame,672),p=createCanvas(672,728)
  p.getContext('2d').putImageData(new ImageData(image.data,672,728),0,0)
  return p
}
const cells=Object.fromEntries(ids.map(id=>[id,conf.states[id].ms.map((_,i)=>art(id,i))]))
const sum=a=>a.reduce((x,y)=>x+y,0)
function at(id,ms){
  const times=conf.states[id].ms,total=sum(times)
  let t=ms%total,i=0
  while(i<times.length-1&&t>=times[i])t-=times[i++]
  return i
}
function radial(g,x,y,r,a,b){
  const c=g.createRadialGradient(x,y,0,x,y,r)
  c.addColorStop(0,a);c.addColorStop(1,b)
  return c
}
function text(g,v,x,y,font,color,align='center'){
  g.fillStyle=color;g.font=font;g.textAlign=align;g.textBaseline='middle';g.fillText(v,x,y)
}
const song=s=>'bold '+s+'px "Songti SC", "Hiragino Sans GB", serif'
const italic=s=>'italic '+s+'px Georgia,serif'
// 小尺寸同屏预览用面积加权缩小，避免羽毛和发缘出现锯齿。
function thumbnail(c){
  const w=264,h=286,scale=c.width/w,im=createCanvas(w,h),g=im.getContext('2d')
  const raw=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  const out=g.createImageData(w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const l=x*scale,t=y*scale,r=(x+1)*scale,b=(y+1)*scale
    let a=0,red=0,green=0,blue=0
    for(let v=Math.floor(t);v<b;v++)for(let u=Math.floor(l);u<r;u++){
      const k=4*(v*c.width+u)
      const weight=(Math.min(u+1,r)-Math.max(u,l))*(Math.min(v+1,b)-Math.max(v,t))*raw[k+3]
      a+=weight;red+=weight*raw[k];green+=weight*raw[k+1];blue+=weight*raw[k+2]
    }
    if(a>0)out.data.set([red/a,green/a,blue/a,a/(scale*scale)],4*(y*w+x))
  }
  g.putImageData(out,0,0)
  return im
}
function four(){
  const small=Object.fromEntries(ids.map(id=>[id,cells[id].map(thumbnail)]))
  const W=600,H=650,canvas=createCanvas(W,H),g=canvas.getContext('2d')
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
  const card=createCanvas(W,H),h=card.getContext('2d')
  h.fillStyle='#faf8f6';h.fillRect(0,0,W,H)
  for(const [i,id] of ids.entries()){
    const x=9+(i%2)*295,y=9+Math.floor(i/2)*320
    h.fillStyle=radial(h,x+147,y+143,203,'#fffaf8',['#f1e5ed','#ebeaf9','#faeede','#e8e7f7'][i])
    h.beginPath();h.roundRect(x,y,287,312,17);h.fill()
    text(h,format(i+1),x+15,y+20,italic(16),'#99597a','left')
    text(h,conf.states[id].label,x+143.5,y+283,song(17),'#4b304a')
  }
  const before=Object.fromEntries(ids.map(id=>[id,conf.states[id].ms.map((_,i)=>thumbnail(art(id,i,engine.base)))]))
  function raster(t,poses){
    g.drawImage(card,0,0)
    for(const [i,id] of ids.entries())g.drawImage(poses[id][at(id,t)],20+(i%2)*295,-1+Math.floor(i/2)*320,264,286)
    return g.getImageData(0,0,W,H).data
  }
  const pal=paletteFor('四组动作')
  const enc=GIFEncoder(),cuts=[0]
  for(let t=20;t<4900;t+=20)if(ids.some(id=>at(id,t)!==at(id,t-20)))cuts.push(t)
  cuts.push(4900)
  let prev
  for(let i=0;i<cuts.length-1;i++){
    const frame=stableColors(raster(cuts[i],before),raster(cuts[i],small),pal),p=frame.slice()
    if(prev)for(let j=0;j<p.length;j++)if(p[j]===prev[j])p[j]=255
    enc.writeFrame(p,W,H,{palette:prev?undefined:pal,transparent:true,transparentIndex:255,dispose:1,repeat:0,delay:cuts[i+1]-cuts[i]})
    prev=frame
  }
  enc.finish();fs.writeFileSync(path.join(out,'四组动作.gif'),enc.bytes())
  console.log('四组同屏',cuts.length-1,'帧',cuts.at(-1),'ms')
}
async function movie(){
  const W=1600,H=900,canvas=createCanvas(W,H),g=canvas.getContext('2d')
  const proc=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,'-r','30','-i','pipe:0','-an','-vcodec','libx264','-crf','15','-preset','fast','-pix_fmt','yuv420p','-threads','4','-movflags','+faststart',path.join(out,'四组动作对比.mp4')],{stdio:['pipe','inherit','inherit']})
  const exit=once(proc,'exit')
  for(const [index,id] of ids.entries()){
    const {ms,label}=conf.states[id],n=ms.length
    const bg=createCanvas(W,H),b=bg.getContext('2d')
    for(let side=0;side<2;side++){
      const x=800*side,color=side?'#fff5f9':'#3a2b43',ink=side?'#eccbdb':'#995571'
      b.fillStyle=side?radial(b,x+410,452,610,'#57455d','#2c273e'):radial(b,x+406,448,610,'#fffaf5','#eee8f2')
      b.fillRect(x,0,800,900)
      text(b,'C O L U M B I N A    /    A 2 . 3',x+43,45,'18px Georgia,serif',ink,'left')
      text(b,format(index+1)+'  /  04',x+758,45,italic(24),ink,'right')
      text(b,label,x+43,94,song(35),color,'left')
      text(b,side?'骨骼慢放   ·   3 秒':'桌宠节奏   ·   '+n+' 帧',x+758,96,'23px "PingFang SC", "Hiragino Sans GB", "Songti SC", serif',color,'right')
    }
    const slow=Array.from({length:90},(_,i)=>art(id,i*n/90))
    for(let frame=0;frame<180;frame++){
      const t=frame*1000/30,i=at(id,t),j=frame%90
      g.drawImage(bg,0,0)
      for(let side=0;side<2;side++){
        const x=800*side,progress=side?j/90:(t%sum(ms))/sum(ms)
        const ink=side?'#f2ccdf':'#ad5574',pass=side?'#fff3f8':'#3a2b43'
        g.drawImage(side?slow[j]:cells[id][i],x+76,126,648,702)
        text(g,format((side?Math.floor(j*n/90):i)+1)+' / '+format(n),x+44,843,'21px Georgia,serif',pass,'left')
        g.fillStyle=side?'#69586e':'#d9cdd7';g.fillRect(x+166,840,576,4)
        g.fillStyle=ink;g.fillRect(x+166,840,576*progress,4)
        for(let p=0;p<n;p++){
          const mark=side?p/n:sum(ms.slice(0,p))/sum(ms)
          g.beginPath();g.arc(x+166+576*mark,842,4.1,0,Math.PI*2);g.fill()
        }
      }
      if(!proc.stdin.write(Buffer.from(canvas.data())))await once(proc.stdin,'drain')
    }
    console.log('对照视频',label,n,'帧')
  }
  proc.stdin.end();const [code]=await exit
  if(code!==0)throw Error('ffmpeg '+code)
}
four()
if(process.argv.includes('--movie'))movie().catch(e=>{console.error(e);process.exitCode=1})
