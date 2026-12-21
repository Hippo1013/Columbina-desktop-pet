/* One generated full drawing per direction. Lock only the small brooch and pendant to 000. */
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const D=path.dirname(__dirname),base=path.resolve(D,'../motion/source/build.cjs')
const req=require('node:module').createRequire(base)
const {PNG}=req('pngjs'),{png,hash,strip}=req(base),{cell}=req('./geometry.js').Geometry
const {labels}=require('./look.js').LookRig
const {attachOrnament}=require('./ornament.cjs')
const cfg=require('./poses.json'),{place,plan}=require('./fit.cjs'),{widenNeck}=require('./neck.cjs')
const file=name=>path.join(D,name)
const save=(name,data)=>{fs.mkdirSync(path.dirname(file(name)),{recursive:true});fs.writeFileSync(file(name),data)}
const json=(name,obj)=>save(name,JSON.stringify(obj,null,2)+'\n')
const read=name=>PNG.sync.read(fs.readFileSync(file(name)))
function original(id){
 const p=cfg.frames[id],input='source/artwork/full/'+id+'.png'
 const encoded=fs.readFileSync(file(input))
 assert.equal(hash({data:encoded}),p.sha256,id+' source file changed')
 const src=PNG.sync.read(encoded)
 assert.equal(src.width,p.width);assert.equal(src.height,p.height)
 assert.equal(src.colorType,6)
 for(let k of [0,src.width-1,src.width*(src.height-1),src.width*src.height-1])assert(src.data[k*4+3]<=16)
 return src
}
function crop(src,x,y,width,height){
 const dst=new PNG({width,height})
 PNG.bitblt(src,dst,x,y,width,height,0,0)
 return dst
}
function renderView(id,source,accessory){
 const hd=place(source,cfg.frames[id])
 return id==='000'?hd:attachOrnament(hd,accessory)
}
function build(kind){
 const seq={cardinal:[0,4,8,12],'row-9':[0,1,2,3,4,5,6,7],'row-10':[8,9,10,11,12,13,14,15]}[kind]
 assert(seq,'Use cardinal, row-9 or row-10')
 const cells=[],record=[]
 const anchor=widenNeck(original('000')),accessory=place(anchor,cfg.frames['000'])
 for(const i of seq){
    const id=labels[i],p=cfg.frames[id],raw=original(id)
    const source=i===0?anchor:raw
    const hd=i===0?accessory:renderView(id,source,accessory),mini=cell(hd)
    if(i===0){
      save('adjusted/000.png',png(source))
      save('preview/颈部对比.png',png(strip([raw,source].map(im=>crop(im,404,358,546,442)))))
    }
    if(kind==='cardinal')save('cardinal/'+id+'.png',png(mini))
    else {
      save('master/'+id+'.png',png(hd))
      save('frames/'+id+'.png',png(mini))
    }
    const meta={id,row:9+Math.floor(i/8),column:i%8,angle:+id,source:'source/artwork/full/'+id+'.png',
      sourceSHA256:p.sha256,neckAdjustment:i===0?5:0,registration:plan(p),bodyOffsetKey:i===0?null:id,
      accessory:'000',masterRGBA:hash(hd),rgba:hash(mini)}
    record.push(meta);cells.push(mini)
 }
 save('strips/'+kind+'.png',png(strip(cells)))
 json('qa/'+kind+'-source.json',record)
 if(kind==='cardinal')save('preview/cardinal.png',png(strip(cells)))
 if(kind==='row-10'){
   const first=JSON.parse(fs.readFileSync(file('qa/row-9-source.json')))
   json('directions.json',{version:4,width:192,height:208,sourceScale:7,origin:'individual full-body illustrations',
          pin:cfg.pin,scale:cfg.scale,bodyOffsets:'source/body-offsets.json',sharedDetail:'brooch and pendant only',directions:[...first,...record]})
 }
}
module.exports={renderView,file,save,json,original,read,strip,png,hash,cell,PNG,req,crop}
if(require.main===module)build(process.argv[2])
