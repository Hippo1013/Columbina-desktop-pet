const {get,path,root,W,H,N,at,sat,limit,blank,copy,pathMask,shape,blur,grow,extract,blend,knockout,fill}=require('./parts.cjs')
const {original}=require('./under.cjs')
module.exports=function(a){
 require('./eyes.cjs')(a)
 let src=original('review')
 const pinch=pathMask('M756 870 C763 850 764 823 782 801 C804 778 837 784 848 816 Q848 831 827 817 Q826 825 819 827 Q818 835 811 840 Q811 851 807 855 L796 863 L791 883 Q788 895 778 896 L765 885 Z')
 const lace=pathMask('M827 814 L843 820 Q847 846 858 869 L852 886 L855 915 L866 927 L850 960 L863 987 Q844 1023 844 1059 L791 1018 L792 994 L777 970 Q800 916 804 878 L800 869Z')
 const cuff=pathMask('M747 884 L746 871 Q742 856 761 849 L765 839 L791 842 L793 864 Q804 868 797 894 L787 931 Q780 954 789 976 Q786 982 771 965 Q768 1001 727 1021 Q698 1037 689 1029 Q708 996 716 967 L710 967 L717 950 L694 961 Q706 939 716 927 L702 927 L722 909 Q724 895 736 891 Q739 884 747 884 Z')
 let hand=extract(a.source,pinch),veil=extract(a.source,lace),sleeve=extract(a.source,cuff)
 // Reproject the original lap, ribbon and shoulder behind the raised arm. Coordinates
 // are matched at the jaw, hair tie, collar, bust, left shoulder and skirt seam.
 const points=[
 [667,865,26,13],[692,799,32,11],[754,850,33,14],[724,889,24,15],
 [773,756,33,7],[826,748,30,4],[790,776,29,6],[817,795,20,4],[845,808,9,2],[865,817,5,-1],
 [872,846,-1,0],[859,858,0,0],[894,896,-2,2],[902,960,0,0],[876,996,1,0],
 [677,992,24,14],[665,1048,17,5],[692,1087,18,-1],[745,1104,15,-3],[826,1087,4,-8],
 [854,1060,0,-4],[824,983,9,8],[763,958,15,3],[790,918,18,9],[795,881,15,8],
 [753,1046,13,-3],[800,1034,9,-6],[860,923,1,3]
 ]
 const zone=pathMask('M781 775 Q809 765 856 795 L880 828 L883 915 L875 990 L851 1068 L789 1046 L755 1028 L692 1034 L679 1027 L684 946 L704 912 L732 895 L711 839Z',3)
 let bg=copy(a.base)
 for(let y=760;y<1098;y++)for(let x=652;x<902;x++){
   const i=at(x,y),p=4*i
   if(!zone[i])continue
   let tx=0,ty=0,total=0
   for(let [qx,qy,dx,dy] of points){
     const weight=1/(49+(qx-x)**2+(qy-y)**2)**1.65
     tx+=dx*weight;ty+=dy*weight;total+=weight
   }
   let u=x+tx/total,v=y+ty/total
   let n=4*at(Math.floor(u),Math.floor(v)),e=u%1,f=v%1,g=src.data
   for(let c=0;c<3;c++){
    const j=n+c
    bg.data[p+c]=Math.round((g[j]*(1-e)+g[j+4]*e)*(1-f)+(g[j+4*W]*(1-e)+g[j+4*W+4]*e)*f)
   }
 }
 for(let y=940;y<1099;y++)for(let x=645;x<885;x++){
    const n=at(x,y)
    let w=sat((x-781)/15)*sat((851-x)/9)*sat((1068-y)/13)
    zone[n]*=Math.max(w,sat((1009-y)/38))
   }
   blend(a.base,bg,zone)
 // The exposed inner forearm uses the original wrist wrapping and arm contour from 01.
 const wave=get(path.join(root,'refs','waving.png')),arm=blank(),frill=blank()
 for(let y=888;y<=1012;y++)for(let x=734;x<826;x++){
    let fx=(y-888)/124,mid=775+21*fx
    let rx=x-mid,m=sat(20+9*fx-Math.abs(rx))*sat((1012-y)/14)
    if(!m)continue
    let h=812+fx*71,atX=1116-.282*(h-812)
    let col=atX-1.8+(rx-20-9*fx)*.86
    let i=4*at(x,y),q=4*at(Math.round(col),Math.round(h))
    for(let c=0;c<3;c++)arm.data[i+c]=Math.round(wave.data[q+c]*(.9+.10*sat((y-889)/52))*(.57+.43*sat((20+9*fx-rx)/2.7)))
    arm.data[i+3]=Math.round(m*255)
 }
 // Use the contour of the plume below the cuff to cover the inner sleeve across the elbow.
 const fold=pathMask('M737 928 Q763 939 789 922 C803 981 763 1045 709 1060 Q720 1032 714 1025 Q682 1036 686 1026 Q723 975 737 928Z')
 for(let y=922;y<1062;y++)for(let x=681;x<810;x++){
   const i=at(x,y),p=4*i
   if(!fold[i])continue
   const q=4*at(Math.round(681+(x-681)*.76),Math.round(1008+(y-922)*.83))
   for(let c=0;c<3;c++)frill.data[p+c]=a.source.data[q+c]
   frill.data[p+3]=Math.round(255*fold[i])
 }
 a.add('elbow','左前臂 · 腕带与袖内连接',29,arm,[775,897],{step:5})
 a.add('drape','左袖 · 外侧长羽',33,frill,[765,933],{step:6})
 a.add('gauntlet','左臂 · 羽袖与宝石',35,sleeve,[775,885],{step:6})
 a.add('lace','眼罩 · 手持垂纱',40,veil,[833,817],{step:5})
 a.add('pinch','左手 · 捏住眼罩',45,hand,[833,817],{step:4})
}
