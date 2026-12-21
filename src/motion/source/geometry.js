/* 沿用 A2.3-Idle 的骨骼坐标、三角网格渲染与 7 倍采样，供新动作和播放器共用。 */
(function (scope) {
'use strict'
const dims={width:1344,height:1456,left:35,top:161,cellWidth:192,cellHeight:208}
function local(x,y,a=0,dx=0,dy=0){
 const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180)
 return [c,s,-s,c,x-c*x+s*y+dx,y-s*x-c*y+dy]
}
function mul(a,b){
 return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]]
}
function smooth(lo,hi,value){let t=Math.max(0,Math.min(1,(value-lo)/(hi-lo)));return t*t*(3-2*t)}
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
scope.Geometry={dims,local,mul,smooth,triangle,cell}
})(typeof window==='object'?window:module.exports)
