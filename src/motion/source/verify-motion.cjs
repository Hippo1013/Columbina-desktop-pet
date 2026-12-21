'use strict'
const {readScene,conf,validateMesh}=require('./build.cjs')
const {StageTwo}=require('./perform.js').PerformanceRig
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {extra}=readScene(),actor=new StageTwo(extra.book,extra.textures,conf.states)
const results={},parts=16
for(let [id,rig] of Object.entries(actor.actors)){
 const n=conf.states[id].ms.length
 const info={subdivisions:parts,samples:n*parts,min:Infinity,max:0,inspectedTriangles:0}
 for(let i=0;i<parts*n;i++){
  const t=i/parts,ctx=actor.pose(id,t)
  for(const piece of rig){
   const {info:l,pts,tri,vertices:g}=piece,c=ctx.controls[l.id]
   if(c.opacity<.001)continue
   let j=c.build?c.build(l):c.map
   for(let k=0;k<pts.length;k++){
     let [x,y]=j(...pts[k])
     g[4*k]=x;g[4*k+1]=y
   }
   validateMesh(piece,info);info.inspectedTriangles+=tri.length/3
  }
 }
 if(id==='running'){
  info.tipToCornerPx=Array.from({length:n},(_,i)=>{
   let {tip,edge}=actor.pose(id,i).hit
   return +(Math.hypot(tip[0]-edge[0],tip[1]-edge[1])/7).toFixed(3)
  })
  assert.deepEqual(info.tipToCornerPx.map((v,i)=>v<2.5?i:null).filter(i=>i!=null),[conf.states[id].anchor])
 }
 if(id==='review'){
    info.gripErrorPx=0
    const gaze=conf.states.review.keys.glance[4]
    assert.equal(gaze,-1,'第 5 帧应保留选定的视线')
    info.fifthFrameGlance=gaze
    info.maxGlanceDelta=0
    for(let i=0;i<parts*n;i++){
     let ctx=actor.pose(id,i/parts),p=ctx.controls.pinch.map(833,817)
     // 同时覆盖睁眼、闭眼和循环交界处的慢放插值。
     info.maxGlanceDelta=Math.max(info.maxGlanceDelta,Math.abs(ctx.v.glance-gaze))
     for(let q of [ctx.controls.lace.map(833,817),ctx.controls.mask.map(789,684)]){
       if(q===undefined)continue
       info.gripErrorPx=Math.max(info.gripErrorPx,Math.hypot(q[0]-p[0],q[1]-p[1])/7)
     }
    }
    info.gripErrorPx=+info.gripErrorPx.toFixed(3)
    assert(info.gripErrorPx<.001)
    assert.equal(info.maxGlanceDelta,0,'摘眼罩时应保持第 5 帧的视线')
 }
 results[id]=info;console.log(id,info)
}
fs.writeFileSync(path.join(__dirname,'../qa/interpolation.json'),JSON.stringify(results,null,2)+'\n')
