/* 独立工程。原始分层在 layers/base，验收图在 refs。Node.js 22.2+ */
'use strict'
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const crypto=require('node:crypto'),assert=require('node:assert/strict')
const {PNG}=require('pngjs'),{GIFEncoder,quantize}=require('gifenc')
const {StageAnimations}=require('./animations.js')
const {StageTwo}=require('./perform.js').PerformanceRig
const root=path.dirname(__dirname),file=(...s)=>path.join(root,...s)
const read=f=>fs.readFileSync(file(f),'utf8')
const conf=JSON.parse(read('motion.json'))
const poses=['waving','failed','running','review']
const output=new Map()
const png=im=>PNG.sync.write({...im,data:Buffer.from(im.data),deflateLevel:9})
const hash=im=>crypto.createHash('sha256').update(im.data).digest('hex')
function strip(cells){
 const {width:w,height:h}=cells[0],line=new PNG({width:w*cells.length,height:h})
 cells.forEach((c,i)=>PNG.bitblt({...c,data:Buffer.from(c.data)},line,0,0,w,h,w*i,0))
 return line
}
function apng(cells,durations){
 const {width:w,height:h}=cells[0]
 const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
 const block=(label,buf=Buffer.alloc(0))=>{
    const data=Buffer.concat([Buffer.from(label),buf])
    return Buffer.concat([u32(buf.length),data,u32(zlib.crc32(data))])
 }
 const header=Buffer.concat([u32(w),u32(h),Buffer.from([8,6,0,0,0])])
 const parts=[Buffer.from('89504e470d0a1a0a','hex'),block('IHDR',header),block('acTL',Buffer.concat([u32(cells.length),u32(0)]))]
 let seq=0
 cells.forEach((im,i)=>{
   const ctl=Buffer.alloc(26)
   ctl.writeUInt32BE(seq++,0);ctl.writeUInt32BE(w,4);ctl.writeUInt32BE(h,8)
   ctl.writeUInt16BE(durations[i],20);ctl.writeUInt16BE(1000,22)
   parts.push(block('fcTL',ctl))
   const rows=Buffer.alloc((1+4*w)*h)
   for(let y=0;y<h;y++)rows.set(im.data.subarray(y*w*4,(y+1)*w*4),1+y*(1+4*w))
   const payload=zlib.deflateSync(rows,{level:8})
   parts.push(i?block('fdAT',Buffer.concat([u32(seq++),payload])):block('IDAT',payload))
 })
 return Buffer.concat([...parts,block('IEND')])
}
// 固定之前的全局色表，增加发束不会导致整帧重新量化。
function paletteFor(key){
 const table=require('./gif-palettes.json')[key]
 if(!table)return null
 const rgb=Buffer.from(table,'base64')
 assert.equal(rgb.length,768)
 return Array.from({length:256},(_,i)=>Array.from(rgb.subarray(3*i,3*i+3)))
}
function gif(cells,durations,key){
 const {width:w,height:h}=cells[0]
 const samples=Buffer.alloc(w*h*4*cells.length)
 let len=0
 for(const {data} of cells)for(let i=0;i<data.length;i+=4)if(data[i+3]>=128){
   samples[len++]=data[i];samples[len++]=data[i+1];samples[len++]=data[i+2];samples[len++]=255
 }
 const palette=paletteFor(key)||[[0,0,0],...quantize(samples.subarray(0,len),255,{format:'rgb565'})]
 const enc=GIFEncoder(),lut=new Map()
 cells.forEach(({data},i)=>{
  const indices=new Uint8Array(w*h)
  for(let p=0;p<data.length;p+=4){
   if(data[p+3]<128)continue
   const key=data[p]*65536+data[p+1]*256+data[p+2]
   if(!lut.has(key)){
    let best=Infinity,idx=1
    for(let k=1;k<palette.length;k++){
     const c=palette[k],d=(c[0]-data[p])**2+(c[1]-data[p+1])**2+(c[2]-data[p+2])**2
     if(d<best){best=d;idx=k}
    }
    lut.set(key,idx)
   }
   indices[p/4]=lut.get(key)
  }
  enc.writeFrame(indices,w,h,{palette:i?undefined:palette,transparent:true,transparentIndex:0,delay:durations[i],repeat:0,dispose:2})
 })
 enc.finish();return Buffer.from(enc.bytes())
}
// 第 3 帧保留原画的姿势和透明度。图集和高清工作台都用相同的眼白、虹膜分层更新视线。
function posePNG(id){
 const source=fs.readFileSync(file('refs',id+'.png'))
 const state=conf.states[id]
 if(id!=='review'||state.keys.glance[state.anchor]===0)return source
 const parts=JSON.parse(read('layers/parts.json'))[id].parts.filter(l=>/^(white|iris)[LR]$/.test(l.id))
 assert.deepEqual(parts.map(l=>l.id),['whiteL','whiteR','irisL','irisR'],'摘眼罩的眼部图层或顺序有误')
 const eyes=new StageTwo({[id]:{parts}},{[id]:parts.map(l=>decode(id,l))},conf.states)
 const base=PNG.sync.read(source),overlay=eyes.render(id,state.anchor,base.width).data
 for(let i=0;i<overlay.length;i+=4){
   const a=overlay[i+3]/255
   if(!a)continue
   for(let c=i;c<i+3;c++)base.data[c]=Math.round(base.data[c]*(1-a)+overlay[c]*a)
 }
 return png(base)
}
function exportHTML(scene){
 const template=read('source/view.html')
 const scripts=read('source/idle.js').replace('scope.ColumbinaRig=','scope.IdleRig=')+';\n'+
   read('source/sway.js').replace('scope.ColumbinaRig=','scope.SwayRig=')+';\n'+
   ['geometry.js','flight.js','perform.js','braid.js','animations.js'].map(n=>read('source/'+n)).join(';\n')
 const assets={...scene,conf,strips:{},clips:{},refs:{},frames:{}}
 for(const k of poses){
   const name='keyframes/'+k+'.png'
   assets.refs[k]=(output.get(name)||fs.readFileSync(file(name))).toString('base64')
 }
 for(const id of Object.keys(conf.states)){
   assets.frames[id]=conf.states[id].ms.map((_,i)=>{
     const p='frames/'+id+'/0'+i+'.png'
     return (output.get(p)||fs.readFileSync(file(p))).toString('base64')
   })
   for(const [k,p] of [['strips','strips/'+id+'.png'],['clips','preview/'+id+'.png']]){
     assets[k][id]=(output.get(p)||fs.readFileSync(file(p))).toString('base64')
   }
 }
 return template.replace('/*RIGS*/',()=>scripts).replace('/*PLAYER*/',()=>read('source/player.js')).replace('/*ASSETS*/null',()=>JSON.stringify(assets))
}
function decode(folder,l){
 const src=fs.readFileSync(file('layers',folder,l.file||l.id+'.png'))
 const p=PNG.sync.read(src)
 assert(p.width===l.width&&p.height===l.height,folder+'/'+l.id+' 尺寸错误')
 return p.data
}
function readScene(){
 const model=JSON.parse(read('layers/base.json')),book=JSON.parse(read('layers/parts.json'))
 const images=model.layers.map(l=>decode('base',l))
 const textures={},refs={}
 for(let [k,a] of Object.entries(book)){
   textures[k]=a.parts.map(l=>decode(k,l))
   const im=PNG.sync.read(posePNG(k))
   refs[k]={width:im.width,height:im.height,data:new Uint8ClampedArray(im.data)}
 }
 return {images,model,extra:{textures,book,refs}}
}
function validateMesh(part,info){
 const {vertices:v,tri}=part
 for(let j=0;j<tri.length;j+=3){
    const a=4*tri[j],b=4*tri[j+1],c=4*tri[j+2]
    const area=z=>(v[b+z]-v[a+z])*(v[c+z+1]-v[a+z+1])-(v[b+z+1]-v[a+z+1])*(v[c+z]-v[a+z])
    const ratio=area(0)/area(2)
    assert(ratio>0,part.info.id+' 存在翻折网格')
    info.min=Math.min(info.min,ratio);info.max=Math.max(info.max,ratio)
 }
}
function build(){
 const {images,model,extra}=readScene()
 const api=StageAnimations.instantiate(model,images,conf,extra)
 const scene={model,book:extra.book}
 if(!process.argv.includes('--frames'))scene.raw=zlib.deflateSync(Buffer.concat([...images,...Object.values(extra.textures).flat()]),{level:7}).toString('base64')
 const only=process.argv.includes('--viewer')
 const clips={},metrics={},stage=process.env.STAGE_RENDERS
 if(stage)fs.mkdirSync(stage,{recursive:true})
 if(!only){
  for(const [id,s] of Object.entries(conf.states)){
   const info={min:Infinity,max:0},closeups=[]
   const frames=s.ms.map((ms,i)=>{
     const hd=api.render(id,i,1344,part=>validateMesh(part,info)),cell=api.cell(hd)
     if(i===s.anchor||id==='idle'&&i===0){
       const key=id==='idle'?'neutral':id
       const base=api.base(id,i)
       const input=id==='idle'?PNG.sync.read(fs.readFileSync(file('refs/neutral.png'))):extra.refs[id]
       assert.equal(hash(base),hash(input),key+' 原姿势发生变动')
       output.set('keyframes/'+key+'.png',png(hd))
     }
     if(id==='review'){
       const detail=new PNG({width:480,height:336})
       PNG.bitblt({...hd,data:Buffer.from(hd.data)},detail,662,499,detail.width,detail.height,0,0)
       closeups.push(detail)
     }
     if(stage)fs.writeFileSync(path.join(stage,id+'-'+i+'.png'),png(hd))
     output.set('frames/'+id+'/'+String(i).padStart(2,'0')+'.png',png(cell))
     return cell
   })
   assert(new Set(frames.map(hash)).size===frames.length,id+' 的动作包含重复姿态')
   assert(!frames.some(f=>f.data.some((v,k)=>k%4===3&&v>0&&((k>>2)%192<3||(k>>2)%192>=189||k<192*4*3||k>=192*4*205))),id+' 边距过小')
   if(s.mirror)assert.deepEqual(frames.map(hash),clips[s.mirror].map(f=>hash(StageAnimations.mirror(f))))
   clips[id]=frames
   const ms=s.ms.reduce((a,b)=>a+b,0)
   output.set('strips/'+id+'.png',png(strip(frames)))
   output.set('preview/'+id+'.png',apng(frames,s.ms))
   output.set('preview/'+id+'.gif',gif(frames,s.ms,id))
   if(closeups.length){
     output.set('preview/摘眼罩特写.png',apng(closeups,s.ms))
     output.set('preview/摘眼罩特写.gif',gif(closeups,s.ms,'摘眼罩特写'))
   }
   metrics[id]={row:s.row,frames:frames.length,ms,...(s.anchor!=null?{approvedFrame:s.anchor,approvedPixelMatch:hash(frames[s.anchor])===hash(api.cell(PNG.sync.read(output.get('keyframes/'+id+'.png')))),layers:extra.book[id].parts.length}:{}),...(info.max>0?{meshAreaRange:[info.min,info.max]}:{})}
   console.log(id,frames.length+' 帧',ms+' ms')
  }
  const rest=clips.idle[0]
  assert.equal(hash(rest),hash(clips.jumping.at(-1)),'落座姿势与待机不符')
  assert.equal(hash(rest),hash(api.cell(PNG.sync.read(output.get('keyframes/neutral.png')))),'与 A2.3 静止姿势不符')
  output.set('neutral.png',png(rest))
  const seq=['idle','jumping','idle']
  const cells=seq.flatMap(k=>clips[k]),ms=seq.flatMap(k=>conf.states[k].ms)
  output.set('preview/idle-jump-idle.png',apng(cells,ms))
  output.set('preview/idle-jump-idle.gif',gif(cells,ms,'idle-jump-idle'))
  output.set('qa/metrics.json',JSON.stringify(metrics,null,2)+'\n')
 }
 if(!process.argv.includes('--frames'))output.set('Columbina-Stage2.html',exportHTML(scene))
 for(const [p,data] of output) {
   const fn=file(p)
   fs.mkdirSync(path.dirname(fn),{recursive:true})
   if(!fs.existsSync(fn)||!fs.readFileSync(fn).equals(Buffer.from(data)))fs.writeFileSync(fn,data)
 }
}
module.exports={validateMesh,readScene,apng,gif,paletteFor,png,strip,exportHTML,conf,hash,build}
if(require.main===module)build()
