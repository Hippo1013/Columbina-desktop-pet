/* 坐姿表演骨架。以定稿为局部坐标，关节中心和位移使用七倍画布的像素。
 * 身体以蒙皮连结，手臂、道具、眉眼和羽根分层。头部移动不改变脚底的接地线。 */
(function(scope){
'use strict'
const {local,mul,triangle,cell,smooth}=typeof window==='object'?scope.Geometry:require('./geometry.js').Geometry
const {cue}=typeof window==='object'?scope.FlightRig:require('./flight.js').FlightRig
const rad=Math.PI/180,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const pt=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const place=(x,y,tx,ty,r=0)=>local(x,y,r,tx-x,ty-y)
const rot=(p,x,y,r)=>pt(local(p[0],p[1],r),x,y)
const root=[1,0,0,1,0,0],bind=m=>(x,y)=>pt(m,x,y)
function geometry(l,pixels){
 const {width:w,height:h,x,y,step}=l
 let nx=step?Math.ceil(w/step):1,ny=step?Math.ceil(h/step):1
 const pts=[],tri=[],out=new Float64Array(4*(nx+1)*(ny+1))
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   let u=w*i/nx,v=h*j/ny,k=pts.length
   pts.push([u+x,v+y]);out[4*k+2]=u;out[4*k+3]=v
   if(!i||!j)continue
   let present=false
   const x0=Math.max(0,Math.floor((i-1)*w/nx)-1),x1=Math.min(w,Math.ceil(u)+1)
   const y0=Math.max(0,Math.floor((j-1)*h/ny)-1),y1=Math.min(h,Math.ceil(v)+1)
   for(let r=y0;!present&&r<y1;r++)for(let c=x0;c<x1;c++)if(pixels[4*(r*w+c)+3]){present=true;break}
   if(present||l.extent)tri.push(k-nx-2,k-nx-1,k,k,k-1,k-nx-2)
 }
 return {info:l,pts,tri,vertices:out,data:pixels}
}
function shared(key,v){
 const dy=v.dy,dx=v.dx,angle=v.angle,shrug=v.shrug||0
 const head=local(932,718,angle,dx,dy),chest=local(924,1010,v.lean,dx*.38,dy*.60+shrug)
 const neck=key==='failed'?872:key==='waving'?818:key==='review'?823:805
 const tassel=local(699,881,6*v.lock),tress=local(485,850,2.4*v.lock)
 const sweep=local(423,1010,2.8*v.tail,6*v.tail),tip=local(233,1098,4.8*v.tip)
 const sideR=local(1117,749,-2.8*v.lock)
 const fabricL=local(816,1098,1.6*v.cloth),fabricR=local(1003,1074,-1.8*v.cloth)
 const footL=local(891,1150,2.4*v.foot,-1.8*v.foot,-5*Math.max(0,v.foot))
 const footR=local(962,1145,-2.5*v.foot,2*v.foot,5*Math.min(0,v.foot))
 // 四肢与胸饰共享肩部和膝部的约束，头颈之间保留领口的遮挡。
 function body(x,y){
   const h=pt(head,x,y)
   if(y<610)return h
   const c=pt(chest,x,y)
   const jaw=neck-42*Math.pow(clamp(Math.abs(x-941)/163),2)
   const neckW=smooth(jaw-9,jaw+84,y)
   let main=lerp(lerp(h,c,neckW),[x,y],smooth(neck+95,1110,y))
   // 长发根、发梢和缎带传递不同幅度的摆动。
   if(x<812){
     let hair=lerp(h,[x,y],smooth(662,1100,y))
     hair=lerp(hair,pt(tress,...hair),smooth(645,874,y)*(1-smooth(816,1050,y)))
     const w=smooth(530,722,x)*(1-smooth(1000,1134,y))
     let tuft=lerp(hair,pt(tassel,...hair),smooth(827,954,y))
     hair=lerp(hair,tuft,w)
     const low=lerp(pt(sweep,x,y),pt(mul(sweep,tip),x,y),1-smooth(105,387,x))
     hair=lerp(hair,low,smooth(769,1090,y)*(1-smooth(289,666,x)))
     main=lerp(main,hair,(1-smooth(690,808,x))*(1-smooth(944,1142,y)*smooth(205,587,x)))
   }
   if(x>1040){
     const intro=smooth(1081,1175,x)*smooth(665,850,y)*(1-smooth(806,974,y))
     const right=lerp(pt(sideR,...h),c,smooth(740,971,y))
     main=lerp(main,right,intro)
   }
   if(y>920){
    const swish=lerp(pt(fabricL,x,y),pt(fabricR,x,y),smooth(858,1011,x))
    const weight=smooth(925,1219,y)*smooth(48,302,Math.abs(x-933))*smooth(225,440,x)
    main=lerp(main,swish,weight)
    const feet=lerp(pt(footL,x,y),pt(footR,x,y),smooth(877,979,x-.32*(y-1125)))
    const boot=smooth(779,870,x)*(1-smooth(1033,1125,x))*smooth(1118,1270,y)
    main=lerp(main,feet,boot)
   }
   return main
 }
 function fan(p){
   const left=p.id==='fanL',high=p.id==='highR',[px,py]=p.pivot
   const angle=left?v.wing:high?v.upperR:v.lowerR
   return (x,y)=>{
     let q
     let pos=clamp((y-128)/12,0,p.edge.length-1.00001),i=Math.floor(pos)
     const border=p.edge[i]+(p.edge[i+1]-p.edge[i])*(pos-i)
     if(left){
       const lower=smooth(py-122,py+94,y)
       const py2=py-181+lower*253
       const a=angle+v.fan*(1-lower)+v.pinion*lower
       const weight=smooth(9,183,border-x)
       q=pt(local(px-44,py2,weight*a),x,y)
     }else{
       const w=smooth(8,152,x-border)
       q=pt(local(px,py,angle*w),x,y)
     }
     return body(...q)
   }
 }
 let controls={core:{map:body}}
 for(const id of ['fanL','highR','lowR'])controls[id]={build:fan}
 return {controls,v,key,head,chest,body}
}
function failed(ctx){
 let {controls:o,v,head}=ctx
 o.core.map=(x,y)=>{
  const b=ctx.body(x,y)
  if(y<1010||y>1187)return b
  const u=(x-925)/110,w=(1-smooth(.69,1.39,Math.abs(u)))*smooth(1024,1096,y)*(1-smooth(1118,1174,y))
  b[0]+=w*clamp(u*2.3,-1,1)*v.hands
  b[1]+=w*(v.hands*.55+v.brows*.8)
  return b
 }
 for(let id of ['browL','browR']){
  const s=id==='browL'?1:-1
  o[id]={build:l=>bind(mul(head,local(...l.pivot,s*(1-v.sad)*18,0,(1-v.sad)*7+v.brows))),opacity:clamp(.08+v.sad*1.2)}
 }
 o.pout={build:l=>(x,y)=>pt(head,x,y+(1-v.sad)*16*(1-clamp(Math.abs((x-l.pivot[0])/20))**2))}
}
function voice(ctx){
 const {v,controls:o,head}=ctx
 let h=clamp(v.open),w=smooth(.08,.52,h),k=ctx.key==='waving'
 o.vowel={build:l=>(x,y)=>{
  let [a,b]=l.pivot
  const u=x-a,t=y-b,slope=k?-.22:-.07
  return pt(head,a+u*(.74+.26*h),b+slope*u+(t-slope*u)*(.15+.85*h)+(1-h)*4)
 },opacity:w}
 o.smile={build:l=>bind(mul(head,local(...l.pivot,0,7,7))),opacity:1-w}
}
function waving(ctx){
 let {controls:o,v,body,chest}=ctx
 const raise=(x,y)=>{
  const h=smooth(964,1020,x)*(1-smooth(897,1070,y))*smooth(816-Math.max(0,x-976)*.42,840,y)
  let [a,b]=body(x,y)
  return [a-4*h*v.lift/32,b+h*v.lift]
 }
 o.core.map=raise
 o.sleeve={map:raise}
 const start=raise(1051,883),joint=place(1051,883,...start,v.bend+v.lean)
 o.wave={map:(x,y)=>{
   const turn=v.palm*(1-smooth(776,846,y))
   return pt(joint,...rot([1090,805],x,y,turn))
 }}
 voice(ctx)
}

// 仅改变嘴型。以七倍画布上的两种唇部中心为基准，补偿宽笑口的重心变化。
function sing(ctx, key) {
  const open=[975.85,751.20], smile=[970.24,763.42]
  const {controls:o, v, head} = ctx
  const {width, height, corner, tongue, mix, balanceX, balanceY} = key
  const toHead=(x,y)=>[head[0]*x+head[2]*y+head[4], head[1]*x+head[3]*y+head[5]]
  const q=o.vowel.opacity
  // 沿用原开合曲线和其纵向收缩量。位置不由新曲线驱动。
  const px=smile[0]+q*(open[0]-smile[0])
  const py=smile[1]+q*((open[1]-smile[1])+(1-v.open)*2.13)
  const lift=clamp(corner/8,0,1)
  o.vowel={opacity:mix,build:()=>(x,y)=>{
    const X=x-open[0], Y=y-open[1]
    const u=X+.12*Y, s=Y+.10*X
    const r=clamp((u+.65)/17.75,-1.2,1.2), m=Math.abs(r), r2=r*r
    // 舌面略抬，保留原来的双色。两侧嘴角接近轮廓时减小曲率。
    const z=s-tongue*(1-smooth(0,16,Math.abs(s-.7)))*(1-.53*r2)
    const ax=X*width+.033*Y*lift
    const bend=corner*((r2-.214)-.62*Math.max(0,m-.75)**2*4)+corner*.045*(r<0?-1:1)*r2
    const ay=z*(1-.10*lift*r2)*height-bend-.10*ax
    return toHead(px+ax+balanceX,py+ay+balanceY)
  }}
  o.smile={opacity:1-mix, build:()=>(x,y)=>toHead(px+x+7-smile[0],py+y+7-smile[1])}
}

function running(ctx){
 let {controls:o,v,body,chest}=ctx
 voice(ctx)
 const left=mul(chest,local(870,913,v.hold))
 o.hold={map:(x,y)=>lerp(body(x,y),pt(left,x,y),smooth(868,930,x))}
 const pivot=pt(left,992,840),strap=place(992,840,...pivot,v.cord+v.lean*.4)
 const hook=pt(strap,992.8,896)
 o.strap={map:bind(strap)}
 o.tri={map:bind(place(992.8,896,...hook,v.swing))}
 let [x0,y0]=pt(chest,1151,895)
 let wrist=place(1151,895,x0-v.elbow*.64,y0+v.up,v.elbow+v.lean)
 const weight=(x,y)=>smooth(1105,1150,x+.68*(942-y))
 o.fold={map:body}
 o.fore={map:(x,y)=>lerp(body(x,y),pt(wrist,x,y),weight(x,y))}
 o.fist={map:bind(wrist)}
 const stick=mul(wrist,local(1131,913,v.turn-v.elbow))
 o.wand={map:bind(stick)}
 ctx.hit={tip:pt(stick,1049,982),edge:pt(place(992.8,896,...hook,v.swing),1046,982),hook}
}

function review(ctx){
 const {v,controls:o,head,chest,body}=ctx
 const opened=clamp(v.open),visible=smooth(.05,.32,opened)
 const flex=(x,y)=>pt(head,x,714+(y-714)*(.25+.75*opened))
 for(let s of ['L','R']){
   let left=s==='L'
   let plane
   o['rim'+s]={map:flex,opacity:visible}
   o['white'+s]={map:flex,opacity:visible,material:p=>{plane=p;return new Uint8ClampedArray(p.data)}}
   o['iris'+s]={map:flex,opacity:visible,material:p=>{
     const offset=v.glance*(left?16.8:10.7)
     const g=p.info,data=new Uint8ClampedArray(p.data.length)
     for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++){
      const z=x-offset,lo=Math.floor(z),a=z-lo,k=4*(x+y*g.width),r=4*(lo+y*g.width)
      if(lo<0||lo+1>=g.width)continue
      let alpha=p.data[r+3]*(1-a)+p.data[r+7]*a
      if(plane){
       let u=x+g.x-plane.info.x,j=y+g.y-plane.info.y
       if(u<0||u>=plane.info.width||j<0||j>=plane.info.height)continue
       alpha=Math.min(alpha,plane.data[4*(u+j*plane.info.width)+3])
      }
      if(alpha<1)continue
      for(let c=0;c<3;c++)data[k+c]=p.data[r+c]*(1-a)+p.data[r+4+c]*a
      data[k+3]=alpha
     }
     return data
   }}
   o['lid'+s]={build:l=>bind(mul(head,place(...l.pivot,...l.target,-1.8))),opacity:1-visible}
 }
 const h=clamp(v.pull),a=pt(head,789,684),b=pt(chest,833,817)
 const grip=lerp(a,b,h)
 grip[0]-=Math.sin(Math.PI*h)*22
 const palm=place(833,817,...grip,v.fingers+v.lean)
 const atWrist=pt(palm,775,885)
 const cuff=place(775,885,...atWrist,v.lean+v.fingers*1.03)
 o.pinch={map:bind(palm)}
 let focus=pt(cuff,775,899),tail=body(801,941)
 const ext=clamp(1-h)
 o.elbow={opacity:smooth(.015,.27,ext),map:(x,y)=>{
   const t=(y-888)/124,start=lerp(focus,tail,t),dx=tail[0]-focus[0],dy=tail[1]-focus[1]
   let u=x-(775+21*t)+Math.sin(t*Math.PI)*4
   const len=Math.max(12,Math.hypot(dx,dy))
   return [start[0]+dy*u/len,start[1]-dx*u/len]
 }}
 o.drape={opacity:smooth(.04,.39,ext),map:(x,y)=>{
   let w=smooth(903,1088,y)
   let p=lerp(pt(cuff,x,y),body(x,y),w)
   return [p[0]+ext*(14+36*w),p[1]+20*ext*w]
 }}
 o.gauntlet={map:(x,y)=>lerp(pt(cuff,x,y),body(x,y),smooth(894,1088,y))}
 const release=smooth(.222,.396,h),folded=smooth(.02,.32,h)
 // Attach both fabric states to the pinch. The far end responds with a slight delay.
 const bearing=v.cover+(1-h)*v.angle
 const u=bind(place(789,684,...grip,bearing)),q=bind(place(833,817,...grip,bearing-90))
 o.mask={opacity:1-release,map:(x,y)=>{
   const r=clamp((x-789)/318)
   return u(789+(x-789)*(1-.17*folded),684+(y-684)*(1-.55*folded)+11*folded*smooth(0,.26,r)+v.slack*r+Math.sin(Math.PI*r)*h*14)
 }}
 o.lace={opacity:release,map:(x,y)=>{
   const r=clamp((y-817)/241)
   return q(x+v.slack*r*r,817+(y-817)*(1+.056*(1-h)))
 }}
 ctx.grip=grip
}

