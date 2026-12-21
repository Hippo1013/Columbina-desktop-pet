'use strict'
const $=id=>document.getElementById(id)
const states=BOOK.conf.states,ids=['waving','failed','running','review','idle','waiting','jumping','running-right','running-left']
const sum=a=>a.reduce((x,y)=>x+y,0)
const span=k=>sum(states[k].ms)
const hints=[
 '掌心举到脸颊旁，手腕轻轻摆动。手落下时，肩头的羽袖一起回收。',
 '眉尾低垂，双手向膝头收紧。先垂下羽翼，再轻轻抖一下。',
 '第 3 帧敲到三角铁。棒尖弹开后，三角铁在吊带下回摆，圆口舒展成笑口，再合嘴浅笑。',
 '捏住眼罩往下拉，睁开双眼静静地看着你，再把眼罩戴好。',
 '肩颈、羽翼和发穗随呼吸轻轻起伏。第一帧保留 A 版待机原貌。',
 '肩膀与双手保持原位，头向两侧轻摇，发穗晚半拍回落。',
 '微微收身后展翼升空，最高离地 24 像素，落座回到待机。',
 '向右飘行时长发向左扬起，双足轻摆，羽尖随身体起伏。',
 '向左飘行时长发向右舒展，保留向右飘行的拍翼节奏。'
]
const showcase=ids,loops=[3,2,4,3,2,2,2,2,2]
const keys={},approved=k=>states[k].anchor??(k==='idle'?0:-1)
let id='running',t=0,mode='step',actual=false,auto=true,turn=0,previous=-1,stamp=0,drag=null,offset=0,once=false,engine=null
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
const strips={},buttons={},stage=$('stage'),sprite=$('sprite')
const icon=path=>'<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="'+path+'"/></svg>'
function pressed(b,v){b.setAttribute('aria-pressed',String(v))}
function tour(on){auto=on;turn=0;$('tour').setAttribute('aria-checked',String(on))}
function play(on){
 playing=on;stamp=performance.now()
 $('play').innerHTML=icon(on?'M6 4h4v16H6zm8 0h4v16h-4Z':'M6 3v18l15-9Z')
 $('play').setAttribute('aria-label',on?'暂停':'播放')
 $('play').title=(on?'暂停':'播放')+'（空格）'
}
function timing(){
 return mode==='step'?states[id].ms:states[id].ms.map(()=>3000/states[id].ms.length)
}
function lengthMs(){return mode==='step'?span(id):3000}
function phase(){
 const dt=timing();let c=0
 for(let i=0;i<dt.length;i++){if(t<c+dt[i])return i+(t-c)/dt[i];c+=dt[i]}
 return dt.length-0.00001
}
function point(p){
 const a=timing();t=sum(a.slice(0,Math.floor(p)))+a[Math.floor(p)]*(p%1)
}
function cell(k,i){
 const c=document.createElement('canvas')
 c.width=192;c.height=208
 c.getContext('2d').drawImage(strips[k],192*i,0,192,208,0,0,192,208)
 return c
}
function thumbs(){
 $('frames').replaceChildren()
 const s=states[id]
 $('frames').style.setProperty('--count',s.ms.length)
 $('frames').style.setProperty('--compact',s.ms.length<5?s.ms.length:s.ms.length===8?4:3)
 s.ms.forEach((ms,i)=>{
   const button=document.createElement('button')
   button.className='frame num'
   button.title='第 '+(i+1)+' 帧'+(approved(id)===i?' · 验收定稿':'')
   if(approved(id)===i)button.dataset.approved=''
   button.setAttribute('aria-label','查看第 '+(i+1)+' 帧，'+ms+' 毫秒')
   button.append(cell(id,i))
   button.insertAdjacentHTML('beforeend','<span><b>0'+(i+1)+'</b>'+ms+' ms</span>')
   button.onclick=()=>seek(i)
   $('frames').append(button)
 })
}
function updateInfo(){
 const s=states[id]
 const info=s.ms.length+' 帧 · '+(span(id)/1000).toFixed(2)+' 秒'
 $('anchor').hidden=approved(id)<0
 $('anchor').textContent=id==='idle'?'待机 A':'定稿帧'
 $('clipName').textContent=s.label
 $('info').textContent=info
 $('stateTag').textContent=(actual?'192 × 208':'高清')+'  ·  '+s.label
 $('poseHint').textContent=hints[ids.indexOf(id)]
 $('total').textContent=(lengthMs()/1000).toFixed(2)+' s'
 $('progress').max=lengthMs()-1
 $('help').textContent=mode==='step'?'点选单帧可暂停查看':'以下为桌宠原始帧序'
 $('note').textContent=mode==='step'?'每帧 192 × 208 像素 · 背景与装饰仅用于预览':'每轮 3 秒的骨骼插值仅供检查 · 下载保留原始帧数与时长'
 for(const k of ids)pressed(buttons[k],k===id)
}
function change(k,ms=0){
 id=k;t=ms;previous=-1
 thumbs();updateInfo()
 $('sheet').href='data:image/png;base64,'+BOOK.strips[id]
 $('apng').href='data:image/png;base64,'+BOOK.clips[id]
 $('sheet').download='Columbina-'+id+'-strip.png'
 $('apng').download='Columbina-'+id+'-animated.png'
 draw()
}
function select(k){
 tour(false);once=false;move(0);change(k);play(true)
}
function seek(i){
 once=false;tour(false);play(false)
 const n=states[id].ms.length
 point((i+n)%n);draw()
}
function size(){
 const available=Math.min(stage.clientWidth-20,(stage.clientHeight-54)*12/13)
 const w=actual?192:Math.max(132,Math.floor(Math.min(508,available)/12)*12)
 sprite.style.width=w+'px'
 sprite.style.height=(w*13/12)+'px'
 move(offset)
}
function move(x){
 const limit=Math.max(0,(stage.clientWidth-sprite.clientWidth)/2-4)
 offset=Math.max(-limit,Math.min(limit,x))
 sprite.style.left='calc(50% + '+Math.round(offset)+'px)'
}
function paint(frame,width){
 const pic=engine.render(id,frame,width)
 return new ImageData(pic.data,pic.width,pic.height)
}
let token='',drawCache=new Map()
function draw(){
 const f=phase(),i=Math.floor(f+1e-7)%states[id].ms.length
 const src=mode==='step'||(!playing&&Math.abs(f-i)<1e-6)?i:Math.round(f*90/states[id].ms.length)*states[id].ms.length/90
 const tag=[id,src,mode,actual,!!engine].join('-')
 if(token!==tag){
   const ctx=sprite.getContext('2d')
   if((mode==='step'||!playing)&&!actual&&i===approved(id)&&keys[id]&&src===i){
     sprite.width=1344;sprite.height=1456
     ctx.drawImage(keys[id],0,0)
   }else if(!engine||actual&&mode==='step'){
     sprite.width=192;sprite.height=208
     ctx.drawImage(strips[id],192*i,0,192,208,0,0,192,208)
   }else{
     let im=drawCache.get(tag)
     if(!im){
       im=paint(src,actual?384:672)
       if(mode==='step'){
         if(drawCache.size>15)drawCache.delete(drawCache.keys().next().value)
         drawCache.set(tag,im)
       }
     }
     sprite.width=im.width;sprite.height=im.height
     ctx.putImageData(im,0,0)
   }
   token=tag
 }
 if(previous!==i){
   Array.from($('frames').children).forEach((b,n)=>pressed(b,n===i))
   previous=i
   $('single').href='data:image/png;base64,'+BOOK.frames[id][i]
   $('single').download='Columbina-'+id+'-0'+i+'.png'
   $('single').title='当前单帧 · 192 × 208 透明 PNG'
 }
 $('progress').value=Math.round(t)
 $('time').textContent=(Math.floor(t/10)/100).toFixed(2)
}
function tick(now){
 if(playing&&!document.hidden){
   const dt=Math.max(0,Math.min(150,now-stamp))*Number($('speed').value)
   t+=dt
   if(t>=lengthMs()){
     t-=lengthMs()
     if(once){once=false;change('idle',t)}
     else if(auto&&++turn>=(mode==='step'?loops[ids.indexOf(id)]:1)){
       turn=0
       change(showcase[(showcase.indexOf(id)+1)%showcase.length],t)
     }
   }
   draw()
 }
 stamp=now
 requestAnimationFrame(tick)
}
async function ready(){
 await Promise.all(ids.map(async k=>{
   const img=new Image();img.src='data:image/png;base64,'+BOOK.strips[k];await img.decode()
   strips[k]=img
 }))
 ids.forEach((k,n)=>{
   const s=states[k],btn=document.createElement('button')
   btn.title=(n+1)+' · '+s.label
   btn.dataset.action=k
   btn.className='state'
   const img=cell(k,[1,4,2,2,0,2,2,3,3][n]);img.className='thumb';btn.append(img)
   btn.insertAdjacentHTML('beforeend','<span><strong>'+s.label+'</strong><small>'+s.ms.length+' 帧 · '+(span(k)/1000).toFixed(2)+' s</small></span><b>'+(n+1)+'</b>')
   btn.onclick=()=>select(k);buttons[k]=btn;$('list').append(btn)
 })
 $('smooth').disabled=true
 size();change(ids.includes(location.hash.slice(1))?location.hash.slice(1):id);play(playing);requestAnimationFrame(tick)
 await Promise.all(Object.keys(BOOK.refs).map(async k=>{
  const img=new Image();img.src='data:image/png;base64,'+BOOK.refs[k]
  await img.decode();keys[k]=img
 }))
 try{
   const binary=atob(BOOK.raw),packed=new Uint8Array(binary.length)
   for(let i=0;i<packed.length;i++)packed[i]=binary.charCodeAt(i)
   const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))
   const data=new Uint8Array(await new Response(stream).arrayBuffer())
   let n=0
   const textures=BOOK.model.layers.map(l=>{
     const len=4*l.width*l.height,part=data.subarray(n,n+len);n+=len
     return part
   })
   const extra={book:BOOK.book,textures:{}}
   for(let [k,a] of Object.entries(BOOK.book))extra.textures[k]=a.parts.map(l=>{
     const len=4*l.width*l.height,part=data.subarray(n,n+len);n+=len;return part
   })
   if(data.length!==n)throw Error('图层长度不匹配')
   engine=StageAnimations.instantiate(BOOK.model,textures,BOOK.conf,extra)
   $('smooth').disabled=false;stamp=performance.now();draw()
 }catch(err){console.warn(err);$('smooth').title='当前浏览器无法解压骨骼素材，请使用新版浏览器。'}
}
function setMode(m){
 const p=phase();mode=m;point(p)
 pressed($('step'),m==='step');pressed($('smooth'),m==='smooth')
 previous=-1;updateInfo();draw()
}
$('anchor').onclick=()=>seek(approved(id))
$('step').onclick=()=>setMode('step')
$('smooth').onclick=()=>setMode('smooth')
$('actual').onclick=()=>{
 actual=!actual;pressed($('actual'),actual)
 $('actual').querySelector('span').textContent=actual?'放大':'原尺寸'
 size();updateInfo();draw()
}
for(const b of document.querySelectorAll('.swatch'))b.onclick=()=>{
 stage.dataset.bg=b.dataset.swatch
 for(const e of document.querySelectorAll('.swatch'))pressed(e,e===b)
}
$('tour').onclick=()=>{tour(!auto);once=false;if(auto){move(0);play(true)}}
$('play').onclick=()=>play(!playing)
$('prev').onclick=()=>seek(previous-1)
$('next').onclick=()=>seek(previous+1)
$('progress').oninput=e=>{play(false);tour(false);once=false;t=Number(e.target.value);draw()}
document.addEventListener('keydown',e=>{
 if(e.target.matches('input,select')||e.metaKey||e.ctrlKey||e.altKey)return
 if(e.key===' '){e.preventDefault();play(!playing)}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(previous+(e.key==='ArrowRight'?1:-1))}
 if(/^[1-9]$/.test(e.key))select(ids[+e.key-1])
})
sprite.addEventListener('pointerdown',e=>{
 if(e.button!==0||drag)return
 drag={x:e.clientX,start:e.clientX,dx:offset,pointer:e.pointerId,moved:false}
 sprite.setPointerCapture(e.pointerId)
})
sprite.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pointer)return
 const delta=e.clientX-drag.x
 if(Math.abs(delta)<3)return
 drag.moved=true
 const flying=delta>0?'running-right':'running-left'
 tour(false);once=false
 if(id!==flying)change(flying)
 if(!playing)play(true)
 drag.x=e.clientX;move(drag.dx+e.clientX-drag.start)
})
function release(e){
 if(!drag||drag.pointer!==e.pointerId)return
 const moved=drag.moved;drag=null
 if(moved){change('idle');play(true)}
}
for(const e of ['pointerup','pointercancel','lostpointercapture'])sprite.addEventListener(e,release)
sprite.ondblclick=()=>{tour(false);change('jumping');once=true;play(true)}
window.addEventListener('resize',size)
document.addEventListener('visibilitychange',()=>{stamp=performance.now()})
ready().catch(e=>{$('gesture').textContent='载入失败，请用浏览器重新打开。';console.error(e)})
