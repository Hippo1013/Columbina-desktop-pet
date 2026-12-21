/* A2.3 悬浮动作骨架。保持原 7:1 单位和相机不变，正角为顺时针。
 * 每个关节在父关节的局部空间旋转。羽尖、发链和布料延迟由 motion.json 的分轨控制。
 */
(function(scope){
'use strict'
const {dims,local,mul,smooth,triangle,cell}=typeof window==='object'?scope.Geometry:require('./geometry.js').Geometry
// 保形三次插值。跳跃从静止蓄力再回静止，播放连续慢放时才使用额外的插值帧。
function cue(keys,t,jump) {
 const pose={}
 for (const [name,v] of Object.entries(keys)) {
    let i=Math.floor(t),f=t-i
    const at=k=>v[(k%v.length+v.length)%v.length]
    const a=at(i-1), b=at(i), c=at(i+1), d=at(i+2)
    const tangent=(x,y)=>x*y<=0?0:2*x*y/(x+y)
    const incoming=jump&&i===v.length-1?0:tangent(b-a,c-b)
    const outgoing=jump&&i===v.length-2?0:tangent(c-b,d-c)
    pose[name]=b+(c-b)*f*f*(3-2*f)+f*(1-f)*((1-f)*incoming-f*outgoing)
 }
 return pose
}
function skeleton(v,p) {
 const bone={root:local(0,0,0,0,-7*v.rise)}
 function bind(id,parent,pivot,angle=0,x=0,y=0){
   bone[id]=mul(bone[parent],local(...pivot,angle,x,y))
 }
 bind('chest','root',[889,932],v.lean,0,v.spine)
 bind('head','chest',[889,656],v.nod,0,v.spine*.2)
 bind('collar','chest',p.collar,-.21*v.lean+.8*v.lock)
 for (const [name,angle] of [
    ['wingLU',18.5*v.wing],['wingLM',11.4*v.fan],['wingLD',-6*v.pinion],
    ['wingRU',-10*v.wing],['wingRM',-13*v.fan]]){
    bind(name,'head',p[name],angle)
 }
 bind('side','head',p.side,-.59*v.lean+1.95*v.lock)
 bind('clasp','side',p.clasp,1.6*v.lock)
 bind('tassel','side',p.tassel,6.3*v.lock)
 bind('fringeL','head',p.fringeL,1.5*v.lock)
 bind('fringeR','head',p.fringeR,.72*v.lock)
 bind('bangs','head',p.bangs,.55*v.lock,0,1.9*v.lock)
 bind('tailR','head',p.tailR,-.74*v.lean+2.4*v.lock)
 // 长发沿三个关节传递扭矩，末端保留原画的卷度。
 bind('hair0','root',[475,590],5.7*v.sweep,28*v.sweep)
 bind('hair1','hair0',[387,814],12.5*v.sweep,21*v.sweep)
 bind('hair2','hair1',[227,958],12.3*v.curl,7*v.curl)
 // 肩袖受气流作用向外舒展。末端只由袖骨接管，手和膝盖固定在一个接触面。
 bind('sleeveL','chest',p.sleeveL,3.7*v.cloth-.82*v.lean)
 bind('sleeveR','chest',p.sleeveR,-4.9*v.cloth-.67*v.lean)
 bind('tuck','root',[890,988],-8.4*v.swing)
 bind('legL','tuck',p.legL,-.5*v.stride,-4*v.stride,-15*v.stride)
 bind('legR','tuck',p.legR,.5*v.stride,4*v.stride,15*v.stride)
 // 裙面和内衬使用同一组连续的下摆骨骼，腰部保留在根节点。
 bind('cloth0','root',[760,948],5.6*v.cloth)
 bind('cloth1','cloth0',[523,1097],7.7*v.drape)
 bind('cloth2','root',[994,962],-8.9*v.drape)
 return bone
}
const bind=(a)=>[[a,1]]
const mix=(a,b,w)=>w<=0?a:w>=1?b:[...a.map(([k,x])=>[k,x*(1-w)]),...b.map(([k,x])=>[k,x*w])]
const blend=(a,b,w)=>mix(bind(a),bind(b),w)
function weight(id,x,y){
 const head=bind('head'),root=bind('root'),neck=blend('head','chest',smooth(650,722,y)),trunk=mix(neck,root,smooth(729,930,y))
 const hairband=smooth(386,574,x)*(1-smooth(665,788,x))*smooth(512,691,y)*(1-smooth(831,994,y))
 const shoulder=smooth(657,771,x)*smooth(637,761,y)
 const locks=blend('side','tassel',smooth(758,853,y))
 const underLocks=base=>mix(mix(base,locks,hairband),trunk,shoulder)
 // 膝盖和踝部保持邻接，裙衬与两腿共用边界处的权重。
 const knees=mix(root,blend('legL','legR',smooth(828,948,x-.32*(y-998))),smooth(975,1098,y))
 const wingLD=blend('head','wingLD',smooth(34,156,466-x))
 switch(id) {
   case 'wingLU':return blend('head',id,smooth(27,206,483+.56*(303-y)-x))
   case 'wingLM':return blend('head',id,smooth(25,154,466-x))
   case 'wingLD':return wingLD
   case 'wingRU':return blend('head',id,smooth(50,128,x-925-1.27*(y-115)))
   case 'wingRM':return blend('head',id,smooth(19,67,x-1102-.441*(y-308)))
   case 'body':case 'jewel':return trunk
   case 'collar':return blend('head','collar',smooth(663,711,y))
   case 'rear':return underLocks(mix(head,trunk,smooth(640,844,y)))
   case 'tail':{
     const lower=mix(blend('hair0','hair1',smooth(665,926,y)),bind('hair2'),1-smooth(109,330,x))
     const chain=mix(wingLD,lower,smooth(643,940,y))
     const union=underLocks(mix(chain,root,smooth(371,660,x)*smooth(765,960,y)))
     const contact=smooth(871,979,y)*smooth(-105,43,(y-895)+.8*(x-670))
     const joint=mix(union,root,contact)
     // 羽毛和发束最细的共边使用同一组顶点变换。发束下沿随裙摆走。
     const base=mix(joint,wingLD,(1-smooth(450,543,x))*(1-smooth(690,808,y)))
     const overlap=smooth(262,465,x)*smooth(816,1018,y)
     return mix(base,weight('skirtL',x,y),overlap)
   }
   case 'tailR':return mix(blend('head','tailR',smooth(530,694,y)),trunk,smooth(656,753,y)*(1-smooth(1033,1138,x)))
   case 'side':return blend('head','side',smooth(401,729,y))
   case 'fringeL':case 'fringeR':return blend('head',id,smooth(429,590,y)*.7)
   case 'bangs':return blend('head','bangs',smooth(287,425,y)*.9)
   case 'clasp':case 'tassel':return bind(id)
   case 'handL':case 'handR':return root
   case 'sleeveL':case 'sleeveR':{
      const t=smooth(78,158,Math.abs(x-889))*(.18+.82*smooth(802,963,y))
      return mix(trunk,bind(id),t)
   }
   case 'legL':case 'legR':return knees
   case 'skirtL':case 'skirtR':case 'underskirt':{
     const left=blend('cloth0','cloth1',1-smooth(378,614,x))
     const side=mix(left,bind('cloth2'),smooth(782,981,x))
     const skirt=mix(root,side,smooth(58,325,Math.abs(x-898))*Math.max(smooth(809,1003,y),1-smooth(359,570,x)))
     const underLegs=knees
     const leg=smooth(679,801,x)*(1-smooth(1017,1125,x))
     return mix(skirt,underLegs,leg)
   }
   default:return head
 }
}
function geometry(info,pixels) {
 const {id,width,height,x,y}=info
 const fixed=['face','veil','smile','eyeL','eyeR','crown','clasp','tassel','handL','handR'].includes(id)
 const sx=fixed?1:Math.ceil(width/11),sy=fixed?1:Math.ceil(height/10)
 const pts=[],tri=[]
 for(let r=0;r<=sy;r++)for(let c=0;c<=sx;c++){
   const u=width*c/sx,v=height*r/sy,k=pts.length
   pts.push({u,v,x:x+u,y:y+v,weights:weight(id,x+u,y+v)})
   if(r&&c){
     // 仅绑定含可见纹理的网格。保留双线性采样的 1 像素邻域。
     const minX=Math.max(0,Math.floor((c-1)*width/sx)-1),minY=Math.max(0,Math.floor((r-1)*height/sy)-1)
     const maxX=Math.min(width,Math.ceil(u)+1),maxY=Math.min(height,Math.ceil(v)+1)
     let active=false
     for(let yy=minY;!active&&yy<maxY;yy++)for(let xx=minX;xx<maxX;xx++){
       if(pixels[4*(yy*width+xx)+3]){ active=true;break }
     }
     if(active)tri.push(k-sx-2,k-sx-1,k,k,k-1,k-sx-2)
   }
 }
 return {pts,tri,vertices:new Float64Array(4*pts.length)}
}
class Flight {
 constructor(model,images) {
   this.pivots=Object.fromEntries(model.layers.map(l=>[l.id,l.pivot]))
   this.parts=model.layers.map((info,i)=>({info,data:images[i],...geometry(info,images[i])}))
 }
 render(state,phase,{width=dims.width,hide=[],solo=null,inspect=null}={}) {
   const pose=cue(state.keys,phase,state.row===4),bones=skeleton(pose,this.pivots)
   const scale=width/dims.width,height=Math.round(dims.height*scale)
   const pixels=new Uint8ClampedArray(width*height*4)
   for(const part of this.parts) {
     const id=part.info.id
     if(solo?solo!==id:hide.includes(id))continue
     const {vertices:out,pts,tri}=part
     for(let i=0;i<pts.length;i++){
       const p=pts[i]; let x=0,y=0
       for(const [name,w] of p.weights){
          const m=bones[name]
          x+=(m[0]*p.x+m[2]*p.y+m[4])*w
          y+=(m[1]*p.x+m[3]*p.y+m[5])*w
       }
       const k=i*4
       out[k]=(x+dims.left)*scale;out[k+1]=(y+dims.top)*scale;out[k+2]=p.u;out[k+3]=p.v
     }
     if(inspect)inspect(part)
     for(let i=0;i<tri.length;i+=3)triangle(out,4*tri[i],4*tri[i+1],4*tri[i+2],part,pixels,width,height)
   }
   return {data:pixels,width,height}
 }
}
scope.FlightRig={Flight,cue,cell,skeleton}
})(typeof window==='object'?window:module.exports)
