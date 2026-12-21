/* 远侧发束沿用原来分开的左发束、菱扣和穗子。定位单位为 7 倍画布像素。
 * 发根贴合鬓发下缘，发结随右后发，穗子继承原有的延迟摆动。 */
(function(scope){
'use strict'
const {dims,smooth,triangle}=typeof window==='object'?scope.Geometry:require('./geometry.js').Geometry
const poses={
 neutral:{x:1126,y:934,top:722,bend:36,wide:.63,edge:[[716,1136],[724,1129],[734,1113],[741,1098],[752,1091],[770,1080],[790,1061],[810,1038]]},
 waving:{x:1150,y:892,top:688,bend:78,wide:.59,edge:[[681,1115],[699,1104],[711,1089],[719,1077],[745,1065],[779,1050],[802,1017]]},
 failed:{x:1144,y:984,top:815,bend:43,wide:.62,edge:[[806,1164],[818,1144],[828,1120],[835,1106],[858,1083],[880,1056]]},
 running:{x:1171,y:930,top:708,bend:83,wide:.63,edge:[[702,1140],[716,1124],[727,1104],[742,1094],[760,1083],[780,1065],[800,1040]]},
 review:{x:1123,y:950,top:753,bend:33,wide:.63,edge:[[746,1135],[756,1120],[765,1090],[783,1074],[792,1066],[807,1047],[821,1026]]}
}
const pt=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]
function profile(edge,y){
 for(let i=1;i<edge.length;i++){
   const [y0,x0]=edge[i-1],[y1,x1]=edge[i]
   if(y<=y1)return x0+(x1-x0)*Math.max(0,(y-y0)/(y1-y0))
 }
 return edge.at(-1)[1]
}
// 近侧穗子原先叠在深色后发上，裁边有少量遮挡余量。只在远侧实例里沿墨线内收。
// 坐标对应 28-tassel.png，原纹理和近侧的采样都保持不变。
function tipMatte(data,w,h){
 const out=new Uint8ClampedArray(data)
 const left=[[0,77],[8,68],[15,59],[22,49],[31,33],[38,19],[46.5,4],[49,5],[54,9],[60,17],[65,25],[68,31],[87.5,13],[93,17],[99,24],[103,31],[105,41],[111.5,36],[116,41],[120,49],[123,58],[124,62],[125,68],[126,90]]
 const right=[[0,117],[16,117],[28,120],[50,124],[74,126],[94,127],[103,127],[111,124],[116,119],[119,112],[120,94],[123,91],[124,90],[125,87],[126,74]]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const lo=profile(left,y+.5),hi=profile(right,y+.5)
   out[4*(y*w+x)+3]*=smooth(lo-1,lo+1,x+.5)*(1-smooth(hi-1,hi+1,x+.5))
 }
 return ink(out,w,h,'tassel')
}
// 原画里缎带和菱扣的外缘与后发相接。远侧背景透明，给外侧轮廓补回相同的深紫墨线。
function ink(data,w,h,name){
 const out=new Uint8ClampedArray(data)
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const k=4*(y*w+x),a=data[k+3]
    if(a===255||name==='side'&&(y<401||x>83))continue
    let edge=0
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
       edge=Math.max(edge,data[k+4*(j*w+i)+3]*(i*j ? .55 : 1))
    }
    if(!edge)continue
    const b=(1-a/255)*edge
    for(let c=0;c<3;c++)out[k+c]=(data[k+c]*a+[55,26,46][c]*b)/(a+b)
    out[k+3]=a+b
 }
 return out
}
function mesh(info,texture){
 const data=(info.id==='tassel'?tipMatte:ink)(texture,info.width,info.height,info.id)
 const nx=Math.ceil(info.width/7),start=info.id==='side'?492-info.y:0
 const ny=Math.ceil((info.height-start)/6),uv=[],tri=[]
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const u=info.width*(1-i/nx),v=start+(info.height-start)*j/ny,k=uv.length
  uv.push([u+info.x,v+info.y])
  if(i&&j)tri.push(k-nx-2,k-nx-1,k,k,k-1,k-nx-2)
 }
 const vertices=new Float64Array(uv.length*4)
 uv.forEach(([x,y],i)=>{vertices[4*i+2]=x-info.x;vertices[4*i+3]=y-info.y})
 return {info,data,uv,vertices,tri}
}
function bind(model,textures){
 const parts=['side','tassel','clasp'].map(name=>{
  const i=model.layers.findIndex(l=>l.id===name)
  return mesh(model.layers[i],textures[i])
 })
 function render(id,frame,rig,cover){
   const cfg=poses[id]||poses.neutral,{x:cx,y:cy,top,wide,bend,edge}=cfg
   const {width,height}=frame,s=width/dims.width
   const map=rig.body||((x,y)=>{
     const a=pt(rig.head,x-dims.left,y-dims.top),b=pt(rig.tailR,x-dims.left,y-dims.top)
     const w=smooth(top,cy-65,y)
     return [dims.left+a[0]+(b[0]-a[0])*w,dims.top+a[1]+(b[1]-a[1])*w]
   })
   const pivot=map(cx,cy),angle=rig.body?rig.v.lock*.095:Math.atan2(rig.tassel[1],rig.tassel[0])-Math.atan2(rig.side[1],rig.side[0])
   const move=(name,x,y)=>{
     const dx=649-x,dy=y-779
     if(name==='side'){
       const t=Math.max(0,(779-y)/237),u=wide*dx-bend*t*t
       return map(cx+u,cy+dy*(cy-top)/237)
     }
     const a=angle*(name==='clasp' ? .25 : 1),u=dx*(name==='clasp' ? .84 : .81),v=dy*.91
     return [pivot[0]+u*Math.cos(a)-v*Math.sin(a),pivot[1]+v*Math.cos(a)+u*Math.sin(a)]
   }
   let minX=width,minY=height,maxX=0,maxY=0
   for(const {uv,info,vertices:g} of parts){
     for(let i=0;i<uv.length;i++){
       const [x,y]=move(info.id,...uv[i])
       g[4*i]=x*s;g[4*i+1]=y*s
       minX=Math.min(minX,x*s);minY=Math.min(minY,y*s)
       maxX=Math.max(maxX,x*s);maxY=Math.max(maxY,y*s)
     }
   }
   const left=Math.max(0,Math.floor(minX)),upper=Math.max(0,Math.floor(minY))
   const w=Math.min(width,Math.ceil(maxX))-left,h=Math.min(height,Math.ceil(maxY))-upper
   const data=new Uint8ClampedArray(w*h*4),behind=new Uint8Array(w*h)
   for(const part of parts){
     const {vertices:g,tri}=part
     for(let i=0;i<g.length;i+=4){g[i]-=left;g[i+1]-=upper}
     for(let i=0;i<tri.length;i+=3)triangle(g,4*tri[i],4*tri[i+1],4*tri[i+2],part,data,w,h)
   }
   const boundary=edge.map(([y,x])=>map(x,y).reverse())
   const yTop=map(cx-bend,top)[1]
   for(let j=0;j<h;j++){
     const y=(j+upper+.5)/s,lo=profile(boundary,y)
     for(let i=0;i<w;i++){
       const k=4*(j*w+i)
       if(!data[k+3])continue
       const x=(i+left+.5)/s,z=4*((j+upper)*width+i+left)
       const fade=smooth(yTop-28,yTop,y)*smooth(lo,lo+3,x)
       // 手和道具是前景。穗子在衣袖与肩饰后方，只允许向透明处伸出。
       const dst=frame.data,occupied=dst[z+3]!==0
       const front=occupied&&(y>pivot[1]+2||dst[z+1]>128||dst[z+1]>dst[z+2]||dst[z+2]>dst[z]+8)
       const occluded=front||cover&&cover[z+3]
       if(occluded&&occupied)behind[k/4]=1
       data[k+3]*=occluded&&dst[z+3]>=240?0:fade
     }
   }
   return {left,top:upper,width:w,height:h,data,behind}
 }
 return render
}
function apply(frame,patch){
 const {left,top,width:w,height:h,data,behind}=patch,dst=frame.data
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=4*(y*w+x),a=data[k+3]
   if(!a)continue
   const z=4*((y+top)*frame.width+x+left)
   const back=behind[y*w+x],src=back?a*(1-dst[z+3]/255):a
   const b=back?dst[z+3]:(1-a/255)*dst[z+3],sum=src+b
   for(let c=0;c<3;c++)dst[z+c]=(data[k+c]*src+dst[z+c]*b)/sum
   dst[z+3]=sum
 }
 return frame
}
scope.FarBraid={bind,apply}
})(typeof window==='object'?window:module.exports)