const handlers={failed,waving,running,review}
class StageTwo{
 constructor(book,pixels,states){
  this.config=states
  this.actors={}
  for(const [id,record] of Object.entries(book)){
    this.actors[id]=record.parts.map((l,i)=>{
      if(id==='running'&&states[id].voice&&l.id==='vowel'){
        this.baseLip=geometry(l,pixels[id][i])
        l={...l,step:1.65}
      }
      return geometry(l,pixels[id][i])
    })
  }
 }
 pose(id,t,base=false){
   const v=cue(this.config[id].keys,t,false),ctx=shared(id,v)
   handlers[id](ctx)
   const spec=this.config[id]
   if(!base&&id==='running'&&spec.voice&&t!==spec.anchor&&t!==spec.ms.length-1){
     sing(ctx,cue(spec.voice,t,false))
     ctx.singing=true
   }
   return ctx
 }
 render(id,t,width=1344,inspect,options={}){
   const s=width/1344,h=Math.round(1456*s),pixels=new Uint8ClampedArray(width*h*4),ctx=this.pose(id,t,options.baseLip)
   for(let p of this.actors[id]){
    if(options.baseLip&&p.info.id==='vowel'&&this.baseLip)p=this.baseLip
    const l=p.info,d=ctx.controls[l.id]
    if(!d)throw Error('Missing binding '+l.id)
    if(options.hide?.includes(l.id)||options.solo&&l.id!==options.solo)continue
    const factor=clamp(d.opacity??1)
    if(factor<.001)continue
    const map=d.build?d.build(l):d.map
    const {pts,tri,vertices:g}=p
    for(let i=0;i<pts.length;i++){
      let [x,y]=map(...pts[i])
      g[4*i]=s*x;g[4*i+1]=s*y
    }
    let tex=p
    if(factor<.9999||d.material){
      const data=d.material?d.material(p):new Uint8ClampedArray(p.data)
      if(factor<.9999)for(let z=3;z<data.length;z+=4)data[z]=Math.round(data[z]*factor)
      tex={info:l,data}
    }
    if(inspect)inspect(p,ctx)
    for(let j=0;j<tri.length;j+=3)triangle(g,4*tri[j],4*tri[j+1],4*tri[j+2],tex,pixels,width,h)
   }
   // 口型只替换唇部颜色。保留原有面部的透明通道，避免降采样时出现半透明斑点。
   if(ctx.singing&&width===1344&&!options.hide&&!options.solo){
     const base=this.render(id,t,width,null,{baseLip:true}).data
     for(let k=3;k<pixels.length;k+=4)pixels[k]=base[k]
   }
   return {width,height:h,data:pixels}
 }
}
scope.PerformanceRig={StageTwo,cell,cue}
})(typeof window==='object'?window:module.exports)
