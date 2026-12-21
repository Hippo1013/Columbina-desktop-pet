/* A2.3 待机姿态 / 肩颈骨、发链、羽翼和衣摆。
 * 位置是原画中未变换的像素坐标。局部旋转为顺时针角度，父骨在局部旋转之后作用。
 * 节点 order 只决定前后关系。每个 layer 对应 PSD 中的一个独立部件。
 */
(function(scope){
'use strict';
const duration=[280,110,110,140,140,320]
const dims={width:1344,height:1456,left:35,top:161,cellWidth:192,cellHeight:208}
const controls=[
 ['breath','肩颈呼吸',1],['tilt','头部微倾',1],['wingLU','左翼上翎',1],['wingLM','左翼中翎',1],
 ['wingLD','左翼垂羽',1],['wingRU','右翼上翎',1],['wingRM','右翼侧羽',1],
 ['hair','曳地长发',1],['side','两侧发束',1],['tip','发穗垂饰',1],['bangs','刘海鬓发',1],['cloth','肩袖裙纱',1]
]
const defaults=()=>Object.fromEntries(controls.map(([k,_,v])=>[k,v]))
const curves={
  ribs:[0,.40,.88,1,.57,.095], head:[0,.26,.76,1,.67,.135],
  lift:[0,.32,.78,1,.63,.15], fan:[0,.22,.62,1,.84,.24], lower:[0,.08,.31,.8,1,.36],
  locks:[0,-.17,.09,.74,1,.34],tip:[0,-.18,-.19,.43,1,.53], fringes:[0,-.24,-.1,.5,.89,.22],
  sleeves:[0,.12,.57,.93,.79,.25]
}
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
 const v={};for(let k in curves)v[k]=curve(curves[k],pose)
 const up=v.ribs*s.breath,headRise=v.head*s.breath,incline=v.head*s.tilt
 const lock=v.locks*s.side,tip=v.tip*s.tip,f=v.fringes*s.bangs,cloth=v.sleeves*s.cloth
 const B={root:local(0,0)}
 function attach(id,parent,xy,angle,x=0,y=0){ B[id]=mul(B[parent],local(...xy,angle,x,y)) }
 const pivot=Object.fromEntries(model.layers.map(m=>[m.id,m.pivot]))
 attach('spine','root',[889,929],-.36*up,0,-10*up)
 attach('head','spine',[889,656],1.13*incline,-1*incline,-5*headRise)
 attach('collar','spine',pivot.collar,.62*cloth,0,-1.4*up)
 attach('chest','root',[889,900],-.15*up,-.5*up,-4.9*up)
 attach('ls','spine',pivot.sleeveL,1.6*cloth,-2*cloth,1.2*cloth)
 attach('rs','spine',pivot.sleeveR,-1.9*cloth,2*cloth,1.2*cloth)
 attach('sleeveL','ls',[749,852],.75*cloth)
 attach('sleeveR','rs',[997,851],-.92*cloth)
 // 根部转过不同的角度。上翎先抬，垂羽稍晚舒展。
 for(const [id,amplitude,phase] of [
    ['wingLU',6.35,'lift'],['wingLM',2.85,'fan'],['wingLD',-2.8,'lower'],
    ['wingRU',-5.1,'lift'],['wingRM',-6.8,'fan']]){
   attach(id,'head',pivot[id],amplitude*s[id]*v[phase])
 }
 attach('tail0','head',pivot.tail,1.35*v.fan*s.hair)
 attach('tail1','tail0',[445,697],1.04*v.locks*s.hair)
 attach('tail2','tail1',[332,895],1.62*v.tip*s.hair)
 attach('tailR','head',pivot.tailR,-2.35*lock,1.8*lock,0)
 attach('side','head',pivot.side,1.05*lock,-.65*lock,1.4*lock)
 attach('tassel','side',pivot.tassel,4.5*tip)
 attach('clasp','side',pivot.clasp,1.25*tip)
 attach('fringeL','head',pivot.fringeL,.9*f,0,1.25*f)
 attach('fringeR','head',pivot.fringeR,-.62*f,0,.97*f)
 attach('bangs','head',pivot.bangs,.31*f,-1.5*f,2.25*f)
 return B
}
function smooth(lo,hi,value){let t=Math.max(0,Math.min(1,(value-lo)/(hi-lo)));return t*t*(3-2*t)}
function weights(id,x,y){
 const blend=(a,b,t)=>t<=0?[[a,1]]:t>=1?[[b,1]]:[[a,1-t],[b,t]]
 switch(id){
  case 'wingLU':return blend('head',id,smooth(28,159,466+.00196*(455-y)**2-x))
  case 'wingLM':return blend('head',id,smooth(33,156,466-x))
  case 'wingLD':return blend('head',id,smooth(34,156,466-x))
  case 'wingRU':return blend('head',id,smooth(54,132,x-925-1.27*(y-115)))
  case 'wingRM':return blend('head',id,smooth(19,67,x-1102-.441*(y-308)))
  case 'legL':case 'legR':case 'underskirt':case 'handL':case 'handR':return [['root',1]]
  case 'skirtL':case 'skirtR':return blend('root','chest',smooth(685,825,890-Math.abs(x-890))*(1-smooth(865,1015,y))*.54)
  case 'rear':return blend('head','chest',smooth(670,905,y))
  case 'tail':{
    const t=smooth(640,813,y),m=smooth(715,941,y),e=smooth(340,72,x)
    const fixed=smooth(815,978,y)*(.26+.74*smooth(41,375,x))
    return [['head',(1-t)*(1-fixed)],['tail0',t*(1-m)*(1-fixed)],['tail1',t*m*(1-e)*(1-fixed)],['tail2',t*m*e*(1-fixed)],['root',fixed]]
  }
  case 'tailR':{
    const t=smooth(541,721,y),pin=smooth(655,774,y)*(1-smooth(1024,1115,x))
    return [['head',(1-t)*(1-pin)],['tailR',t*(1-pin)],...weights('sleeveR',x,y).map(([k,w])=>[k,w*pin])]
  }
  case 'body':return y<=722?blend('head','spine',smooth(659,718,y)):blend('spine','root',smooth(722,931,y))
  case 'collar':return blend('head','collar',smooth(663,713,y))
  case 'jewel':return blend('spine','root',smooth(722,931,y))
  case 'sleeveL':case 'sleeveR':{
    const arm=smooth(774,929,y), shoulder=id==='sleeveL'?'ls':'rs'
    const body=smooth(722,931,y)
    const free=smooth(79,174,Math.abs(x-889))*(.25+.75*smooth(818,936,y))*(1-.7*smooth(855,1023,y))
    return [['spine',(1-body)*(1-free)],['root',body*(1-free)],[shoulder,(1-arm)*free],[id,arm*free]]
  }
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
 const cols=flex?Math.ceil(width/23):1,rows=flex?Math.ceil(height/20):1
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
scope.ColumbinaRig={offsetAt,Actor,cell,duration,dims,defaults,controls,curves,skeleton,weights}
})(typeof window==='object'?window:module.exports)
