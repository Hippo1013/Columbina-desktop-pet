/* 将验收底图与活动部件分别装入 PSD。每个图层保留自己的偏移和透明通道。 */
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {PNG}=require('pngjs'),{writePsdBuffer,readPsd}=require('ag-psd')
require('ag-psd').initializeCanvas(require('@napi-rs/canvas').createCanvas, (width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}))
const {compose,checkComposite}=require('./braid-psd.cjs')
const root=path.dirname(__dirname)
const image=(...p)=>{
 const {width,height,data}=PNG.sync.read(fs.readFileSync(path.join(root,...p)))
 return {width,height,data:new Uint8ClampedArray(data)}
}
const states=require('../motion.json').states,book=require('../layers/parts.json')
const directory=path.join(root,'editable')
fs.mkdirSync(directory,{recursive:true})
const results={}
for(let [idx,id] of ['waving','failed','running','review'].entries()){
 const origin=image('refs',id+'.png')
 const {width,height}=origin
 const pose=book[id]
 const layers=pose.parts.map(l=>{
  let imageData=image('layers',id,l.id+'.png')
  const hidden=['smile','lidL','lidR','elbow','drape','mask'].includes(l.id)
  return {name:l.label+'  /  '+l.id,left:l.x,top:l.y,imageData,hidden}
 })
 const {front,back,composite}=compose(id,origin)
 const children=[
  {name:'动作原件  ·  关节与位置见 parts.json',hidden:true,opened:true,children:layers},
  ...back,
  {name:'验收定稿  ·  '+states[id].label+'  ·  F0'+(states[id].anchor+1),left:0,top:0,imageData:origin},
  ...front
 ]
 const data=writePsdBuffer({width,height,children,imageData:composite},{noBackground:true,compress:true,generateThumbnail:false})
 const file='0'+(idx+1)+'-'+id+'.psd'
 fs.writeFileSync(path.join(directory,file),data)
 const checked=readPsd(data,{useImageData:true,skipThumbnail:true})
 assert.equal(checked.children[0].children.length,pose.parts.length)
 assert.equal(checked.width,width);assert.equal(checked.height,height)
 let pixels=0
 for(let [i,l] of checked.children[0].children.entries()){
   assert.equal(l.left,layers[i].left);assert.equal(l.top,layers[i].top)
   const a=l.imageData,b=layers[i].imageData
   assert.equal(a.width,b.width);assert.equal(a.height,b.height)
   assert.ok(Buffer.from(a.data).equals(Buffer.from(b.data)),id+' '+l.name)
   pixels+=a.width*a.height
 }
 assert.ok(Buffer.from(checked.children[1+back.length].imageData.data).equals(Buffer.from(origin.data)))
 checkComposite(checked.imageData,composite)
 for(let i=1;i<children.length;i++){
   const a=checked.children[i],b=children[i]
   assert.equal(a.left,b.left);assert.equal(a.top,b.top)
   assert.ok(Buffer.from(a.imageData.data).equals(Buffer.from(b.imageData.data)))
 }
 results[file]={braidLayers:front.length+back.length,compositeVerified:true,sources:layers.length,offsetsVerified:true,channelBytesVerified:true,pixels}
 console.log(file,layers.length,data.length)
}
fs.writeFileSync(path.join(root,'qa','psd.json'),JSON.stringify(results,null,2)+'\n')
