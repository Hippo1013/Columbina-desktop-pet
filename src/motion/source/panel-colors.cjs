/* gifenc 对每个 RGB565 色组缓存先遇到的代表色。先渲染无远侧发束的底稿，
 * 未变位置沿用底稿的索引，防止发绳改变同色的眼罩、皮肤或背景。 */
'use strict'
const {applyPalette}=require('gifenc')
const {loadImage}=require('@napi-rs/canvas')
function stableColors(base,current,palette){
 const prev=applyPalette(base,palette,'rgb565')
 const next=applyPalette(current,palette,'rgb565')
 const a=new Uint32Array(base.buffer,base.byteOffset,base.byteLength/4)
 const b=new Uint32Array(current.buffer,current.byteOffset,current.byteLength/4)
 for(let i=0;i<a.length;i++)if(a[i]===b[i])next[i]=prev[i]
 return next
}
async function baseImages(){
 const {readScene,png,conf}=require('./build.cjs')
 const {StageAnimations}=require('./animations.js')
 const {model,images,extra}=readScene()
 const api=StageAnimations.instantiate(model,images,conf,extra)
 const result={}
 for(const [id,state] of Object.entries(conf.states)){
   result[id]=[]
   for(let i=0;i<state.ms.length;i++){
     result[id].push(await loadImage(png(api.cell(api.base(id,i)))))
   }
 }
 result.A=result.idle[0]
 return result
}
module.exports={baseImages,stableColors}
