/* 同一个发束在手臂和衣袖前后分层，保留 PSD 的所有原始图层和局部坐标。 */
'use strict'
const {StageAnimations}=require('./animations.js')
const {FarBraid}=require('./braid.js')
const {readScene,conf}=require('./build.cjs')
const {model,images,extra}=readScene()
const api=StageAnimations.instantiate(model,images,conf,extra)
function compose(id,origin,x=0,y=0){
 const {width,height,data}=origin
 const full={width:1344,height:1456,data:new Uint8ClampedArray(1344*1456*4)}
 for(let j=0;j<height;j++)full.data.set(data.subarray(j*width*4,(j+1)*width*4),4*((y+j)*1344+x))
 const patch=api.layer(id,conf.states[id].anchor??0,full)
 patch.left-=x;patch.top-=y
 const composite={width,height,data:new Uint8ClampedArray(data)}
 FarBraid.apply(composite,patch)
 const make=(back,name)=>{
   const {width,height,left,top,behind}=patch
   const data=new Uint8ClampedArray(patch.data)
   let visible=false
   for(let i=0;i<behind.length;i++){
     if(behind[i]!==back||!data[4*i+3])data.fill(0,4*i,4*i+4)
     else visible=true
   }
   return visible?[{name,left,top,imageData:{width,height,data}}]:[]
 }
 return {front:make(0,'远侧发束 · 交叉缎带、菱扣与发穗'),back:make(1,'远侧发束 · 袖后与透明边缘'),composite}
}
module.exports={compose}
// ag-psd 用 8 位白底预乘值存储合成预览，图层本身仍以原始 RGBA 验证。
module.exports.checkComposite=function(decoded,input){
 const expected=new Uint8ClampedArray(input.data)
 for(let i=0;i<expected.length;i+=4){
   const a=expected[i+3]/255
   if(a===0||a===1)continue
   for(let j=i;j<i+3;j++){
     const m=Math.floor(expected[j]*a+255*(1-a))
     expected[j]=m*(1/a)+255*(1-1/a)
   }
 }
 require('node:assert/strict').ok(Buffer.from(expected).equals(Buffer.from(decoded.data)),'PSD 合成图编码不符')
}
