'use strict'
// A single, rigid accessory from the generated upward pose. The feathered
// border runs through nearby cloth, outside the gold strokes. Coordinates
// in this table are [y, left edge, right edge] in the 192 by 208 cell.
const outline=[
 [134.6,122,131],[136.2,121.35,131.55],[137.65,120.55,132.45],
 [139.7,120.8,132.25],[142.6,121.6,131.5],[144.4,122.7,130.55],
 [146.5,123.52,129.86],[148.6,123.74,129.65],[150.2,123.55,130],
 [152.2,123.08,130.34],[154.4,123.14,130.36],[155.6,123.53,129.95],
 [156.55,124.08,129.45],[157.1,124.53,129.03],[158.45,125.46,128.13]
]
function ease(t){return t<=0?0:t>=1?1:t*t*(3-2*t)}
function ornamentWeights(){
 const taps=[]
 for(let y=7*134;y<7*159;y++){
  const v=(y+.5)/7
  if(v<outline[0][0]||v>=outline.at(-1)[0])continue
  const j=outline.findIndex(([h])=>h>v)
  const [v0,l0,r0]=outline[j-1],[v1,l1,r1]=outline[j]
  const t=(v-v0)/(v1-v0)
  const l=l0*(1-t)+t*l1,r=r0*(1-t)+t*r1
  const fade=ease((v-134.6)/1.05)*ease((158.45-v)/1.33)
  for(let x=7*120;x<7*133;x++){
   const u=(x+.5)/7
   const amount=fade*ease(Math.min(u-l,r-u)/(v<142.5 ? .78 : .59))
   if(amount)taps.push([x,y,amount])
  }
 }
 return taps
}
const weights=ornamentWeights()
function attachOrnament(frame,ref){
 for(const [x,y,a] of weights){
  const i=4*(y*frame.width+x)
  if(frame.data[i+3]<240||ref.data[i+3]<240)throw Error('Unexpected transparency inside the brooch')
  for(let k=0;k<3;k++){
    frame.data[i+k]=Math.round(frame.data[i+k]*(1-a)+ref.data[i+k]*a)
  }
 }
 return frame
}
module.exports={attachOrnament,weights}
