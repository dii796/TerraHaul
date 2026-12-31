import * as before from './previous/sim'
import * as legacy from './previous/soil'
import {parked as previous} from './previous/fleet'
import {support as supportBefore} from './previous/dynamics'
import * as sim from './sim'
import * as soil from './soil'
import {parked} from './fleet'
import {support} from './dynamics'
import assert from 'node:assert/strict'
function test({p,input,switchTo,stepSim,restart},{pour,ground,h,id,comp,density,area,step},machines,rest){
 switchTo(2)
 Object.assign(p,{arm:.6,tilt:0,lift:.18})
 pour({x:5,z:4.73,a:0},.54,.837)
 let i=id(5,3.9),rho=density[i],peak=0
 input.lift=-1
 for(let k=0;k<180;k++){stepSim(1/60);peak=Math.max(peak,p.pressure)}
 console.log('flat press kPa',peak,'density change',density[i]-rho,'cargo',p.load)
 restart();switchTo(4);machines[1].x=-33
 for(let j=0;j<6;j++)pour({x:-5,z:20-j*1.125,a:0,stone:.32},.32,.544)
 let start=h.slice(),edges=new Set()
 for(let sign of [-1,1])for(let x=1.34;x<2.35;x+=step)for(let z=12;z<20;z+=step)edges.add(id(-5+sign*x,z))
 let gain=0,max=0
 for(let j=0;j<5;j++){
 Object.assign(p,{x:-5,z:22,a:0,v:1,vibrate:true});rest(p,1/60,true);input.drive=1
 for(let k=0;k<540&&p.z>10;k++)stepSim(1/60)
 gain=max=0
 for(let i of edges){let d=Math.max(0,h[i]-start[i]);gain+=d*area;max=Math.max(max,d)}
 console.log("pass",j+1,"end Z",p.z,"strip centre",ground(-5,16),"side gain m³",gain,"highest edge gain m",max)
 }
 return {peak,gain,max}
}
console.log('V7');let a=test(before,legacy,previous,supportBefore)
console.log('V8');let b=test(sim,soil,parked,support)
assert(a.peak===0&&b.peak>0&&b.gain<a.gain)
