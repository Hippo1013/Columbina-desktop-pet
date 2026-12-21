const {W,H,N}=require('./parts.cjs')
// Only retain the feather connected to its base, including its original antialiased fringe.
function connected(d,threshold=32){
 const done=new Uint8Array(N),stack=new Int32Array(N),adj=[1,-1,W,-W,W+1,W-1,-W+1,-W-1]
 let best=[]
 for(let n=0;n<N;n++){
  if(done[n]||d[4*n+3]<=threshold)continue
  done[n]=1;stack[0]=n
  let m=1
  for(let i=0;i<m;i++){
   for(const j of adj){
    const q=stack[i]+j
    if(!done[q]&&d[4*q+3]>threshold){done[q]=1;stack[m++]=q}
   }
  }
  if(m>best.length)best=stack.slice(0,m)
 }
 done.fill(0)
 for(let n of best){
  done[n]=1
  for(let j of adj)if(d[4*(n+j)+3]<=threshold)done[n+j]=1
 }
 for(let n=0;n<N;n++)if(!done[n])d.fill(0,4*n,4*n+4)
}
module.exports=connected
