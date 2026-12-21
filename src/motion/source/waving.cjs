const {at,sat,pathMask,grow,extract,blend,fill,blur,shape,copy,W,N}=require('./parts.cjs')
const {original,lips}=require('./under.cjs')
module.exports=function(a){
 lips(a,[914,733,997,794],[953,758])
 const arm=pathMask('M 1047 850 Q 1058 819 1064 795 C 1061 781 1055 762 1057 755 C 1059 746 1066 744 1076 750 C 1086 716 1107 720 1107 733 C 1116 725 1128 730 1129 742 C 1141 741 1146 752 1140 761 C 1154 763 1154 779 1139 792 L1118 812 C1111 838 1102 868 1095 888 Q1086 908 1066 913 L1047 890 Q 1037 873 1047 850 Z')
 const cuff=pathMask('M1002 879 Q990 853 1006 842 Q1020 818 1044 837 L1049 843 Q1072 845 1049 858 Q1052 885 1063 903 L1082 934 1086 964 L1021 970 Z',1)
 const palm=extract(a.base,arm),src=original('waving')
 // Right edge of the sleeve crosses behind the wrist. Preserve the flower above it.
 for(let y=841;y<914;y++)for(let x=1041;x<1070;x++){
   let p=4*at(x,y)
   if(!palm.data[p+3])continue
   const edge=1050+.30*Math.max(0,y-871)
   let z=4*at(Math.round(Math.max(edge+5,y<862?1065:edge+5)),y)
   if(x<edge+5||x<1065&&y<862){
     for(let c=0;c<3;c++)palm.data[p+c]=palm.data[z+c]
     
     const r=1051-.236*(y-840)+.006*(y-840)**2
     let opacity=sat((x-r+1.5)*.6),shadow=sat((r+3-x)*.5)
     for(let c=0;c<3;c++)palm.data[p+c]=Math.round(palm.data[p+c]*(1-shadow)+[72,36,37][c]*shadow)
     palm.data[p+3]=Math.round(palm.data[p+3]*opacity)
   }
 }
 a.add('sleeve','右肩前襟 · 羽饰与宝石',43,extract(a.base,cuff),[1030,851],{step:6})
 a.add('wave','右前臂 · 腕带与掌心',40,palm,[1060,885],{step:4})
 const area=grow(arm,5,2)
 let cloth=new Float32Array(N),hair=new Float32Array(N)
 for(let n=0;n<N;n++)if(area[n]){
  let x=n%W,y=n/W|0,edge=843+.62*(x-1047)
  hair[n]=area[n]*Math.max(0,Math.min(1,(edge-y+3)/6))
  cloth[n]=area[n]*Math.max(0,Math.min(1,(y-edge+4)/6))
 }
 // Extend the satin into the arm socket.
 fill(a.base,cloth,{rounds:220})
 let top=pathMask('M1051 731 L1080 716 L1153 732 L1163 785 L1127 811 L1102 862 L1048 843 Z',9)
 for(let i=0;i<N;i++)hair[i]=Math.max(hair[i],top[i]*sat((841-i/W)/28))
 blend(a.base,src,hair)
}
