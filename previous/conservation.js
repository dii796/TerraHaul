import {p,switchTo,stepSim} from './sim'
import {parked,falling,gravity,discharge} from './fleet'
import {h,area,mass,sweep,settle,release} from './soil'
import assert from 'node:assert/strict'
switchTo(2)
let h0=h.slice(),m0=mass.slice()
function check(){
 const vol=h.reduce((a,v,i)=>a+(v-h0[i])*area,0)+parked.reduce((a,u)=>a+u.load,0)+falling.reduce((a,u)=>a+u.q,0)
 const tons=mass.reduce((a,v,i)=>a+(v-m0[i]),0)+parked.reduce((a,u)=>a+u.cargo,0)+falling.reduce((a,u)=>a+u.m,0)
 console.log("residual m3",vol,"t",tons)
 assert(Math.abs(vol)<1e-8&&Math.abs(tons)<1e-8)
}
let tool={x:0,z:6,a:0,w:.78,y:7}
sweep(tool,tool,p,true);assert.equal(p.load,0)
for(let j=0;j<10;j++){
 let a={...tool,y:-.05,z:6+j*.08},b={...a,z:4+j*.08}
 p.tilt=0;sweep(a,b,p,true);assert(p.load>0&&p.load<=p.cap)
 let load=p.load,value=p.appraisal;assert(value>0)
 let out={...tool,x:-5,z:-3,y:4}
 discharge(p,out,load*.36);assert(Math.abs(p.load-load*.64)<1e-10)
 assert(Math.abs(p.appraisal-value*.64)<1e-9)
 check();gravity(6,p);discharge(p,out,p.load);gravity(6,p)
 release(out);for(let k=0;k<12;k++)settle(out)
 check()
}
console.log("10 cycles of cutting, partial release, flight, deposition and settling passed without compaction")
