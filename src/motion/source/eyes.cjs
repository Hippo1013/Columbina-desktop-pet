'use strict'
const {W,N,at,sat,limit,blank,copy,pathMask,shape,grow,extract,blend,fill}=require('./parts.cjs')
const {original}=require('./under.cjs')
const face='M762 625 Q788 598 801 562 Q814 599 844 615 Q879 603 911 603 L910 571 L933 604 L996 604 L1005 588 L1004 604 L1044 610 L1063 585 L1059 612 Q1082 615 1097 623 Q1100 652 1084 693 Q1078 716 1079 727 Q1073 740 1056 747 L1064 771 L853 767 L810 753 L825 745 Q783 731 762 625 Z'
function eyes(a){
 let orig=a.source,matte=pathMask(face,.0)
 const specs=[
 {s:'L',name:'左',pivot:[875,689],
  box:[766,631,942,729],
  rim:'M768 660 L806 648 L810 638 L833 639 L862 638 L868 631 L876 636 L902 641 L928 641 L922 650 L939 672 L928 681 Q923 715 906 721 L840 727 L808 711 L787 679 L769 670Z',
  white:'M804 673 Q866 650 926 665 C927 686 922 703 909 715 Q859 723 819 708 Q808 694 804 673Z',


  lid:[890,693],mid:[864,698],
 },
 {s:'R',name:'右',pivot:[1047,689],
  box:[1002,637,1122,729],
  rim:'M1005 680 C1011 655 1031 646 1061 645 L1080 637 L1079 646 Q1098 658 1119 662 Q1108 676 1098 679 L1078 710 L1062 727 L1022 723 Q1010 709 1005 680 Z',
  white:'M1011 674 Q1046 656 1085 673 C1081 691 1074 710 1058 719 Q1036 721 1025 717 Q1012 710 1011 674Z',


  lid:[1083,699],mid:[1052,700]
 }]
 for(let spec of specs){
  let {s,name,pivot,box,rim,white,lid,mid}=spec
  const rimM=pathMask(rim),whiteM=pathMask(white,.0)
  const focus=extract(orig,rimM)
  const sphere=blank(),irisImg=blank()
  // Separate the irises from the whites; the eyelid and lash outline stay in the original plane.
  const [x0,y0,x1,y1]=box
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=at(x,y),p=4*i,d=orig.data,L=s==='L'
    let u=L?(x-876):(x-1048),a=x+.5,b=y+.5
    let topY=L?660.12+.00227*u*u:665.35+.00575*u*u
    let botY=L?718.61-.00205*(x-873)**2:720.10-.0041*(x-1042)**2
    let value=Math.min(sat(b-topY+1.1),sat(botY-b+.5),whiteM[i])
    let left=L?839.1+.0125*(y-678)**2:1016.7+.007*(y-689)**2
    let right=L?921.45-.01137*(y-678)**2:1075.2-.00745*(y-667)**2
    const m=sat((Math.min(a-left,right-a)+1.65)*.4)
    const shadow=sat((topY+21-b)/6)
    const v0=[242,234,243],v1=[201,189,201]
    let z=4*at(x,limit(y,Math.ceil(topY)+2,Math.floor(botY-2)))
    for(let c=0;c<3;c++){
      let ground=Math.round(v0[c]+(v1[c]-v0[c])*shadow)
      sphere.data[p+c]=ground
      irisImg.data[p+c]=d[z+c]
      if(b>=topY+1.1&&b<=botY+1&&d[p+2]-d[p+1]>21&&x>left-4&&x<right+4){
        focus.data[p+c]=ground
      }
    }
    sphere.data[p+3]=Math.round(value*255)
    irisImg.data[p+3]=Math.round(m*sat(b-(L?658:663))*sat((L?719:721)-b)*255)
  }
  // In the closed pose, restore skin only inside the side locks. The hairline stays fixed.
  let skin=copy(orig)
  let clean=grow(rimM,1,1.4)
  for(let y=y0-3;y<=y1+3;y++)for(let x=x0-3;x<=x1+3;x++){
   let i=at(x,y),p=i*4
   if(!clean[i])continue
   const d=orig.data,bro=matte[i],z=4*at(953,y)
   for(let c=0;c<3;c++){
    let tint=d[z+c]*(.994-.032*sat((x-1040)/60))+.003*d[p+c]
    let lock=s==='R'&&x>1090&&y>=650&&y<681?d[4*at(x,y<657?y-13:y+26)+c]:d[p+c]
    skin.data[p+c]=Math.round(lerpNumber(lock,tint,bro))
   }
  }
  blend(a.base,skin,clean)
  // The static pose also supplies the unmodified outline. Two clipped texture planes drive the glance.
  a.add('rim'+s,name+'眼 · 睫毛与眼眶',22,focus,pivot,{step:5})
  a.add('white'+s,name+'眼 · 眼白',23,sphere,pivot,{step:4})
  a.add('iris'+s,name+'眼 · 紫色虹膜',24,irisImg,pivot,{step:4,extent:[x0,y0,x1+1,y1+1]})
  a.add('lid'+s,name+'眼 · 闭合眼睑',25,original('review',{solo:'eye'+s}),lid,{target:mid})
 }
 let lace=original('review',{solo:'veil'})
 const openings=shape([806,666,1109,718],(x,y,n)=>{
  if(x>960&&x<1040)return 0
  if(x>=1040&&y<677)return 0
  if(y>708&&x<851)return 0
  return (lace.data[4*n+3]<237&&y<=714&&!(x>1099&&y>709))?1:0
 })
 fill(lace,grow(openings,1.1,1.1),{rounds:220,alpha:true})
 // The detached lace hangs vertically. On the face its transparent cut-outs follow the fringe.
 let cover=blank()
 for(let y=535;y<769;y++)for(let x=750;x<1111;x++){
   let i=at(x,y),p=i*4
   if(!matte[i])continue
   let u=Math.round(950+(x-929)*.964-(y-655)*.042)
   let v=Math.round(650+(y-661)*.986+(x-929)*.036)
   let q=4*at(u,v)
   for(let c=0;c<3;c++)cover.data[p+c]=lace.data[q+c]
   cover.data[p+3]=Math.round(lace.data[q+3]*matte[i]*sat((y-591)/16)*sat((758-y)/9)*(.34+.66*sat((675-y)/31)+.57*sat((y-709)/22)))
 }
 a.add('mask','眼罩 · 展开佩戴',32,cover,[783,660],{step:5})
}
function lerpNumber(a,b,t){return a+(b-a)*t}
module.exports=eyes
