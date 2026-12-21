// Screen bearings are clockwise from up. Only filter the selection, never the art.
(function(scope){
'use strict'
const labels=Array.from({length:16},(_,i)=>String(Math.floor(i*22.5)).padStart(3,'0')+(i%2?'.5':''))
const direction=a=>[Math.sin(a*Math.PI/180),-Math.cos(a*Math.PI/180)]
function nearest(x,y,prev=-1){
 if(Math.hypot(x,y)<.025)return -1
 const sector=(Math.atan2(x,-y)*8/Math.PI+16)%16
 // Retain the last frame for two degrees past a sector boundary.
 if(prev>=0&&Math.abs((sector-prev+24)%16-8)<.5+2/22.5)return prev
 return Math.round(sector)%16
}
function advance(prev,next){
 if(prev<0||next<0||prev===next)return next
 return (prev+((next-prev+16)%16<=8?1:15))%16
}
scope.LookRig={labels,direction,nearest,advance}
})(typeof window==='object'?window:module.exports)
