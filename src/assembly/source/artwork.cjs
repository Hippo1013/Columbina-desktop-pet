/* 原始立绘尺寸与动作画布不同，装配时只平移新增图层。 */
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const r=path.dirname(__dirname),s=path.join(r,'../motion')
const req=require('node:module').createRequire(path.join(s,'source/build.cjs'))
const {PNG}=req('pngjs'),{readPsd,writePsdBuffer,initializeCanvas}=req('ag-psd')
const {compose,checkComposite}=req('./braid-psd.cjs'),{png,hash}=req('./build.cjs')
const {dims}=req('./geometry.js').Geometry
initializeCanvas(req('@napi-rs/canvas').createCanvas,(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}))
const source=fs.readFileSync(process.argv[2]),base=PNG.sync.read(source)
const {width,height}=base,model=req('../layers/base.json')
assert.equal(width,model.width);assert.equal(height,model.height)
const still=compose('idle',base,dims.left,dims.top).composite
// 原始 PSD 来自 32 层的合成结果，和单独的 PNG 有亚像素与透明度差异。
// 优先使用原始 PSD 的合成预览。缺少早期工程时用已有待机动作底图。
const plane=new PNG({width,height})
PNG.bitblt(PNG.sync.read(fs.readFileSync(path.join(s,'refs/neutral.png'))),plane,dims.left,dims.top,width,height,0,0)
const sourcePSD=process.argv[3]
let original
if(sourcePSD){
  original=readPsd(fs.readFileSync(sourcePSD),{useImageData:true,skipThumbnail:true})
  assert.equal(original.width,width);assert.equal(original.height,height)
  plane.data.set(original.imageData.data)
}
const {front,back,composite}=compose('idle',plane,dims.left,dims.top)
if(original){
  // 从白底预乘的可表示值中选取同一解码色，避免半透明旧像素被再次取整。
  const table=new Uint8ClampedArray(65536),values=new Int16Array(65536).fill(-1)
  for(let alpha=1;alpha<255;alpha++){
    const a=alpha/255
    for(let c=0;c<256;c++){
      const i=alpha*256+c
      table[i]=Math.floor(c*a+255*(1-a))*(1/a)+255*(1-1/a)
      values[alpha*256+table[i]]=c
    }
  }
  const d=composite.data
  for(let i=0;i<d.length;i+=4){
    const a=d[i+3]
    if(!a||a===255||a!==plane.data[i+3])continue
    for(let k=i;k<i+3;k++)if(d[k]===plane.data[k]){
      const c=values[a*256+d[k]]
      assert(c>=0)
      d[k]=c
    }
  }
}
const groups=new Map(),layers=[]
for(const l of model.layers){
 if(!groups.has(l.group))groups.set(l.group,{name:l.group,children:[],opened:true,blendMode:'pass through'})
 const p=PNG.sync.read(fs.readFileSync(path.join(s,'layers/base',l.file)))
 const imageData={width:l.width,height:l.height,data:new Uint8ClampedArray(p.data)}
 groups.get(l.group).children.push({name:l.name,left:l.x,top:l.y,imageData})
 layers.push({id:l.id,sha256:hash(p)})
}
const children=[...back,...groups.values(),...front]
const dir=path.join(r,'artwork'),stem=path.join(dir,'00-待机-A')
fs.mkdirSync(dir,{recursive:true})
const psd=writePsdBuffer({width,height,children,imageData:composite},{noBackground:true,compress:true,generateThumbnail:false})
fs.writeFileSync(stem+'.psd',psd);fs.writeFileSync(stem+'.png',png(still))
const checked=readPsd(psd,{useImageData:true,skipThumbnail:true})
const flat=a=>a.flatMap(l=>l.children||[l])
const inputs=flat(children),outputs=flat(checked.children)
assert.equal(outputs.length,inputs.length)
for(const [i,l] of outputs.entries()){
 assert.equal(l.left,inputs[i].left);assert.equal(l.top,inputs[i].top)
 assert.equal(hash(l.imageData),hash(inputs[i].imageData))
}
checkComposite(checked.imageData,composite)
const result={source:path.basename(process.argv[2]),originalSha256:hash({data:source}),size:[width,height],
 pngSha256:hash({data:fs.readFileSync(stem+'.png')}),psdSha256:hash({data:psd}),groups:groups.size,matchingLayers:layers.length,
 braidLayers:front.length+back.length,psdBase:sourcePSD?path.basename(sourcePSD):'refs/neutral.png',compositeVerified:true,layers}
fs.writeFileSync(path.join(r,'qa/artwork.json'),JSON.stringify(result,null,2)+'\n')
console.log('待机 A',result.size,outputs.length,'层')
