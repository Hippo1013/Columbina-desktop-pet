/* 每张验收图的原始坐标为 1344 × 1456。选区只用作取样蒙版。
 * 外部沿用原生透明度。被前景遮住的部位用下层原画或周围同一材质延展。 */
'use strict'
const fs=require('node:fs'),path=require('node:path'),{PNG}=require('pngjs')
const {createCanvas,Path2D}=require('@napi-rs/canvas')
const root=path.dirname(__dirname),W=1344,H=1456,N=W*H
const get=f=>PNG.sync.read(fs.readFileSync(f)), png=(p,im)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,PNG.sync.write({...im,data:Buffer.from(im.data),deflateLevel:7}))}
const at=(x,y)=>y*W+x,blank=()=>({width:W,height:H,data:Buffer.alloc(4*N)}),copy=a=>({...a,data:Buffer.from(a.data)})
const sat=x=>Math.max(0,Math.min(1,x)),limit=(x,a,b)=>Math.min(b,Math.max(x,a))
function pathMask(d,soft=0){
 const c=createCanvas(W,H),g=c.getContext('2d')
 g.fillStyle='white';g.fill(new Path2D(d),'nonzero')
 const pix=g.getImageData(0,0,W,H).data,out=new Float32Array(N)
 for(let n=0;n<N;n++)out[n]=pix[4*n+3]/255
 return soft>0?blur(out,soft):out
}
function blur(out,r){
 const t=new Float32Array(N)
 for(let k=0;k<2;k++){
 for(let y=0;y<H;y++){
  let sum=0;const s=y*W
  for(let x=-r;x<W;x++){
    if(x+r<W)sum+=out[s+x+r]
    if(x>r)sum-=out[s+x-r-1]
    if(x>=0)t[s+x]=sat(sum/(2*r+1))
  }
 }
 for(let x=0;x<W;x++){
  let sum=0
  for(let y=-r;y<H;y++){
   if(y+r<H)sum+=t[at(x,y+r)]
   if(y>r)sum-=t[at(x,y-r-1)]
   if(y>=0)out[at(x,y)]=sat(sum/(2*r+1))
  }
 }
 }
 return out
}
function shape([x0,y0,x1,y1],test){
 const m=new Float32Array(N)
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)m[at(x,y)]=sat(test(x,y,at(x,y)))
 return m
}
const mask=v=>typeof v==='string'?pathMask(v):v
function grow(input,r=1,fall=1){
 let m=mask(input),out=new Float32Array(m)
 const a=Math.ceil(r+fall)
 for(let n=0;n<N;n++){
  if(m[n]<.45||m[n-1]>=.45&&m[n+1]>=.45&&m[n-W]>=.45&&m[n+W]>=.45)continue
  for(let j=-a;j<=a;j++)for(let i=-a;i<=a;i++){
   let q=n+j*W+i
   out[q]=Math.max(out[q],sat(1-(Math.sqrt(i*i+j*j)-r)/fall))
  }
 }
 return out
}
function extract(src,m){
 m=mask(m)
 let im=blank(),a=src.data,b=im.data
 for(let n=0;n<N;n++)if(m[n]>0&&a[4*n+3]){
  const j=n*4;b[j]=a[j];b[j+1]=a[j+1];b[j+2]=a[j+2];b[j+3]=Math.round(m[n]*a[j+3])
 }
 return im
}
function blend(dst,src,m){
 let a=dst.data,b=src.data;m=mask(m)
 for(let n=0;n<N;n++)if(m[n]>0){
  const j=n*4,w=m[n],ca=(1-w)*a[j+3],cb=w*b[j+3],sum=ca+cb
  if(sum>0){for(let c=0;c<3;c++)a[j+c]=Math.round((a[j+c]*ca+b[j+c]*cb)/sum)}
  else a.fill(0,j,j+3)
  a[j+3]=Math.round(sum)
 }
 return dst
}
function knockout(dst,m){m=mask(m);let a=dst.data
 for(let n=0;n<N;n++)if(m[n]>0){a[4*n+3]=Math.round(a[4*n+3]*(1-m[n]));if(!a[4*n+3])a.fill(0,4*n,4*n+3)}
}
// 缓和开口边缘的小范围遮挡，迭代中不跨越给定的边界。
function fill(dst,m,{rounds=90,alpha=false}={}){
 m=mask(m)
 const a=dst.data,inds=[],map=new Int32Array(N)
 for(let n=0;n<N;n++)if(m[n]>1e-4){map[n]=inds.length+1;inds.push(n)}
 const count=inds.length,nb=new Int32Array(count*4)
 for(let i=0;i<count;i++){
  const n=inds[i];let k=4*i
  for(let u of [n-1,n+1,n-W,n+W]){nb[k++]=map[u]||-u}
 }
 let f=new Float32Array(count+1)
 for(let c=0;c<(alpha?4:3);c++){
  let total=0,L=0
  for(let j of nb)if(j<=0){total+=a[-j*4+c];L++}
  f.fill(total/Math.max(1,L))
  for(let r=0;r<rounds;r++){
   let err=0
   for(let i=1,k=0;i<=count;i++){
    let sum=0
    for(let q=0;q<4;q++){let j=nb[k++];sum+=j>0?f[j]:a[-j*4+c]}
    let d=sum*.25-f[i];f[i]+=1.77*d;err=Math.max(err,Math.abs(d))
   }
   if(err<.008)break
  }
  for(let i=0;i<count;i++){const n=inds[i],j=4*n+c;a[j]=Math.round(limit(a[j]*(1-m[n])+m[n]*f[i+1],0,255))}
 }
 return dst
}
function bounds(im,th=0){
 let l=W,t=H,r=0,b=0,w=im.width,h=im.height
 for(let k=3;k<im.data.length;k+=4)if(im.data[k]>th){
 const n=k>>>2,x=n%w,y=n/w|0;l=Math.min(x,l);r=Math.max(x+1,r);t=Math.min(y,t);b=Math.max(b,y+1)
 }
 if(r<=l||b<=t)throw Error('empty layer')
 return [l,t,r,b]
}
function crop(im,l,t,w,h){
 let out=new PNG({width:w,height:h})
 PNG.bitblt(Buffer.isBuffer(im.data)?im:copy(im),out,l,t,w,h,0,0);return out
}
class Art {
 constructor(key){
  this.key=key;this.dir=path.join(root,'layers',key)
  this.source=get(path.join(root,'refs',key+'.png'))
  this.base=copy(this.source)
  this.parts=[]
 }
 add(id,label,z,im,pivot,opts={}){
  let [l,t,r,b]=opts.extent??bounds(im);l=Math.max(0,l-4);t=Math.max(0,t-4)
  let w=Math.min(r+4,W)-l,h=Math.min(b+4,H)-t
  png(path.join(this.dir,id+'.png'),crop(im,l,t,w,h))
  this.parts.push({id,label,z,pivot,x:l,y:t,width:w,height:h,...opts})
  return im
 }
 finish(){
  this.parts.sort((a,b)=>a.z-b.z)
  return {key:this.key,width:W,height:H,parts:this.parts}
 }
}
module.exports={fs,path,root,W,H,N,at,sat,limit,blank,copy,get,png,mask,shape,grow,pathMask,blur,extract,blend,knockout,fill,bounds,crop,Art}
