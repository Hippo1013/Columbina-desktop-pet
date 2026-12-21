'use strict'
// Small registration offsets measured on each individual drawing. The grid
// stores dx,dy pairs in tenths of one master pixel, never pixels from other views.
const config=require('./body-offsets.json')
const {step,origin,unitsPerPixel,profile,chin,frames}=config
const unit=7 // master pixels per sprite pixel
function ease(t){return t<=0?0:t>=1?1:t*t*(3-2*t)}
function edge(line,x){
 if(x<=line[0][0])return line[0][1]
 for(let n=1;n<line.length;n++){
  const [x1,y1]=line[n]
  if(x<=x1){
   const [x0,y0]=line[n-1]
   return y0+(y1-y0)*(x-x0)/(x1-x0)
  }
 }
 return line[line.length-1][1]
}
// Preserve the complete head, exposed neck, bow and freely moving hair.
// The boundary follows the lower jaw when it overlaps the shoulders.
function boundary(id,u){
 const top=edge(profile,u)
 return chin[id]?Math.max(top,edge(chin[id],u)):top
}
function spline(v,offset){
 const x=(v-offset)/step,k=Math.floor(x),f=x-k
 return {k:k-1,w:[(1-f)**3/6,(4-6*f*f+3*f*f*f)/6,(1+3*f+3*f*f-3*f*f*f)/6,f*f*f/6]}
}
function bodyFit(id,width){
 const grid=frames[id]
 if(!grid)return null
 const columns=Array.from({length:width},(_,x)=>{
   const u=(x+.5)/unit
   return {...spline(x,origin[0]),edge:boundary(id,u),weight:ease((u-43)/5)*ease((191-u)/5)}
 })
 const row=new Float64Array(grid[0].length)
 const dx=new Float64Array(width),dy=new Float64Array(width)
 function scan(y){
   const v=(y+.5)/unit
   if(v<124||v>=199)return false
   const {k,w}=spline(y,origin[1])
   const gain=ease((199-v)/3)/unitsPerPixel
   row.fill(0)
   for(let i=0;i<4;i++){
     const source=grid[k+i]
     for(let j=0;j<row.length;j++)row[j]+=w[i]*source[j]
   }
   for(let x=0;x<width;x++){
    const p=columns[x],z=p.weight*gain*ease((v-p.edge)/5)
    if(!z||v-p.edge<1e-10){dx[x]=dy[x]=0;continue}
    let a=0,b=0
    for(let i=0;i<4;i++){
     const j=2*(p.k+i)
     a+=p.w[i]*row[j];b+=p.w[i]*row[j+1]
    }
    dx[x]=a*z;dy[x]=b*z
   }
   return true
 }
 return {scan,dx,dy}
}
module.exports={bodyFit,boundary}
