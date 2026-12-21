const {W,H,N,at,sat,limit,blank,copy,pathMask,shape,blur,grow,extract,blend,knockout,fill}=require('./parts.cjs')
const {original,lips}=require('./under.cjs')
function line(x,y,ax,ay,bx,by,r){
 let t=sat(((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2))
 return sat(r+.75-Math.hypot(x-ax-(bx-ax)*t,y-ay-(by-ay)*t))
}
module.exports=function(a){
 lips(a,[950,729,1001,780],[976,749])
 const base=a.base,src=original('running')
 const left=pathMask('M865 962 C865 931 858 896 877 878 L941 814 C967 785 992 783 1012 797 C1028 811 1024 843 1001 850 L1000 839 Q986 857 964 859 L928 916 C914 937 891 955 865 962Z')
 const cord=pathMask('M983 853 Q996 846 1001 834 L1002 893 L992 902 L983 895Z')
 const tri=shape([918,880,1065,1017],(x,y)=>{
  x+=.5;y+=.5
  return Math.max(line(x,y,985.9,897,940,974.5,8.85),line(x,y,999.5,897,1040.6,974.3,8.9),
   line(x,y,938.4,998.35,1044.4,998.35,9.03),line(x,y,1045,996,1045,985,8.45))
 })
 const fist=pathMask('M1116 885 C1122 862 1146 857 1167 864 C1189 871 1199 893 1194 906 C1190 930 1157 936 1139 918 L1132 910 C1118 909 1113 901 1116 885Z')
 const fore=pathMask('M1110 932 Q1110 915 1128 898 L1173 925 Q1147 977 1121 993 Q1111 969 1110 932 Z')
 const handle=pathMask('M1109 921 L1126 903 L1134 900 L1140 916 L1121 930 Q1117 924 1109 921 Z')
 const wand=shape([1035,897,1144,994],(x,y,n)=>Math.max(line(x+.5,y+.5,1048.25,981.4,1116,923.4,6.94),handle[n]))
 // Retain the bent corner behind the beater by extending the existing silver highlight.
 let background=copy(base),all=new Float32Array(N)
 const stick=extract(base,wand)
 for(let y=894;y<=914;y++)for(let x=1122;x<=1144;x++){
   let i=at(x,y)
   let m=line(x,y,1122,916,1134,906,7.1)
   if(m&&y<913){
    const a=4*i,r=4*at(1122+Math.round(limit((x-1130)+(y-910)*.8,-6,6)),918)
    for(let c=0;c<3;c++)stick.data[a+c]=base.data[r+c]
    stick.data[a+3]=Math.round(255*m)
   }
 }
 for(let n=0;n<N;n++)all[n]=wand[n]*(1-fist[n])
 const pit=grow(all,1.4,1.9)
 fill(background,pit,{rounds:130})
 const rim=extract(background,tri)
 // Sample across a clean part of the metal tube along the normal of the curved end.
 const arc=[[1037.8,969],[1041.2,975.4],[1044,980.7],[1045.6,984.9],[1046.2,988.6],[1045.6,992.5],[1044.9,994.4]]
 for(let y=965;y<997;y++)for(let x=1026;x<1059;x++){
   let n=at(x,y),u=x+.5,w=y+.5
   if(w<971||u<1034&&w>=987)continue
   let dist=200,side
   for(let l=1;l<arc.length;l++){
    let [a,b]=arc[l-1],[e,f]=arc[l]
    let dx=e-a,dy=f-b,t=sat(((u-a)*dx+(w-b)*dy)/(dx*dx+dy*dy))
    let d=Math.hypot(u-a-dx*t,w-b-dy*t)
    if(d<dist){dist=d;side=Math.sign((u-a)*dy-(w-b)*dx)}
   }
   const bit=sat(9.2-dist),r=limit(1021.9+side*dist*1.24,1010.99,1031.85)
   const sample=4*at(Math.floor(r),938)
   let amt=sat((w-971)/4)*sat((997-w)/5)*sat((u-1033)/3)
   if(w>989)amt*=sat((u-1036)/7)
   for(let c=0;c<4;c++){
    let value=c===3?255*bit:(base.data[sample+c]*(1-r%1)+base.data[sample+c+4]*(r%1))*(1-.18*sat((w-974)/10))
    rim.data[4*n+c]=Math.round(value*amt+rim.data[4*n+c]*(1-amt))
   }
 }
 const strap=extract(base,cord),palm=extract(base,fist),lift=extract(base,left)
 const wrist=extract(background,fore)
 for(let y=897;y<949;y++)for(let x=1108;x<1158;x++){
   const i=at(x,y),n=i*4
   if(!fore[i]||!(pit[i]||fist[i]))continue
   let ref=4*at(Math.min(1157,x+Math.max(0,1147-x)),Math.min(941,Math.max(y+8,934))),d=base.data
   for(let c=0;c<3;c++)wrist.data[n+c]=Math.round(.92*d[ref+c]+.08*wrist.data[n+c])
 }
 // Clear all moving foreground pieces. Restore chin, collar, right hair and clothing separately.
 for(let n=0;n<N;n++)all[n]=Math.max(tri[n],cord[n],wand[n])
 fill(base,grow(all,1.32,1.9),{rounds:174})
 const lower=new Float32Array(N),upper=new Float32Array(N),fg=grow(left,2.3,2)
 for(let i=0;i<N;i++)if(fg[i]){
   const x=i%W,y=i/W|0
   const fac=sat((883-y)/36)*sat((x-871)/18)
   lower[i]=fg[i]*sat((y-840)/12)*sat((x-868)/14)
   upper[i]=fg[i]*fac
 }
 fill(base,lower,{rounds:260})
 // The original chin is a few pixels higher. Match its contour at the hand.
 const maskJaw=pathMask('M903 793 Q960 780 995 785 L1039 791 L1024 840 L913 837Z',5)
 for(let y=775;y<858;y++)for(let x=886;x<1065;x++){
   let n=at(x,y),q=4*n
   if(!maskJaw[n])continue
   for(let c=0;c<4;c++)src.data[q+c]=src.data[q+4*W*3+c]
   upper[n]=Math.max(upper[n],maskJaw[n])
 }
 blend(base,src,upper)
 const clear=grow(fist,2,1.7),hidden=grow(fore,2,1.7)
 let cap=pathMask('M1105 910 L1117 898 Q1140 905 1156 941 L1157 995 L1120 1002 L1107 962Z',1)
 const newBG=copy(src)
 // Under the wrist is the open blue cuff. Extend its own fabric only within the silhouette.
 for(let y=902;y<=1001;y++)for(let x=1102;x<1161;x++){
   let i=at(x,y),p=4*i
   if(!cap[i])continue
   const x1=1151.5+(y-978)*.06
   let ref=4*at(Math.min(1154,Math.floor(x+(1002-y)*.059)),1003)
   let alpha=sat((x1+1-x)*.52),d=base.data
   for(let c=0;c<3;c++)newBG.data[p+c]=Math.round(d[ref+c]*cap[i]+newBG.data[p+c]*(1-cap[i]))
   newBG.data[p+3]=Math.round((255*alpha)*cap[i]+newBG.data[p+3]*(1-cap[i]))
 }
 for(let i=0;i<N;i++)clear[i]=Math.max(clear[i],hidden[i])
 blend(base,newBG,clear)
 // Conceal the inner seam beneath the foreground fold of the white sleeve.
 const seam=pathMask('M1084 925 Q1096 910 1116 903 C1105 931 1116 976 1126 1003 L1092 1000Z',1)
 const fabric=extract(background,seam)
 a.add('fold','右袖 · 袖缘',36,fabric,[1101,955],{step:7})
 a.add('tri','三角铁 · 开口与弯角',40,rim,[992.8,896])
 a.add('strap','三角铁 · 吊带',39,strap,[992,840],{step:5})
 a.add('hold','左前臂 · 提起与握持',41,lift,[870,913],{step:5})
 a.add('fore','右前臂 · 缠带',35,wrist,[1115,962],{step:5})
 a.add('wand','敲击棒 · 金属杆与握柄',45,stick,[1148,899])
 a.add('fist','右手 · 握棒',46,palm,[1150,895])
}
