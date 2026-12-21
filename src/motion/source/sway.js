/* 哥伦比娅 A2.3 · 左右轻摇。所有坐标均为原画像素，正角度为顺时针。
 * 头部在眼罩中心的高度保持水平。肩、手、裙摆与拖地发梢各自固定。
 * 插值用六格循环相位，整相位与实际桌宠帧一一对应。
 */
(function(scope){
'use strict'
const duration=[280,110,110,140,140,320]
const smoothDuration=Array.from({length:90},(_,i)=>Math.round((i+1)*1000/30)-Math.round(i*1000/30))
const rest=()=>Object.fromEntries(controls.map(([k])=>[k,0]))
const dims={width:1344,height:1456,left:35,top:161,cellWidth:192,cellHeight:208}
const controls=[
 ['tilt','歪头角度',1],['drift','左右侧移',1],
 ['wingLU','左翼上翎',1],['wingLM','左翼中翎',1],['wingLD','左翼垂羽',1],
 ['wingRU','右翼上翎',1],['wingRM','右翼侧羽',1],
 ['hair','曳地长发',1],['side','两侧发束',1],['tip','发穗与菱扣',1],['bangs','刘海鬓发',1]]
const defaults=()=>Object.fromEntries(controls.map(([k,_,v])=>[k,v]))
// 六格分别对应偏右近中位、向左、左侧停顿、回正途中、向右、右侧停顿。
// 把角度变化分散到六步，避免低帧率下只剩左、中、右三种姿势。
// 保留首尾速度连续，第二次歪头稍深、停留稍久。
const curves={head:[.184,-.512,-.915,-.255,.461,.997]}
function wave(pose){return curve(curves.head,pose)}
// 非线性插值经过每个原始关键姿态，首尾统一相位；相邻斜率反号处置零。
function curve(points,pose){
 let k=Math.floor(pose),t=pose-k
 const at=i=>points[(i%6+6)%6]
 const a=at(k-1),b=at(k),c=at(k+1),d=at(k+2)
 if(!t)return b
 const slope=(a,b)=>a*b<=0?0:2*a*b/(a+b)
 return b+(c-b)*(3-2*t)*t*t+t*(1-t)*((1-t)*slope(b-a,c-b)-t*slope(c-b,d-c))
}
function local(x,y,a=0,dx=0,dy=0){
 const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180)
 return [c,s,-s,c,x-c*x+s*y+dx,y-s*x-c*y+dy]
}
function mul(a,b){
 return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]]
}
function skeleton(pose,s,model){
 const pivot=Object.fromEntries(model.layers.map(l=>[l.id,l.pivot]))
 const B={root:local(0,0)}
 function attach(id,parent,xy,angle,x=0,y=0){B[id]=mul(B[parent],local(...xy,angle,x,y))}
 const q=wave(pose),angle=3.65*s.tilt*q
 const dx=138*Math.sin(angle*Math.PI/180)+2.35*s.drift*q
 // 眼罩中央是水平基准。下颌基本绕颈部转，肩线保持不动。
 B.head=local(891,518,angle,dx,0)
 // 各部件按不同的延迟相位追赶头部。根部共用头部变换，末梢可单独调节。
 const lag=d=>wave(pose-d)-q
 for(const [id,gain,delay] of [
   ['wingLU',2.05,.32],['wingLM',2.24,.41],['wingLD',2.08,.48],
   ['wingRU',2.35,.37],['wingRM',2.20,.45]]){
    attach(id,'head',pivot[id],s[id]*gain*lag(delay))
 }
 const fall=lag(.44),late=lag(.75)
 attach('tail0','head',pivot.tail,(-.56*angle-.81*fall)*s.hair)
 attach('tail1','tail0',[445,697],(-.38*angle-.54*late)*s.hair)
 attach('tail2','tail1',[332,895],-.47*late*s.hair)
 attach('tailR','head',pivot.tailR,-.66*angle-1.95*lag(.52)*s.side)
 // 重力使发束保持下垂，滑杆只改变相对摆动。
 attach('side','head',pivot.side,-.72*angle-1.65*lag(.43)*s.side)
 attach('tassel','side',pivot.tassel,(-3.25*lag(.74)-.18*angle)*s.tip)
 attach('clasp','side',pivot.clasp,(-.46*lag(.54)-.04*angle)*s.tip)
 attach('fringeL','head',pivot.fringeL,(-.09*angle-1.37*lag(.29))*s.bangs)
 attach('fringeR','head',pivot.fringeR,(-.12*angle-1.40*lag(.33))*s.bangs)
 attach('bangs','head',pivot.bangs,-.62*lag(.22)*s.bangs,1.45*lag(.27)*s.bangs)
 return B
}
function smooth(lo,hi,value){let t=Math.max(0,Math.min(1,(value-lo)/(hi-lo)));return t*t*(3-2*t)}
function weights(id,x,y){
 const mix=(a,b,t)=>t<=0?a:t>=1?b:a.map(([name,u])=>[name,u*(1-t)]).concat(b.map(([name,u])=>[name,u*t]))
 const blend=(a,b,t)=>t<=0?[[a,1]]:t>=1?[[b,1]]:[[a,1-t],[b,t]]
 // 发绳下方的遮挡余量和垂穗共用一段变换，发根、接地处平滑过渡。
 function behindLock(base){
   const broad=smooth(458,546,x)*(1-smooth(695,758,x))
   const amount=broad*smooth(545,704,y)*(1-smooth(907,991,y))
   const tassel=blend('side','tassel',smooth(765,817,y))
   const moving=mix(base,tassel,amount)
   // 发尾掠过固定的袖口，沿着白色袖缘逐渐取消位移。
   const seam=(y-901)+.79*(x-670)
   const foot=smooth(853,913,y)*smooth(-45,-3,seam)
   const shoulder=smooth(680,728,x)*smooth(647,715,y)
   return mix(moving,[['root',1]],Math.max(foot,shoulder))
 }
 switch(id){
  case 'wingLU':return blend('head',id,smooth(28,159,466+.00196*(455-y)**2-x))
  case 'wingLM':return blend('head',id,smooth(33,156,466-x))
  case 'wingLD':return blend('head',id,smooth(34,156,466-x))
  case 'wingRU':return blend('head',id,smooth(54,132,x-925-1.27*(y-115)))
  case 'wingRM':return blend('head',id,smooth(19,67,x-1102-.441*(y-308)))
  case 'legL':case 'legR':case 'underskirt':case 'handL':case 'handR':
  case 'skirtL':case 'skirtR':case 'sleeveL':case 'sleeveR':case 'jewel':return [['root',1]]
  case 'rear':return behindLock(blend('head','root',smooth(648,770,y)))
  case 'tail':{
    const t=smooth(693,820,y),m=smooth(749,909,y),e=smooth(340,72,x)
    const fixed=smooth(709,938,y)
    const chain=[['head',(1-t)*(1-fixed)],['tail0',t*(1-m)*(1-fixed)],['tail1',t*m*(1-e)*(1-fixed)],['tail2',t*m*e*(1-fixed)],['root',fixed]]
    const w=1-smooth(671,740,y)
    return behindLock(mix(chain,blend('head','wingLD',smooth(34,156,466-x)),w))
  }
  case 'tailR':{
    const t=smooth(535,705,y),pin=smooth(633,735,y)*(1-smooth(1024,1115,x))
    return [['head',(1-t)*(1-pin)],['tailR',t*(1-pin)],['root',pin]]
  }
  case 'body':return blend('head','root',smooth(656,728,y))
  case 'collar':return blend('head','root',smooth(661,723,y))
  case 'side':return blend('head','side',smooth(432,718,y))
  case 'fringeL':case 'fringeR':return blend('head',id,id==='fringeR'?smooth(519,587,y)*.8:smooth(438,597,y)*.47)
  case 'bangs':return blend('head','bangs',smooth(286,425,y)*.8)
  case 'clasp':case 'tassel':return [[id,1]]
  default:return [['head',1]]
 }
}
function mesh(layer){
 const {id,width,height,x,y}=layer
 const flex=id.startsWith('wing')||['collar','skirtL','skirtR','rear','tail','tailR','body','jewel','sleeveL','sleeveR','side','fringeL','fringeR','bangs'].includes(id)
 const fine=['rear','tail','collar','side','tailR','body'].includes(id),cols=flex?Math.ceil(width/(fine?10:23)):1,rows=flex?Math.ceil(height/(fine?9:20)):1
 let points=[],tri=[]
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    let u=i*width/cols,v=j*height/rows
    points.push({u,v,x:x+u,y:y+v,weights:weights(id,x+u,y+v)})
    if(i&&j){let k=points.length-1;tri.push(k-cols-2,k-cols-1,k,k,k-1,k-cols-2)}
 }
 return {points,tri}
}
function vertices(part,bones,scale,tx,ty,adjust){
 let v=part.vertices
 let px=0,py=0,ca=1,sa=0
 if(adjust){
   const [x,y]=part.info.pivot
   for(let [k,a] of weights(part.info.id,x,y)){
     const m=bones[k];px+=(m[0]*x+m[2]*y+m[4])*a;py+=(m[1]*x+m[3]*y+m[5])*a
   }
   ca=Math.cos(adjust[2]*Math.PI/180);sa=Math.sin(adjust[2]*Math.PI/180)
 }
 for(let i=0;i<part.mesh.points.length;i++){
   const p=part.mesh.points[i];let x=0,y=0
   for(let [bone,weight] of p.weights){
     let m=bones[bone]
     x+=(m[0]*p.x+m[2]*p.y+m[4])*weight
     y+=(m[1]*p.x+m[3]*p.y+m[5])*weight
   }
   if(adjust){
     const dx=x-px,dy=y-py
     x=px+dx*ca-dy*sa+adjust[0]
     y=py+dx*sa+dy*ca+adjust[1]
   }
   v[i*4]=(x+tx)*scale;v[i*4+1]=(y+ty)*scale;v[i*4+2]=p.u;v[i*4+3]=p.v
 }
 return v
}
function fragment(pixels,width,height,offset,dx,dy,m,n,dest,first,last){
 for(let x=first;x<last;x++,offset+=4,dx+=m,dy+=n){
   let i=dx|0,j=dy|0
   if(i<0||i>=width-1||j<0||j>=height-1)continue
   const a=dx-i,b=dy-j,z=(i+j*width)*4,q=z+width*4
   let A=pixels[z+3],B=pixels[z+7],C=pixels[q+3],D=pixels[q+7]
   if(!(A|B|C|D))continue
   let fa=(1-a)*(1-b)*A,fb=a*(1-b)*B,fc=(1-a)*b*C,fd=a*b*D
   let sa=fa+fb+fc+fd
   if(sa<.49)continue
   let old=(1-sa/255)*dest[offset+3],alpha=sa+old
   for(let c=0;c<3;c++)dest[offset+c]=(pixels[z+c]*fa+pixels[z+4+c]*fb+pixels[q+c]*fc+pixels[q+4+c]*fd+dest[offset+c]*old)/alpha
   dest[offset+3]=alpha
 }
}
// 使用像素中心采样的三角形扫描线渲染。相邻三角形共享边，避免拼缝与半透明边叠色。
function triangle(verts,a,b,c,layer,dest,w,h){
 if(verts[a+1]>verts[b+1]){let k=a;a=b;b=k}
 if(verts[b+1]>verts[c+1]){let k=c;c=b;b=k}
 if(verts[a+1]>verts[b+1]){let k=a;a=b;b=k}
 const x0=verts[a],y0=verts[a+1],u=verts[a+2],v=verts[a+3]
 const x1=verts[b],y1=verts[b+1],x2=verts[c],y2=verts[c+1]
 const dx=x1-x0,dy=y1-y0,ex=x2-x0,ey=y2-y0
 let det=dx*ey-dy*ex
 if(Math.abs(det)<1e-7)return
 const du=verts[b+2]-u,dv=verts[b+3]-v,eu=verts[c+2]-u,ev=verts[c+3]-v
 const ux=(du*ey-eu*dy)/det,uy=(eu*dx-du*ex)/det
 const vx=(dv*ey-ev*dy)/det,vy=(ev*dx-dv*ex)/det
 const first=Math.max(0,Math.ceil(y0-.5)),last=Math.min(h,Math.ceil(y2-.5))
 for(let i=first;i<last;i++){
    let Y=i+.5
    let s=x0+(Y-y0)*ex/ey
    let t=Y<y1?x0+(Y-y0)*dx/dy:x1+(Y-y1)*(x2-x1)/(y2-y1)
    let l=Math.max(0,Math.ceil(Math.min(s,t)-.500000001)),r=Math.min(w,Math.ceil(Math.max(s,t)-.500000001))
    if(r<=l)continue
    let pu=u+(l+.5-x0)*ux+(Y-y0)*uy-.5,pv=v+(l+.5-x0)*vx+(Y-y0)*vy-.5
    fragment(layer.data,layer.info.width,layer.info.height,(i*w+l)*4,pu,pv,ux,vx,dest,l,r)
 }
}
class Actor {
 constructor(model,images){
  this.model=model;this.parts=model.layers.map((info,i)=>{
   const m=mesh(info)
   return {info,data:images[i],mesh:m,vertices:new Float64Array(m.points.length*4)}
  })
 }
 render(pose,params=defaults(),{width=dims.width,height=dims.height,hide=[],adjust={},solo=null}={}){
   const bones=skeleton(pose,params,this.model),pixels=new Uint8ClampedArray(width*height*4)
   for(let part of this.parts){
    let id=part.info.id;if(solo?solo!==id:hide.includes(id))continue
    let verts=vertices(part,bones,width/dims.width,dims.left,dims.top,adjust[id]),tri=part.mesh.tri
    for(let i=0;i<tri.length;i+=3)triangle(verts,4*tri[i],4*tri[i+1],4*tri[i+2],part,pixels,width,height)
   }
   return {data:pixels,width,height}
 }
}
function cell(frame){
 let {width,height,data}=frame
 if(width!==1344||height!==1456)throw Error('Expected 7x frame')
 let dst=new Uint8ClampedArray(192*208*4)
 for(let y=0;y<208;y++)for(let x=0;x<192;x++){
  let A=0,R=0,G=0,B=0
  for(let j=0;j<7;j++)for(let i=0;i<7;i++){
    const k=((7*y+j)*width+(7*x+i))*4,a=data[k+3]
    R+=data[k]*a;G+=data[k+1]*a;B+=data[k+2]*a;A+=a
  }
  let z=(192*y+x)*4
  if(A>24){dst[z]=R/A;dst[z+1]=G/A;dst[z+2]=B/A;dst[z+3]=A/49}
 }
 return {data:dst,width:192,height:208}
}
function offsetAt(pose,keys={}){
 const a={};for(let [id,points] of Object.entries(keys)){
  a[id]=[0,1,2].map(k=>curve(points.map(p=>p[k]),pose))
 }
 return a
}
scope.ColumbinaRig={smoothDuration,rest,wave,offsetAt,Actor,cell,duration,dims,defaults,controls,curves,skeleton,weights}
})(typeof window==='object'?window:module.exports)
