/* Build local previews from the exact final sheet. No browser fetches. */
'use strict'
const fs=require('fs'),path=require('path'),zlib=require('zlib'),assert=require('assert/strict')
const D=path.dirname(__dirname),S=path.join(D,'../motion'),R=path.join(D,'../assembly')
const req2=require('node:module').createRequire(path.join(S,'source/build.cjs'))
const {PNG}=req2('pngjs'),{png,strip,apng,gif,readScene,exportHTML,hash}=req2('./build.cjs')
const {labels}=require('./look.js').LookRig
const read=(dir,name)=>fs.readFileSync(path.join(dir,name))
const src=(file,dir=D)=>read(dir,'source/'+file).toString('utf8')
const save=(dir,name,data)=>{const f=path.join(dir,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data)}
function frame(atlas,row,col){
 const dst=new PNG({width:192,height:208})
 PNG.bitblt(atlas,dst,col*192,row*208,192,208,0,0)
 return dst
}
// Keep offline pages compact. Only these display copies are resampled.
// Native mode and downloads always use the atlas cell, including its alpha.
function displayCopy(id){
 const {createCanvas,ImageData}=req2('@napi-rs/canvas')
 const {width,height,data}=PNG.sync.read(read(D,'master/'+id+'.png'))
 const master=createCanvas(width,height)
 master.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),width,height),0,0)
 const preview=createCanvas(864,936),ctx=preview.getContext('2d')
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(master,0,0,preview.width,preview.height)
 return preview.toBuffer('image/png').toString('base64')
}
function visual(){
 const data=read(R,'spritesheet.png'),atlas=PNG.sync.read(data)
 assert(atlas.width===1536&&atlas.height===2288)
 const meta=JSON.parse(read(R,'qa/integrity.json'))
 assert.equal(hash({data}),meta.sha256,'重新验证图集后才能导出预览')
 const assets={hd:[],frames:{},idle:read(S,'keyframes/neutral.png').toString('base64')}
 const list=labels.map((id,i)=>{
   const im=frame(atlas,9+(i>>3),i%8)
   assert.equal(hash(im),meta.look[i].rgba_sha256)
   let bin=png(im)
   save(D,'export/'+id+'.png',bin)
   assets.frames[id]=bin.toString('base64')
   assets.hd.push(displayCopy(id))
   return im
 })
 assets.frames.neutral=read(S,'neutral.png').toString('base64')
 const delays=list.map(()=>190)
 const anim=apng(list,delays)
 save(D,'preview/环视.png',anim);save(D,'preview/环视.gif',gif(list,delays))
 const cardinal=list.filter((im,i)=>i%4===0)
 save(D,'preview/cardinal.png',png(strip(cardinal)))
 cardinal.forEach((im,i)=>save(D,'cardinal/'+labels[4*i]+'.png',png(im)))
 save(D,'strips/registered-10.png',png(strip(list.slice(8))))
 assets.spin=anim.toString('base64')
 return {assets,atlas:data}
}
function prepare(view,assets,full){
 const orbit=view.match(/<svg class="orbit"[\s\S]*?<\/svg>/)[0]
 const pane=src('controls.html').replace('<!--ORBIT-->',()=>orbit)
 const navigation='<nav id="switchView" aria-label="工作台"><button id="navLook" aria-pressed="true"><svg viewBox="0 0 24 24"><path d="m4 3 6 18 3-8 8-3-17-7ZM14 14l6 6"/></svg>鼠标跟随<i>16</i></button><button id="navMoves" aria-pressed="false"><svg viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="16" rx="4"/><path d="m10 9 5 3-5 3z"/></svg>动作预览<i>09</i></button></nav>'
 const icon='<svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>'
 const links=full?navigation+'<div class="actions"><a class="btn filled" id="fullSheet" download="spritesheet.png">'+icon+'完整图集</a></div>':'<div class="actions"><a class="btn filled" id="exportSpin" download="Columbina-look.png">'+icon+'环视动图</a></div>'
 const oldLinks=view.match(/<div class="actions">([\s\S]*?)<\/div><\/header>/)[1]
 const html=view.replace('<title>哥伦比娅 · 九组动作工作台</title>','<title>哥伦比娅 · '+(full?'桌宠工作台':'鼠标跟随')+'</title>')
   .replace('</style>',()=>src('controls.css')+'\n</style>')
   .replace('<body>',full?'<body id="joined">':'<body>')
   .replace('<small>九组动作工作台</small>','<small id="sectionLabel">'+(full?'鼠标跟随':'鼠标跟随工作台')+'</small>')
   .replace(/<div class="actions">[\s\S]*?<\/div><\/header>/,()=>links+'</header>\n'+pane+(full?'\n<div id="actionsPane" hidden>':''))
 const pre=html.slice(0,html.indexOf('<div class="layout">',html.indexOf('</header>')+1))
 const blend='\n<script>'+src('look.js')+'</script>\n<script>const TRACK='+JSON.stringify(assets)+'</script>\n<script>'+src('workbench.js')+'</script>\n'
 if(!full){
   return pre.slice(0,pre.indexOf('<div id="lookPane">'))+pane+'</main>\n<script>'+src('geometry.js',S)+'</script>'+blend+'</body></html>\n'
 }
 const body=html.replace('</main>','</div>\n</main>').replace('<span class="subtle" id="help">',()=>oldLinks+'<span class="subtle" id="help">')
   .replace('if(playing&&!document.hidden){',"if(playing&&!document.hidden&&!$('actionsPane').hidden){")
   .replace('if(e.target.matches(\'input,select\')',"if($('actionsPane').hidden||e.target.matches('input,select')")
   .replaceAll("document.querySelectorAll('.swatch')","document.querySelectorAll('#stage .swatch')")
   .replace("<script>'use strict'",()=>blend+"<script>'use strict'")
 assert(body.includes('const TRACK=')&&body.includes('const BOOK='))
 return body
}
function build(full=false){
 const {assets,atlas}=visual()
 const raw=arr=>zlib.deflateSync(Buffer.concat(arr),{level:7}).toString('base64')
 if(!full){
   let html=prepare(src('view.html',S),assets,false)
   save(D,'Columbina-Stage3.html',html)
   console.log('Stage 3',Buffer.byteLength(html))
 }else{
   const {model,images,extra}=readScene()
   const view=exportHTML({model,book:extra.book,raw:raw([...images,...Object.values(extra.textures).flat()])})
   let html=prepare(view,{...assets,atlas:atlas.toString('base64')},true)
   save(R,'Columbina.html',html)
   console.log('Final',Buffer.byteLength(html))
 }
}
module.exports={build,frame}
if(require.main===module)build(process.argv.includes('--full'))
