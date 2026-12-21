/* Both modes show whole painted keys. All inputs are local. */
(function(){
'use strict'
const el=id=>document.getElementById(id), box=el('meadow'),canvas=el('lookSprite')
const {labels,direction,nearest,advance}=LookRig
const chinese=['上','上偏右','右上','右偏上','右','右偏下','右下','下偏右','下','下偏左','左下','左偏下','左','左偏上','左上','上偏左']
const watch=el('watch'),pad=el('compass'),pin=el('pinView'),follow=el('following')
const native=el('lookNative'),light=el('pointerLight'),timeline=el('lookFrames')
const joined=!!el('actionsPane'),plates=[],tabs=[],points=[]
const selected=(b,x)=>b.setAttribute('aria-pressed',String(x))
const exact=(x,y)=>((Math.atan2(x,-y)*180/Math.PI+360)%360)
const wrap=a=>((a%360)+360)%360
const bytes=data=>'data:image/png;base64,'+data
const norm=x=>Math.max(0,Math.min(1,x))
const g={mode:'follow',fluid:false,native:false,angle:0,radius:0,ix:0,iy:0,lastStep:0,prev:'',snap:-2,stamp:0,turn:0}
let loaded=false,hi=[],texture=null,idle=null,frame=0
let cx=0,cy=0,rad=0
const ctx=canvas.getContext('2d',{alpha:true})
function geometry(){
 if(el('lookPane').hidden)return
 const avail=Math.min(box.clientWidth-24,(box.clientHeight-52)*12/13)
 const w=g.native?192:Math.max(144,Math.floor(Math.min(528,avail)/12)*12)
 canvas.style.width=w+'px';canvas.style.height=(w*13/12)+'px'
 const a=box.getBoundingClientRect(),b=canvas.getBoundingClientRect()
 cx=b.x-a.x+b.width*.676
 cy=b.y-a.y+b.height*.455
 rad=Math.max(72,Math.min(a.width-cx-16,cx-16,cy-40,a.height-cy-27))
}
function target(deg,distance=1){
 g.angle=wrap(deg);g.radius=distance
 let [u,v]=direction(g.angle)
 g.ix=u*distance;g.iy=v*distance
}
function state(kind){
 g.mode=kind
 if(kind==='auto'){
   g.turn=g.radius?g.angle:0
   g.stamp=performance.now()
   target(g.turn)
 }
 selected(follow,kind==='follow');selected(watch,kind==='auto');selected(pin,kind==='hold')
 watch.lastElementChild.textContent=kind==='auto'?'暂停':'绕一圈'
 box.dataset.held=String(kind!=='follow')
 el('touchGuide').textContent=kind==='follow'?'移动鼠标转头，轻点锁定':kind==='hold'?'已锁定，轻点画面恢复跟随':'顺时针绕行，轻点画面接管'
}
function home(){
 state('follow');target(0,0)
 g.prev=''
 invalidate()
}
function fix(i){
 let n=(i+16)%16
 state('hold');target(n*22.5)
 g.prev='';invalidate()
}
function pointerKey(prev=-1){
 if(!g.fluid)return nearest(g.ix,g.iy)
 return nearest(g.ix*el('sensX').value/100,g.iy*el('sensY').value/100,prev)
}
function hold(){
 if(g.mode==='hold')return home()
 const i=g.mode==='auto'?nearest(g.ix,g.iy):pointerKey()
 if(i>=0)return fix(i)
 state('hold');target(0,0);invalidate()
}
function autoplay(){
 if(g.mode==='auto')return hold()
 state('auto');invalidate()
}
function mark(which,ang){
 if(which!==g.snap){
   tabs.forEach((p,i)=>selected(p,which===i))
   points.forEach((p,i)=>selected(p,which===i))
   g.snap=which
   const f=which<0?'neutral':labels[which]
   const a=el('downloadLook')
   a.href=bytes(TRACK.frames[f]);a.download='Columbina-'+f+'.png'
   a.textContent=which<0?'保存待机帧':'保存方向帧'
   a.title=which<0?'待机原位 A':'图集 '+Number(f)+'° 方向帧 · 192 × 208'
   el('bearing').textContent=which<0?'待机':chinese[which]
   box.dataset.cell=f
 }
 const nm=which<0?'A':(+ang.toFixed(1)%360)+'°'
 el('degree').textContent=nm
 el('needle').hidden=which<0
 if(which>=0)el('needle').style.transform='rotate('+ang+'deg)'
 el('directionTag').textContent=which<0?'待机 A':chinese[which]+' · '+nm
 el('lookFoot').textContent=(g.native?'图集原帧 · 192 × 208 像素':'高清原画 · 点「原尺寸」查看图集像素')+(g.fluid?' · 逐格转向':'')
}
function draw(now){
 frame=0
 if(!loaded||el('lookPane').hidden||document.hidden)return
 const delta=Math.min(85,Math.max(0,now-g.stamp));g.stamp=now
 if(g.mode==='auto'){
   g.turn=wrap(g.turn+delta*360/5600)
   target(g.turn)
 }
 let needsNext=g.mode==='auto'
 const smooth=g.mode==='follow'&&g.fluid&&!matchMedia('(prefers-reduced-motion: reduce)').matches
 const desired=g.mode==='follow'?pointerKey(smooth?g.snap:-1):nearest(g.ix,g.iy)
 let index=desired
 if(smooth&&g.snap>=0&&desired>=0&&desired!==g.snap){
   index=now-g.lastStep>=34?advance(g.snap,desired):g.snap
   needsNext=index!==desired
 }
 if(index!==g.snap)g.lastStep=now
 const key=String(index)
 if(g.prev!==key){
   const img=index<0?(!g.native&&idle||texture):(!g.native&&hi[index]||plates[index])
   if(canvas.width!==img.naturalWidth||canvas.height!==img.naturalHeight){
      canvas.width=img.naturalWidth;canvas.height=img.naturalHeight
   }
   ctx.clearRect(0,0,canvas.width,canvas.height)
   ctx.drawImage(img,0,0)
   mark(index,index*22.5);g.prev=key
 }
 const show=g.mode==='auto'||(g.mode==='hold'&&g.radius>0)
 light.hidden=!show
 if(show){
    const p=direction(g.mode==='auto'?g.turn:g.angle)
    light.style.left=(cx+p[0]*rad)+'px'
    light.style.top=(cy+p[1]*rad)+'px'
 }
 if(needsNext)invalidate()
}
function invalidate(){
 if(!frame)frame=requestAnimationFrame(draw)
}
function style(fluid){
 g.fluid=fluid;g.prev=''
 selected(el('discrete'),!fluid);selected(el('fluid'),fluid)
 el('lookHint').textContent=fluid?'转头会经过相邻画稿。滑块控制鼠标的方向权重，设为零会忽略该轴。锁定和绕行按原角度显示。':'按指针方向直接切换画稿。调节滑块会启用平滑跟随，只影响本页预览。'
 invalidate()
}
function trackPointer(ev){
 const b=box.getBoundingClientRect(),u=ev.clientX-b.left,v=ev.clientY-b.top
 let x=u-cx,y=v-cy
 let len=Math.hypot(x,y)
 if(len<Math.max(10,rad*.09))target(0,0)
 else target(exact(x,y),norm((len-7)/(rad*.72)))
 invalidate()
}
box.addEventListener('pointermove',e=>{
 if(e.target.closest('.tools')||g.mode!=='follow')return
 trackPointer(e)
})
box.addEventListener('pointerleave',e=>{
 if(g.mode==='follow'&&e.pointerType!=='touch'){target(0,0);invalidate()}
})
box.addEventListener('pointerdown',e=>{
 if(e.target.closest('.tools')||e.button!==0)return
 if(e.pointerType==='touch'){state('follow');box.setPointerCapture(e.pointerId);trackPointer(e);return}
 if(g.mode==='follow'){trackPointer(e);hold()}else{state('follow');trackPointer(e)}
})
box.addEventListener('pointerup',e=>{
 if(e.pointerType==='touch'&&!e.target.closest('.tools')){trackPointer(e);state('hold');invalidate()}
})
box.addEventListener('pointercancel',()=>home())
function route(){
 if(!joined)return
 const isAction=location.hash&&location.hash!=='#look'
 el('lookPane').hidden=!!isAction;el('actionsPane').hidden=!isAction
 selected(el('navLook'),!isAction);selected(el('navMoves'),!!isAction)
 el('sectionLabel').textContent=isAction?'动作工作台':'鼠标跟随'
 if(isAction){state('follow');target(0,0)}
 g.prev='';geometry();invalidate()
 window.dispatchEvent(new Event('resize'))
}
function prepareBoot(){
 if(!joined)return
 el('navLook').onclick=()=>{location.hash='look'}
 el('navMoves').onclick=()=>{location.hash='motions'}
 el('fullSheet').href=bytes(TRACK.atlas)
 window.addEventListener('hashchange',route)
 route()
}
function ui(){
 el('homeLook').onclick=home;el('readAngle').onclick=home;follow.onclick=home
 pin.onclick=hold;watch.onclick=autoplay
 for(let k of ['X','Y']){
   const input=el('sens'+k)
   input.oninput=()=>{
     el('out'+k).textContent=input.value+'%';style(true)
     if(g.mode!=='follow')home()
     invalidate()
   }
 }
 el('resetGain').onclick=()=>{
   for(let k of ['X','Y']){el('sens'+k).value=100;el('out'+k).textContent='100%'}
   g.prev='';invalidate()
 }
 for(const b of Array.from(box.querySelectorAll('[data-tone]')))b.onclick=()=>{
    box.dataset.bg=b.dataset.tone
    for(const c of Array.from(box.querySelectorAll('[data-tone]')))selected(c,b===c)
 }
 native.onclick=()=>{
   g.native=!g.native;selected(native,g.native)
   native.lastElementChild.textContent=g.native?'放大':'原尺寸'
   g.prev='';geometry();invalidate()
 }
 el('discrete').onclick=()=>style(false)
 el('fluid').onclick=()=>style(true)
 el('downloadSpin').href=bytes(TRACK.spin)
 if(!joined)el('exportSpin').href=el('downloadSpin').href
 document.addEventListener('keydown',e=>{
   if(el('lookPane').hidden||e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,select'))return
   if(e.key==='Home'||e.key==='Escape'){e.preventDefault();home()}
   if(e.key===' '){e.preventDefault();autoplay()}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     e.preventDefault()
     let z=e.key==='ArrowRight'?1:-1
     fix(g.snap<0?(z===1?0:15):g.snap+z)
   }
 })
 window.addEventListener('resize',()=>{geometry();invalidate()})
 document.addEventListener('visibilitychange',()=>{g.stamp=performance.now();invalidate()})
 if('ResizeObserver' in window)new ResizeObserver(geometry).observe(box)
}
async function img(data){let a=new Image();a.src=bytes(data);await a.decode();return a}
async function load(){
 prepareBoot()
 const a=await Promise.all([...labels,'neutral'].map(f=>img(TRACK.frames[f])))
 texture=a.pop();plates.push(...a)
 for(let i=0;i<16;i++){
   const desc=chinese[i]+' · '+i*22.5+'°'
   const b=document.createElement('button'),c=document.createElement('canvas')
   c.width=192;c.height=208;c.getContext('2d',{willReadFrequently:true}).drawImage(plates[i],0,0)
   b.className='lookThumb';b.dataset.label=labels[i]
   b.setAttribute('aria-label',desc);b.title=desc
   b.append(c,document.createTextNode(i*22.5+'°'));b.onclick=()=>fix(i)
   timeline.append(b);tabs.push(b)
   const p=document.createElement('button'),[x,y]=direction(i*22.5)
   p.className='bearingPoint'+(i%4?'':' cardinal')
   p.style.left=50+x*42+'%';p.style.top=50+y*42+'%'
   p.title=desc;p.setAttribute('aria-label','锁定'+desc)
   if(i%4===0)p.textContent=chinese[i]
   p.onclick=()=>fix(i);pad.append(p);points.push(p)
 }
 ui();loaded=true;geometry();home()
 try{
   [idle,...hi]=await Promise.all([TRACK.idle,...TRACK.hd].map(img))
   g.prev='';invalidate()
 }catch(e){console.warn(e);el('lookHint').textContent='高清原画未能载入，当前使用图集原帧。'}
}
load().catch(e=>{console.error(e);el('lookHint').textContent='未能载入素材，请重新打开本页。'})
})()
