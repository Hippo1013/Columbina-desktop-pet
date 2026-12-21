/* 复用原来 32 层中的发色、眼睑、薄纱与唇线，在手臂移开时补上被遮住的部分。 */
const {path,root,fs,get,blank,W,H,N,at,sat,limit,shape,grow,extract,blend,fill}=require('./parts.cjs')
const {Flight}=require('./flight.js').FlightRig
const poses={
 waving:{lean:-1.4,nod:-6.8,spine:-3,wing:.60,fan:.48,pinion:.12,lock:.5},
 failed:{lean:1.6,nod:3.3,spine:41,wing:-1.7,fan:-1.98,pinion:1.25,lock:-.2},
 running:{lean:.85,nod:-2.5,spine:-6,wing:.37,fan:.33,pinion:.08,lock:.27},
 review:{lean:1.95,nod:3.8,spine:8,wing:-.20,fan:-.38,pinion:.3,lock:-.06}
}
let figure
function original(id,opts={}){
 if(!figure){
  const model=require('../layers/base.json')
  figure=new Flight(model,model.layers.map(l=>get(path.join(root,'layers','base',l.file)).data))
 }
 let p=poses[id],keys=Object.fromEntries(Object.keys(require('../motion.json').states.jumping.keys).map(q=>[q,[p[q]||0]]))
 return figure.render({keys},0,opts)
}
function lips(a,box,pivot){
 const sel=shape(box,(x,y,n)=>a.base.data[4*n+1]<203)
 const m=grow(sel,2,2.3)
 a.add('vowel','唇形 · 张嘴',31,extract(a.base,m),pivot,{step:5})
 fill(a.base,m,{rounds:180})
 let [x,y]=a.key==='waving'?[947,755]:[964,757]
 a.add('smile','唇形 · 合口浅笑',30,original(a.key,{solo:'smile'}),[x,y])
}
module.exports={original,lips}
