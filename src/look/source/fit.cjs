'use strict'
// Register one complete drawing in a 7x cell. The drawing is the only pixel input.
// Corrections are in source pixels. No face landmarks or interpolated head poses.
const cfg=require('./poses.json')
const ref=cfg.frames['000']
const {bodyFit}=require('./body.cjs')
const ids=new Map(Object.entries(cfg.frames).map(([id,frame])=>[frame.sha256,id]))
const [width,height]=cfg.frame,[pinX,pinY]=cfg.pin
const scale=cfg.scale
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const lerp=(a,b,x)=>a+(b-a)*x

function plan(p){
 const delta=key=>[0,1].map(j=>(p[key][j]-p.pin[j])-(ref[key][j]-ref.pin[j]))
 const bottom=p.bottom-p.pin[1]-ref.bottom+ref.pin[1]
 const hands=delta('hands'),knees=delta('knees'),toes=delta('toes')
 // Keep each foot on the same floor, including the antialiased outline.
 const rows=[[0,0,0],[128,...hands],[223,...knees],[329.5,...toes],[378,toes[0],bottom]]
 const hems=[delta('hemL'),delta('hemR')]
 // Only the outer feather tips and curl can reach this edge. Leave 1.5 native pixels.
 const clear=(width-11-pinX)/scale
 const fitEdge=x=>Math.max(0,x-p.pin[0]-clear)
 const edge=[fitEdge(p.topEdge),fitEdge(p.rightEdge)]
 return {rows,hems,edge,curlOffsetX:p.curlOffsetX||0,tips:[delta('edgeL'),delta('edgeR')]}
}

function offsets(plan,dy){
 const {rows,hems,edge}=plan
 let j=1
 while(j<rows.length-1&&dy>rows[j][0])j++
 const [y0,x0,v0]=rows[j-1],[y1,x1,v1]=rows[j]
 const mix=Math.max(0,Math.min(1,(dy-y0)/(y1-y0)))
 const x=lerp(x0,x1,mix),y=lerp(v0,v1,mix)
 const hem=ease((dy-145)/145)
 return {x,y,left:lerp(x,hems[0][0],hem),right:lerp(x,hems[1][0],hem),
         yl:lerp(y,hems[0][1],hem),yr:lerp(y,hems[1][1],hem),
         edge:lerp(edge[0],edge[1],ease((dy+110)/200))}
}

function place(source,p,adjust=true,detail=adjust){
 const body=detail?bodyFit(ids.get(p.sha256),width):null
 const setup=plan(p)
 const data=Buffer.alloc(width*height*4),W=source.width,H=source.height,raw=source.data
 const dx=Float64Array.from({length:width},(_,x)=>(x+.5-pinX)/scale-.5)
 // Apply both the first-pass placement and the detail fit in one sampling
 // operation. Original strokes never go through a second resampling pass.
 for(let y=0;y<height;y++){
   const baseY=(y+.5-pinY)/scale-.5
   const row=offsets(setup,baseY)
   const active=body&&body.scan(y)
   for(let x=0;x<width;x++){
     const aX=dx[x]+(active?body.dx[x]/scale:0)
     const aY=baseY+(active?body.dy[x]/scale:0)
     let u=aX+p.pin[0],v=aY+p.pin[1]
     if(adjust){
       const line=aY===baseY?row:offsets(setup,aY)
       const k=aX<0?ease((-aX-118)/322):ease((aX-165)/158)
       const side=aX<0?0:1
       const skirt=aX<0?ease((-aX-420)/150):ease((aX-310)/125)
       const t=ease((aY-220)/62)*skirt,end=setup.tips[side]
       const hx=lerp(line.x,side?line.right:line.left,k)
       u+=lerp(lerp(hx,Math.max(hx,line.edge),ease((aX-290)/166)),end[0],t)
       if(setup.curlOffsetX){
         const curl=setup.curlOffsetX*ease((aY+10)/155)*(1-ease((aY-221)/65))
         u-=curl*ease((-aX-315)/196)
       }
       v+=lerp(lerp(line.y,side?line.yr:line.yl,k),end[1],t)
     }
     const i=Math.floor(u),j=Math.floor(v)
     if(i<0||j<0||i>=W-1||j>=H-1)continue
     const s=4*(i+W*j),t=s+4*W
     const ux=u-i,vy=v-j
     const a=raw[s+3]*(1-ux)*(1-vy),b=raw[s+7]*ux*(1-vy)
     const c=raw[t+3]*(1-ux)*vy,d=raw[t+7]*ux*vy,total=a+b+c+d
     if(total<.5)continue
     const ix=4*(x+width*y)
     data[ix+3]=Math.round(total)
     for(let m=0;m<3;m++){
       data[ix+m]=Math.round((a*raw[s+m]+b*raw[s+4+m]+c*raw[t+m]+d*raw[t+4+m])/total)
     }
   }
 }
 return {width,height,data}
}
module.exports={place,plan,offsets}
