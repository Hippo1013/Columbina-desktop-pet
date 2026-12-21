const {W,H,at,blank}=require('./parts.cjs')
const settings={
 waving:{yL:952,yR:552,left:[530,598],right:[983,401],side:354},
 running:{yL:889,yR:548,left:[551,551],right:[1035,408],side:365},
 failed:{yL:890,yR:731,left:[615,628],right:[1125,531],side:553},
 review:{yL:830,yR:570,left:[563,508],right:[1083,394],side:404}
}
// Find the pre-existing dark hairline under each fan. The base keeps its own outline.
// 把羽根藏入后发下面，为转动留出贴图余量。
function plumes(a){
 const k=a.key,conf=settings[k],d=a.base.data,layers=[blank(),blank(),blank()]
 const edges=[]
 const isHair=i=>d[i+3]>=110&&d[i+1]<151&&d[i]-d[i+1]>20&&d[i]-d[i+2]>=3
 for(let left of [true,false]){
  let s=left?1:-1,ymax=left?conf.yL:conf.yR
  let cuts=[]
  for(let y=144;y<ymax;y++){
   const x0=left?195:1335,layer=layers[left?0:y<conf.side?1:2],b=layer.data
   const end=left?(y<576?714:623):(y<409?785:y<570?980:1088)
   let x=x0,seq=0
   for(;s*(end-x)>0;x+=s){
    const ix=4*at(x,y)
    if(isHair(ix)){seq++;if(seq===6){x-=5*s;break}}else seq=0
   }
   let hair=x
   for(let l=0;l<45;l++){
    const q=4*at(x-s,y)
    if(d[q+3]<1||d[q+2]-d[q]>7||d[q+1]>143||d[q]-d[q+1]<11)break
    x-=s
   }
   if(Math.abs(x-hair)<9)for(let j=0;j<20;j++){let q=4*at(x-s,y);if(!d[q+3]||d[q+3]>132)break;x-=s}
   cuts[y]=x
  }
  const edge=[]
  for(let y=128;y<=ymax+24;y+=12){
   let xs=cuts.slice(Math.max(144,y-14),Math.min(ymax,y+15)).filter(Number.isFinite)
   edge.push(xs.length?(left?Math.min(...xs):Math.max(...xs)):(edge.at(-1)??(left?600:1000)))
  }
  edges.push(edge)
  for(let y=144;y<ymax;y++){
   const x0=left?195:1335,layer=layers[left?0:y<conf.side?1:2],b=layer.data
   let x=cuts[y],nb=cuts.slice(y-3,y+4).filter(v=>Number.isInteger(v)).sort((a,b)=>a-b)
   let median=nb[nb.length>>1]
   if(Math.abs(x-median)>1&&Math.abs(x-median)<25)x=median
   // Use the change from feather to hair hue, including dark linework along the silhouette.
   for(let i=x0;i!==x;i+=s){
    let q=4*at(i,y)
    if(!d[q+3])continue
    for(let j=0;j<4;j++){b[q+j]=d[q+j];d[q+j]=0}
   }
   let prev=x-s
   // Inpaint only the covered feather root. Do not draw across gaps between fans.
   let p=4*at(prev,y)
   if(b[p+3]<120||d[4*at(x+6*s,y)+3]<154)continue
   let white=0
   for(let i=1;i<=15;i++){const j=4*at(x-i*s,y);if(b[j+3]>160&&b[j+1]>129){white=i;break}}
   if(white===0)continue
   for(let l=0;l<74;l++){
    let q=4*at(x+s*l,y),ref=4*at(x-s*(white+Math.min(10,Math.floor(l/4))),y)
    if(d[q+3]<235)break; if(!b[ref+3]||b[ref+1]<108)ref=4*at(x-s*white,y)
    for(let c=0;c<4;c++)b[q+c]=b[ref+c]
   }
  }
 }
 for(let plane of layers)require('./trim.cjs')(plane.data)
 require('./trim.cjs')(a.base.data)
 // The upper-right wing can cross under the crown at an oblique angle.
 a.add('fanL','左侧羽翼 · 上翎、中翎和垂羽',0,layers[0],conf.left,{step:9,edge:edges[0]})
 a.add('highR','右侧羽翼 · 冠羽',1,layers[1],[conf.right[0]-35,conf.right[1]-68],{step:8,edge:edges[1]})
 a.add('lowR','右侧羽翼 · 侧羽',2,layers[2],[conf.right[0]+77,conf.right[1]+77],{step:8,edge:edges[1]})
}
module.exports={plumes,settings}
