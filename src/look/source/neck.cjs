'use strict'
// A local, row-wise correction to the two short contours between the chin and the collar.
// Read only the original frame. Preserve the thin outline, surrounding hair, fabric and all alpha.
const assert=require('node:assert/strict')
const clamp=t=>Math.min(1,Math.max(0,t))
function ease(t){t=clamp(t);return t*t*(3-2*t)}
function widenNeck(src,amount=5) {
 const {width,height}=src
 assert.equal(width,1285);assert.equal(height,1224)
 const data=Buffer.from(src.data)
 for(let y=566;y<=586;y++){
  for(let x=651;x<=723;x++){
   const left=x<687,edge=left?664:710
   const d=left?x-edge:edge-x
   if(d < -12 || d>10)continue
   const seamY=left?586.7+.36*d:586+.55*d
   const mask=ease((y-565.5)/2)*ease((seamY-y)/1.8)*ease((d+12)/3)
   if(!mask)continue
   const move=amount*(1-ease((d+amount-2)/(8+amount)))*(left?1:-1)
   const p=(y*width+x)*4
   const q=(y*width+Math.floor(x+move))*4
   const frac=x+move-Math.floor(x+move)
   for(let k=0;k<3;k++) {
     const c=src.data[q+k]*(1-frac)+src.data[q+4+k]*frac
     data[p+k]=Math.round(data[p+k]+mask*(c-data[p+k]))
   }
  }
 }
 return {width,height,data}
}
module.exports={widenNeck}
