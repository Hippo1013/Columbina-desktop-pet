/* One full-size editable drawing per layer. Only 000 is visible on opening. */
'use strict'
const assert=require('node:assert/strict')
const {read,req,save,json,hash,original}=require('./build.cjs')
const {labels}=require('./look.js').LookRig
const {writePsdBuffer,readPsd,initializeCanvas}=req('ag-psd')
const {createCanvas,ImageData}=req('@napi-rs/canvas')
const names=['正上','上偏右','右上','右偏上','正右','右偏下','右下','下偏右','正下','下偏左','左下','左偏下','正左','左偏上','左上','上偏左']
initializeCanvas(createCanvas,(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}))
const {frame:[width,height]}=require('./poses.json')
function layers(){
 const children=labels.map((id,i)=>{
   const pic=read('master/'+id+'.png')
   assert.equal(pic.width,width)
   assert.equal(pic.height,height)
   return {name:id+'°  ·  '+names[i],left:0,top:0,hidden:i!==0,
           imageData:{width,height,data:new Uint8ClampedArray(pic.data)}}
 })
 const psd={width,height,imageData:children[0].imageData,children:children.reverse()}
 const encoded=writePsdBuffer(psd,{noBackground:true,compress:true,generateThumbnail:false})
 const out='editable/16向全身原画.psd'
 const checked=readPsd(encoded,{useImageData:true,skipThumbnail:true})
 assert.equal(checked.width,width);assert.equal(checked.height,height)
 assert.equal(checked.children.length,labels.length)
 const results=checked.children.reverse().map((layer,i)=>{
   const id=labels[i],image=read('master/'+id+'.png')
   assert.equal(layer.name,id+'°  ·  '+names[i])
   assert.equal(!!layer.hidden,i!==0)
   assert.deepEqual([layer.left,layer.top,layer.imageData.width,layer.imageData.height],[0,0,width,height])
   assert(image.data.equals(Buffer.from(layer.imageData.data)),layer.name+' pixel mismatch')
   return {id,name:layer.name,hidden:!!layer.hidden,rgba:hash(image)}
 })
 save(out,encoded)
 json('qa/psd.json',{file:out,width,height,bytes:encoded.length,sha256:hash({data:encoded}),ok:true,layers:results})
 console.log('PSD',results.length,'layers verified,',encoded.length,'bytes')
}
function contact(registered){
 // Review source drawings in full, then the registered masters at a shared scale and origin.
 const w=380,h=372,board=createCanvas(w*4,h*4),ctx=board.getContext('2d')
 ctx.fillStyle='#eeedf2';ctx.fillRect(0,0,w*4,h*4)
 for(const [i,id] of labels.entries()){
   const x=w*(i%4),y=h*Math.floor(i/4)
   ctx.fillStyle='#faf9fb';ctx.fillRect(x+1,y+1,w-2,h-2)
   const src=registered?read('master/'+id+'.png'):original(id),tile=createCanvas(src.width,src.height)
   tile.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(src.data),src.width,src.height),0,0)
   const s=Math.min((w-12)/src.width,(h-17)/src.height)
   ctx.imageSmoothingQuality='high'
   if(registered)ctx.drawImage(tile,x-28,y-34,384,416)
   else ctx.drawImage(tile,x+(w-src.width*s)/2,y+(h-src.height*s)/2,src.width*s,src.height*s)
   ctx.fillStyle='#59435e';ctx.font='600 17px sans-serif';ctx.fillText(Number(id)+'°',x+17,y+28)
 }
 save(registered?'preview/16向适配稿.png':'preview/16向全身原画.png',board.toBuffer('image/png'))
}
layers()
contact(false)
contact(true)
