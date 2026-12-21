// Compare the same sixteen drawings before and after the detailed body fit.
// Fixed sample windows use sprite coordinates [left,top,right,bottom), even in HD.
// Do not remove differences with pairwise best alignments, or measure hidden RGB.
'use strict'
const assert=require('node:assert/strict')
const {json,read,hash,cell,original,save,req,crop}=require('./build.cjs')
const {labels}=require('./look.js').LookRig
const {frames}=require('./poses.json')
const {place}=require('./fit.cjs')
const {widenNeck}=require('./neck.cjs')
const {directions}=require('../qa/keys.json')
const {createCanvas,ImageData}=req('@napi-rs/canvas')
const {GIFEncoder,quantize,applyPalette}=req('gifenc')
const regions={
 body:[[107,133,144,138],[104,138,148,153],[100,153,151,157],[96,157,155,161],
       [95,161,158,165],[92,165,161,169],[88,169,165,173],[79,173,171,177],
       [69,177,177,181],[46,181,187,195]],
 brooch:[[120,137,132,147]],pendant:[[122,147,130,156]],
 cuffLeft:[[107,133,118,147]],cuffRight:[[134,133,144,147]],
 goldLeft:[[104,138,109,144]],goldRight:[[143,138,148,144]],
 hands:[[114,155,138,166]],knees:[[115,166,141,177]],feet:[[121,177,147,195]],
 tulleLeft:[[99,155,113,168]],tulleRight:[[140,155,154,168]],
 pleats:[[87,171,114,191],[147,171,163,191]],
 hemLeft:[[47,181,87,194]],hemRight:[[163,181,187,194]]
}
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
const round=x=>Number(x.toFixed(4))
function sample(frame,scale){
 const parts={}
 for(const [name,boxes] of Object.entries(regions)){
   const count=boxes.reduce((n,[x,y,r,b])=>n+(r-x)*(b-y),0)
   const rgb=new Int32Array(3*count*scale*scale)
   let k=0
   for(const [x,y,r,b] of boxes){
     for(let j=y*scale;j<b*scale;j++)for(let i=x*scale;i<r*scale;i++){
       const p=4*(j*frame.width+i),a=frame.data[p+3]
       const opacity=scale===1&&a<=16?0:a
       for(let c=0;c<3;c++)rgb[k++]=(frame.data[p+c]-128)*opacity
     }
   }
   parts[name]=rgb
 }
 return parts
}
function distance(a,b){
 let sum=0
 for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i])
 return sum/(255*a.length)
}
function compare(poses){
 const results={}
 for(const k of Object.keys(regions)){
   const matrix=poses.map((a,i)=>poses.map((b,j)=>i===j?null:
     [distance(a[0][k],b[0][k]),distance(a[1][k],b[1][k])]))
   const adjacent=matrix.map((row,i)=>row[(i+1)%row.length])
   const all=matrix.flatMap((row,i)=>row.slice(i+1))
   function describe(data){
     const before=mean(data.map(p=>p[0])),after=mean(data.map(p=>p[1]))
     return {pairs:data.length,improved:data.filter(p=>p[1]<p[0]).length,
             before:round(before),after:round(after),reductionPercent:round(100*(1-after/before)),
             peakBefore:round(Math.max(...data.map(p=>p[0]))),peakAfter:round(Math.max(...data.map(p=>p[1])))}
   }
   results[k]={adjacent:describe(adjacent),allPairs:describe(all)}
   if(k==='body'){
     results[k].transitions=adjacent.map(([a,b],i)=>({
       from:labels[i],to:labels[(i+1)%labels.length],before:round(a),after:round(b)
     }))
   }
 }
 return results
}
// Shared palette for all frames and both sides. Both panels show the same
// fixed crop from the 7x master; only resizing for review happens here.
const W=928,H=302,delay=240
function panel(before,after,index){
 const c=createCanvas(W,H),g=c.getContext('2d')
 function box(x,y,w,h,color,r=0){
   g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
 }
 function text(s,x,y,size,color,bold=false){
   g.fillStyle=color;g.textAlign='center';g.textBaseline='middle'
   g.font=(bold?'600 ':'')+size+'px "PingFang SC","Hiragino Sans GB",sans-serif'
   g.fillText(s,x,y)
 }
 box(0,0,W,H,'#faf8f8')
 for(const [i,image] of [before,after].entries()){
   const x=14+i*457,w=443
   const p=crop(image,43*7,127*7,147*7,70*7)
   const src=createCanvas(p.width,p.height)
   src.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.data),p.width,p.height),0,0)
   text(i?'微调后':'微调前',x+w/2,22,18,i?'#813e61':'#554250',true)
   box(x,43,w,216,'#e9e6ef',11)
   g.save();g.clip()
   g.imageSmoothingQuality='high'
   g.drawImage(src,x+1,43,441,210)
   g.restore()
 }
 const dir=['正上','上偏右','右上','右偏上','正右','右偏下','右下','下偏右',
            '正下','下偏左','左下','左偏下','正左','左偏上','左上','上偏左']
 text(dir[index]+'   '+Number(labels[index])+'°',W/2-90,281,15,'#67425b',true)
 for(let n=0;n<16;n++)box(W/2-21+n*12,278,9,5,n===index?'#813e61':'#d5c3cf',2)
 return g.getImageData(0,0,W,H).data
}
function compareGIF(frames){
 const enc=GIFEncoder(),pixels=[]
 frames.forEach((frame,n)=>{
   for(let k=n*4;k<frame.length;k+=4*19)pixels.push(frame[k],frame[k+1],frame[k+2],255)
 })
 const palette=quantize(Uint8Array.from(pixels),256,{format:'rgb565'})
 frames.forEach((frame,i)=>{
   enc.writeFrame(applyPalette(frame,palette,'rgb565'),W,H,
     {palette:i?undefined:palette,delay,repeat:0,dispose:1})
 })
 enc.finish()
 save('preview/身体细节对比.gif',enc.bytes())
}
const native=[],hd=[],panels=[]
for(const [i,id] of labels.entries()){
 const input=original(id)
 const control=place(i===0?widenNeck(input):input,frames[id],true,false)
 const current=read('master/'+id+'.png')
 assert.equal(hash(control),directions[i].alignment.controlMasterRGBA)
 const pair=[control,current],cells=pair.map(cell)
 assert.equal(hash(cells[1]),hash(read('frames/'+id+'.png')))
 panels.push(panel(control,current,i))
 native.push(cells.map(f=>sample(f,1)))
 hd.push(pair.map(f=>sample(f,7)))
}
const report={
 method:'Mean absolute RGB difference on grey 128 (0-255), estimated at fixed positions, equally weighted pairs. Includes 337.5 to 0. Native alpha <=16 cleared. HD uses full alpha.',
 control:'First-pass fitting of the same 16 source PNGs, including the approved 000 neck.',
 regionConvention:'[left,top,right,bottom) in 192x208. Body uses its own window, not a sum of overlapping detail boxes. Some hair or shadows may overlap the edges.',
 regions,native:compare(native),master:compare(hd)
}
json('qa/body.json',report)
compareGIF(panels)
console.log('16 native transitions:',report.native.body.adjacent,report.native.body.allPairs)
