/* Every panel has the same coordinate origin and the same 192 × 208 aperture. */
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const R=path.dirname(__dirname),S=path.join(R,'../motion')
const req=require('node:module').createRequire(path.join(S,'source/build.cjs'))
const {conf,hash,png,paletteFor}=req('./build.cjs'),{PNG}=req('pngjs')
const {createCanvas,loadImage}=req('@napi-rs/canvas')
const {GIFEncoder}=req('gifenc')
const {stableColors,baseImages}=req('./panel-colors.cjs')
const {frame}=require('../../look/source/web.cjs')
const source=fs.readFileSync(path.join(R,'spritesheet.png')),atlas=PNG.sync.read(source)
const neutral=frame(atlas,0,6)
const {states}=conf
const order=['waving','running','review','waiting','idle','failed','running-left','jumping','running-right']
const samples={},pics={},events=new Set([0,360,3440])
const total=a=>a.reduce((u,v)=>u+v,0)
function bounds(im){
 let x0=192,y0=208,x1=0,y1=0
 for(let j=3;j<im.data.length;j+=4){
  if(im.data[j]<=16)continue
  const x=(j>>2)%192,y=Math.floor(j/768)
  x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1)
 }
 return {x0,x1,y0,y1,cx:(x0+x1)/2}
}
function phase(k,ms){
 const a=states[k].ms,t=ms-360
 if(t<0||t>=total(a)*2)return -1
 let rem=t%total(a)
 for(let i=0;i<a.length;i++){if(rem<a[i])return i;rem-=a[i]}
 return -1
}
const W=636,H=738
function scene(moment,poses=pics){
 let page=createCanvas(W,H),g=page.getContext('2d')
 g.fillStyle='#f8f6f7';g.fillRect(0,0,W,H)
 for(let j=0;j<order.length;j++){
   const k=order[j],i=phase(k,moment),x=6+j%3*210,y=6+Math.floor(j/3)*244
   const dark=(j===1||j===3||j===5||j===7)
   const grad=g.createRadialGradient(x+111,y+96,16,x+103,y+104,162)
   grad.addColorStop(0,dark?'#55475e':'#fffcf6');grad.addColorStop(1,dark?'#332b45':'#ebe4f3')
   g.fillStyle=grad;g.beginPath();g.roundRect(x,y,204,238,14);g.fill()
   g.drawImage(i<0?poses.A:poses[k][i],x+6,y+1)
   g.textBaseline='middle';g.textAlign='center'
   g.fillStyle=dark?'#fff2ef':'#4a3048';g.font='bold 16px "Songti SC"'
   g.fillText(states[k].label,x+102,y+216)
   g.fillStyle=dark?'#efcedd':'#865777'
   g.font='italic 14px Georgia';g.textAlign='left';g.fillText(i<0?'A':String(i+1).padStart(2,'0'),x+12,y+17)
 }
 return page
}
async function run(){
 const qa={sha256:hash({data:source}),cells:[192,208],pauseAtStart:360,overviewMs:3440,contactTimelineQuantumMs:20,neutral:bounds(neutral),states:{}}
 assert.equal(qa.sha256,require(path.join(R,'qa/validation.json')).sha256)
 pics.A=await loadImage(png(neutral))
 let still=[],seated=[],every=[]
 for(let [j,id] of order.entries()){
    const {ms,row}=states[id]
    const cells=ms.map((m,i)=>frame(atlas,row,i)),boxes=cells.map(bounds)
    samples[id]=cells;pics[id]=await Promise.all(cells.map(im=>loadImage(png(im))))
    const hist=[]
    let time=360
    for(let l=0;l<2;l++)for(let [k,m] of ms.entries()){
      hist.push({at:time,cell:k});events.add(time);time+=m
    }
    events.add(time);hist.push({at:time,cell:'A'})
    const sitting=!['running-left','running-right','jumping'].includes(id)
    every.push(...boxes)
    if(sitting)seated.push(...boxes)
    qa.states[id]={row,sitting,boxes,hist}
 }
 const boundsFor=(a,p)=>[Math.min(...a.map(b=>b[p])),Math.max(...a.map(b=>b[p]))]
 qa.sittingBottom=boundsFor(seated,'y1')
 qa.sittingCenter=boundsFor(seated,'cx')
 qa.allCenters=boundsFor(every,'cx')
 qa.maximumSeatedOffset=Math.max(...seated.map(k=>Math.abs(k.y1-qa.neutral.y1)))
 qa.jumpLandsOnA=hash(neutral)===hash(samples.jumping.at(-1))
 assert(qa.jumpLandsOnA&&qa.maximumSeatedOffset<=1)
 const rgba=g=>g.getContext('2d').getImageData(0,0,W,H).data
 const before=await baseImages()
 const pal=paletteFor('九组切换')
 const enc=GIFEncoder(),times=[...new Set([...events].map(t=>20*Math.ceil(t/20)))].sort((a,b)=>a-b)
 let prev
 for(let j=0;j<times.length-1;j++){
    const a=scene(times[j]),d=times[j+1]-times[j]
    const p=stableColors(rgba(scene(times[j],before)),rgba(a),pal),change=p.slice()
    if(prev)for(let k=0;k<p.length;k++)if(p[k]===prev[k])change[k]=255
    enc.writeFrame(change,W,H,{palette:prev?undefined:pal,transparent:true,transparentIndex:255,dispose:1,delay:d,repeat:0});prev=p
 }
 enc.finish()
 fs.writeFileSync(path.join(R,'preview/九组切换.gif'),enc.bytes())
 fs.writeFileSync(path.join(R,'qa/switches.json'),JSON.stringify({...qa,events:times},null,2)+'\n')
 console.log(times.length-1,'panels',enc.bytes().length,qa.allCenters,qa.sittingBottom)
}
run().catch(e=>{console.error(e);process.exitCode=1})
