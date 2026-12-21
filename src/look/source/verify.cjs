/* Each direction is one independently painted source. Only the front-up neck has a source edit. */
'use strict'
const assert=require('node:assert/strict')
const {labels,direction,nearest,advance}=require('./look.js').LookRig
const {directions}=require('../directions.json')
const config=require('./poses.json')
const {hash,read,original,json,crop,cell,renderView}=require('./build.cjs')
const {plan,place}=require('./fit.cjs')
const {widenNeck}=require('./neck.cjs')
const art=require('./artwork/full.json').directions
const report={ok:true,method:'Full drawings with local body alignment and one shared chest accessory',directions:[],transitions:0}
assert.equal(directions.length,16)
assert.equal(art.length,16)
for(const field of ['source','sourceSHA256','masterRGBA','rgba']){
 assert.equal(new Set(directions.map(d=>d[field])).size,16)
}
assert.equal(nearest(0,0),-1)
function checkNeck(raw){
 const im=read('adjusted/000.png')
 assert.equal(hash(im),hash(widenNeck(raw)))
 assert.equal(im.width,raw.width);assert.equal(im.height,raw.height)
 let count=0,l=raw.width,t=raw.height,r=-1,b=-1
 for(let y=0;y<raw.height;y++)for(let x=0;x<raw.width;x++){
   const n=4*(y*raw.width+x)
   assert.equal(raw.data[n+3],im.data[n+3])
   if(raw.data.readUInt32LE(n)===im.data.readUInt32LE(n))continue
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);count++
 }
 function widthAt577(image){
   let n=0
   for(let x=635;x<735;x++) n+=image.data[4*(577*image.width+x)]>=160
   return n
 }
 const widths=[widthAt577(raw),widthAt577(im)]
 assert.deepEqual([l,t,r,b,count],[653,566,721,586,743])
 assert.deepEqual(widths,[45,55])
 // Compare a control made from the untouched source with the same fit and downsampling.
 const before=cell(place(raw,config.frames['000'],false))
 const after=read('frames/000.png')
 let nativeChanges=0
 for(let y=0;y<208;y++)for(let x=0;x<192;x++){
   const k=4*(x+y*192)
   assert.equal(before.data[k+3],after.data[k+3])
   if([0,1,2].every(i=>before.data[k+i]===after.data[k+i]))continue
   assert(x>=120&&x<=129&&y>=116&&y<=118)
   assert(after.data[k+3]>16)
   nativeChanges++
 }
 assert.equal(nativeChanges,18)
 json('qa/neck.json',{source:'source/artwork/full/000.png',edited:'adjusted/000.png',
         dimensions:[im.width,im.height],changedPixels:count,boundsInclusive:[l,t,r,b],alphaChanges:0,
         row:577,xRangeInclusive:[635,734],redThresholdInclusive:160,widths,
         native:{changedPixels:nativeChanges,boundsInclusive:[120,116,129,118],alphaChanges:0},
         sourceRGBA:hash(raw),editedRGBA:hash(im)})
 return im
}
// The protected set also follows the chin for the five downward poses.
// Check both the fitted drawing and the sample map, including its edges.
const {bodyFit,boundary}=require('./body.cjs')
const {frames}=require('./body-offsets.json')
assert.deepEqual(Object.keys(frames).sort(),labels.slice(1).sort())
const accessory=read('master/000.png')
function checkRegistration(id,control,hd){
 const {width,height}=hd,field=bodyFit(id,width)
 const limits=Array.from({length:width},(_,x)=>7*boundary(id,(x+.5)/7))
 const oldX=new Float64Array(width),oldY=new Float64Array(width)
 let protectedPixels=0,maxD2=0,minArea=1,maxArea=1,changedPixels=0
 for(let y=0;y<height;y++){
   const active=field&&field.scan(y)
   let lastX=0,lastY=0
   for(let x=0;x<width;x++){
     const k=4*(y*width+x),dx=active?field.dx[x]:0,dy=active?field.dy[x]:0
     const identical=hd.data.readUInt32LE(k)===control.data.readUInt32LE(k)
     if(!identical)changedPixels++
     if(!field||y+.5<=limits[x]||y>=7*199||x<7*43||x>=7*191){
       if(!identical||dx||dy)assert.fail(id+' change in protected area at '+[x,y])
       protectedPixels++
     }
     // Local signed area in the additional coordinate transform must stay positive.
     const area=(1+dx-lastX)*(1+dy-oldY[x])-(dy-lastY)*(dx-oldX[x])
     minArea=Math.min(minArea,area);maxArea=Math.max(maxArea,area)
     maxD2=Math.max(maxD2,dx*dx+dy*dy)
     oldX[x]=lastX=dx;oldY[x]=lastY=dy
   }
 }
 assert(minArea>0&&Number.isFinite(maxArea)&&maxD2<=14*14,id+' unsafe detail adjustment')
 assert.equal(changedPixels===0,id==='000')
 const round=v=>Number(v.toFixed(5))
 return {controlMasterRGBA:hash(control),controlFrameRGBA:hash(cell(control)),protectedPixels,
   changedPixels,protectedChanges:0,maxNativeSampleOffset:round(Math.sqrt(maxD2)/7),
   localAreaRatio:[round(minArea),round(maxArea)]}
}
for(const [i,item] of directions.entries()){
 const id=labels[i],p=config.frames[id],raw=original(id)
 assert.equal(item.id,id)
 assert.equal(item.sourceSHA256,p.sha256)
 assert.equal(item.source,'source/artwork/'+art[i].source)
 assert.equal(art[i].direction,id)
 assert.equal(item.row,9+(i>>3));assert.equal(item.column,i%8)
 assert.equal(item.angle,i*22.5)
 assert.deepEqual(item.registration,plan(p))
 const source=i===0?checkNeck(raw):raw
 const hd=read('master/'+id+'.png'),rigid=place(source,p,false)
 const control=place(source,p,true,false)
 // Compare the previous registration with the rigid pose, and each final
 // head with its original pose above the shoulder and chin boundary.
 const head=im=>hash(crop(im,535,0,625,990))
 assert.equal(head(control),head(rigid),id+' rigid head control')
 const alignment=checkRegistration(id,control,hd)
 assert.equal(hash(hd),item.masterRGBA,id+' metadata')
 assert.equal(hash(cell(hd)),item.rgba,id+' native pixels')
 if(i===0)assert.equal(hash(hd),hash(rigid),'unexpected adjustment outside 000 neck')
 assert.equal(hash(hd),hash(renderView(id,source,accessory)),id+' drawing')
 assert.equal(nearest(...direction(item.angle)),i)
 for(const sign of [-1,1]){
   assert.equal(nearest(...direction(item.angle+12*sign),i),i)
   assert.equal(nearest(...direction(item.angle+14*sign),i),(i+sign+16)%16)
 }
 for(let j=0;j<16;j++){
   let current=i,dist=Math.min(Math.abs(i-j),16-Math.abs(i-j))
   for(let steps=0;steps<dist;steps++){
     const next=advance(current,j)
     assert([1,15].includes((next-current+16)%16))
     current=next
   }
   assert.equal(current,j);report.transitions++
 }
 report.directions.push({id,source:item.source,sha256:item.sourceSHA256,
   sourceEdit:i===0?'neck only':null,uniformHeadCrop:true,alignment})
}
json('qa/keys.json',report)
json('qa/registration.json',{scale:config.scale,pin:config.pin,cell:config.frame,
  reference:'000',method:'Uniform scale at brooch. Per-view body offsets applied during source sampling. Fixed brooch and pendant from 000. No silhouette centring.'})
console.log(report.directions.length,'full-body views,',report.transitions,'transitions')
