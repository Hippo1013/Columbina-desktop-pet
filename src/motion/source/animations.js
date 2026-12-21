/* 九组动作共用近侧原件，远侧发束单独装配。 */
(function(scope){
'use strict'
const web=typeof window==='object'
const braid=web?scope.FarBraid:require('./braid.js').FarBraid
const defaultEngine=()=>{
  if(web)return [scope.IdleRig,scope.SwayRig,scope.FlightRig]
  return [require('./idle.js').ColumbinaRig,
          require('./sway.js').ColumbinaRig,
          require('./flight.js').FlightRig]
}
function mirror(im) {
 const {width:w,height:h}=im
 const a=new Uint32Array(im.data.buffer,im.data.byteOffset,w*h),out=new Uint32Array(w*h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)out[y*w+x]=a[y*w+w-1-x]
 return {width:w,height:h,data:new Uint8ClampedArray(out.buffer)}
}
function instantiate(model,textures,config,extra=null,engine=defaultEngine()) {
 const [A,B,F]=engine,actors={},states=config.states
 const StageTwo=web?scope.PerformanceRig.StageTwo:require('./perform.js').PerformanceRig.StageTwo
 const second=extra?new StageTwo(extra.book,extra.textures,states):null
 const params=(rig,n)=>Object.fromEntries(rig.controls.map(([k])=>[k,n]))
 const makeBraid=braid.bind(model,textures)
 function layer(id,t,frame) {
   const s=states[id]
   if(s.mirror){
     const p=layer(s.mirror,t,mirror(frame))
     const behind=new Uint8Array(p.behind.length)
     for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++)behind[y*p.width+x]=p.behind[(y+1)*p.width-x-1]
     return {...mirror(p),left:frame.width-p.left-p.width,top:p.top,behind}
   }
   if(s.anchor!==undefined){
     const rig=second.pose(id,t),hide=['core','fanL','highR','lowR','vowel','smile']
     const cover=['running','waving'].includes(id)?second.render(id,t,frame.width,null,{hide}).data:null
     return makeBraid(id,frame,rig,cover)
   }
   if(id==='idle'||id==='waiting'){
     const rig=id==='idle'?A:B
     return makeBraid(id,frame,rig.skeleton(t,params(rig,s.amplitude),model))
   }
   actors.flight??=new F.Flight(model,textures)
   return makeBraid(id,frame,F.skeleton(F.cue(s.keys,t,s.row===4),actors.flight.pivots))
 }
 function base(id,t,width=1344,inspect=null) {
   const s=states[id],opt={width,height:Math.round(width*13/12),inspect}
   if(s.anchor!==undefined){
     const frame=second.render(id,t,width,inspect)
     if(t===s.anchor&&width===1344&&extra?.refs?.[id]){
       const ref=extra.refs[id]
       return {...ref,data:new Uint8ClampedArray(ref.data)}
     }
     return frame
   }
   if(s.mirror) return mirror(base(s.mirror,t,width,inspect))
   if(id==='idle'||id==='waiting'){
     const rig=id==='idle'?A:B
     actors[id]??=new rig.Actor(model,textures)
     return actors[id].render(t,params(rig,s.amplitude),opt)
   }
   actors.flight??=new F.Flight(model,textures)
   return actors.flight.render(s,t,opt)
 }
 function render(id,t,width=1344,inspect=null){
   if(states[id].mirror)return mirror(render(states[id].mirror,t,width,inspect))
   const frame=base(id,t,width,inspect)
   return braid.apply(frame,layer(id,t,frame))
 }
 return {render,base,layer,cell:A.cell,second}
}
scope.StageAnimations={instantiate,mirror}
})(typeof window==='object'?window:module.exports)
