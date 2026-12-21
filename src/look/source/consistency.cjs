'use strict'
const assert=require('node:assert/strict')
const {directions}=require('../directions.json')
const {cell,crop,hash,read,json}=require('./build.cjs')
const report={ok:true,sourceScale:7,visibleAlphaGreaterThan:16,views:[]}
const lower=new Set()
for(const {id,rgba,masterRGBA} of directions){
 const hd=read('master/'+id+'.png'),im=read('frames/'+id+'.png')
 assert.deepEqual([hd.width,hd.height,im.width,im.height],[1344,1456,192,208])
 assert.equal(hash(hd),masterRGBA)
 assert.equal(hash(im),rgba)
 assert.equal(hash(cell(hd)),rgba)
 const feet=hash(crop(im,0,164,192,44))
 lower.add(feet)
 let x0=192,x1=-1,y0=208,y1=-1
 for(let y=0;y<208;y++)for(let x=0;x<192;x++){
   if(im.data[4*(y*192+x)+3]<=16)continue
   x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
 }
 assert(x0>0&&x1<191&&x0<x1&&y0>0&&y0<y1&&y1===194,id)
 report.views.push({id,rgba,masterRGBA,boundsInclusive:[x0,y0,x1,y1],lower44RGBA:feet})
}
report.distinctLowerDrawings=lower.size
assert.equal(lower.size,16)
json('qa/consistency.json',report)
console.log(lower.size,'independent lower drawings with the same baseline')
