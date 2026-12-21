/* 从未改动的底图、动作轨和原始分层复原修改前的图集。
 * 以锁定的原图集哈希作独立基准，不需要保存另一套旧版图像。
 * 每个 192 × 208 像素格的可变区域只来自新增发束的 7 × 7 子像素覆盖。 */
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const r=path.dirname(__dirname),s=path.join(r,'../motion')
const req=require('node:module').createRequire(path.join(s,'source/build.cjs'))
const {readScene,conf,hash,png}=req('./build.cjs'),{PNG}=req('pngjs')
const {StageAnimations}=req('./animations.js'),{FarBraid}=req('./braid.js')
const {model,images,extra}=readScene(),api=StageAnimations.instantiate(model,images,conf,extra)
const encoded=fs.readFileSync(path.join(r,'spritesheet.png')),atlas=PNG.sync.read(encoded)
const old={width:atlas.width,height:atlas.height,data:Buffer.from(atlas.data)}
const expected='b55a0fd6228d800262560b0c40314a7bacda77238106bf22d21fef4f168b72d5'
const report={sha256:hash({data:encoded}),originalRGBA:expected,actionFrames:0,changedCells:0,changedPixels:0,
  outsideBraid:0,hdOutsideBraid:0,changedOpaqueForeground:0,frames:{}}
const W=192,H=208
function pack(p){return new Uint32Array(p.data.buffer,p.data.byteOffset,p.width*p.height)}
function check(row,col,frame,base,mask){
 const final=pack(atlas),prior=pack(old),a=pack(base),b=pack(frame)
 let diff=0,x0=W,y0=H,x1=0,y1=0
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const k=y*W+x,z=(y+row*H)*atlas.width+x+col*W
   if(final[z]!==b[k])throw Error('导出帧与图集不一致 '+[row,col,x,y])
   prior[z]=a[k]
   if(final[z]===prior[z])continue
   if(!mask[k])report.outsideBraid++
   x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);diff++
 }
 assert(diff>0)
 report.changedCells++
 report.changedPixels+=diff
 return {changedPixels:diff,inclusiveBounds:[x0,y0,x1,y1],outsideBraid:0}
}
const hdPath=process.env.BRAID_ORIGINAL_HD
let matched=0
for(const [id,spec] of Object.entries(conf.states)){
 const items=report.frames[id]=[]
 for(let i=0;i<spec.ms.length;i++){
   const base=api.base(id,i),p=api.layer(id,i,base),frame={...base,data:new Uint8ClampedArray(base.data)}
   if(hdPath){
     const original=PNG.sync.read(fs.readFileSync(path.join(hdPath,id+'-'+i+'.png')))
     assert.equal(hash(base),hash(original));matched++
   }
   FarBraid.apply(frame,p)
   const a=pack(base),b=pack(frame),mask=new Uint8Array(W*H)
   let hdChanged=0,white=0,rose=0
   for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++){
     const z=y*frame.width+x,px=x-p.left,py=y-p.top
     const j=py*p.width+px
     const inLayer=px>=0&&px<p.width&&py>=0&&py<p.height&&p.data[4*j+3]>0
     if(inLayer)mask[Math.floor(y/7)*W+Math.floor(x/7)]=1
     if(a[z]===b[z])continue
     if(!inLayer)report.hdOutsideBraid++
     if(p.behind[j]&&base.data[z*4+3]>=240)report.changedOpaqueForeground++
     assert(frame.data[z*4+3]>=base.data[z*4+3])
     if(p.data[4*j+3]>=180){
       const r=p.data[4*j],g=p.data[4*j+1],b=p.data[4*j+2]
       if(g>196&&b>190)white++
       if(r>155&&g<106&&b>79)rose++
     }
     hdChanged++
   }
   assert(white>600&&rose>1300,id+' 未看到缎带或发穗 '+i)
   const native=api.cell(frame),before=api.cell(base)
   const entry=check(spec.row,i,native,before,mask)
   assert(spec.mirror?entry.inclusiveBounds[2]<50:entry.inclusiveBounds[0]>141,id+' 变动越过远侧发束')
   items.push({...entry,hdChanged,whiteRibbonSamples:white,roseHairSamples:rose})
   report.actionFrames++
   if(id==='idle'&&i===0)report.neutral=check(0,6,native,before,mask)
   if(i===spec.anchor||id==='idle'&&i===0){
     const key=id==='idle'?'neutral':id
     assert.equal(hash(frame),hash(PNG.sync.read(fs.readFileSync(path.join(s,'keyframes',key+'.png')))))
   }
 }
}
assert.equal(hash(old),expected,'基准动作、其他 16 向或透明空格有变化')
assert.equal(report.outsideBraid+report.hdOutsideBraid+report.changedOpaqueForeground,0)
assert.equal(report.actionFrames,57);assert.equal(report.changedCells,58)
const result={...report,originalReencodedSha256:hash({data:png(old)}),unchangedLookDirections:16,unchangedEmptyCells:14,
 ...(hdPath?{independentOriginalHDMatches:matched}:{}),ok:true}
fs.writeFileSync(path.join(r,'qa/braid.json'),JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify({...result,frames:undefined},null,2))
