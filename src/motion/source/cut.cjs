'use strict'
const {fs,path,root,W,H,N,at,sat,limit,blank,copy,get,png,mask,shape,grow,pathMask,blur,extract,blend,knockout,fill,bounds,crop,Art}=require('./parts.cjs')
const {plumes}=require('./wings.cjs')
function feature(a,id,label,z,pivot,m,settings={}){
 let sel=grow(m,settings.expand??1,settings.fall??1.3)
 a.add(id,label,z,extract(a.base,sel),pivot,settings.options)
 fill(a.base,sel)
}
function failed(a){
 let d=a.base.data
 for(let [i,x0,x1,px,py] of [['L',858,926,894,680],['R',1017,1076,1045,681]]){
  const sel=shape([x0,665,x1,692],(x,y,n)=>d[4*n+1]<161&&(i==='L'?x>861||y>677:x<1064||y>676))
  feature(a,'brow'+i,(i==='L'?'左':'右')+'眉 · 八字眉峰',33,[px,py],sel,{expand:1.55,fall:1.2})
 }
 const sel=shape([946,827,1002,851],(x,y,n)=>d[4*n+1]<202)
 feature(a,'pout','唇线 · 委屈弧度',36,[973,841],sel,{expand:2,fall:2,options:{step:3}})
}
const ids=['waving','failed','running','review']
const args=process.argv.slice(2),out=path.join(root,'layers','parts.json')
let book=fs.existsSync(out)?JSON.parse(fs.readFileSync(out,'utf8')):{}
for(let id of ids){
 if(args.length&&!args.includes(id))continue
 let a=new Art(id)
 plumes(a)
 if(id==='failed')failed(a)
 else require('./'+id+'.cjs')(a)
 a.add('core','坐姿 · 头胸、长发、缎带、裙摆与双足',10,a.base,[925,1045],{step:12})
 book[id]=a.finish()
 console.log(id,book[id].parts.length)
}
fs.writeFileSync(out,JSON.stringify(book,null,2)+'\n')
