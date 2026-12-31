import {restart,p,switchTo,stepSim,input} from './sim'
import {support} from './dynamics'
import {h,bed,N,step,type} from './soil'
import assert from 'node:assert/strict'
function run(slope) {
 restart();switchTo(6)
 for(let i=0;i<h.length;i++){
  let z=(Math.floor(i/N)-256)*step
  h[i]=-slope*z;bed[i]=h[i]-2;type[i]=0
 }
 p.x=-21;p.z=0;p.a=0;p.v=1
 input.drive=1;support(p,1/60,true)
 for(let k=0;k<55;k++)stepSim(1/60)
 console.log(slope,p.pitch,p.v,p.z)
 return p.v
}
let up=run(.12),flat=run(0),down=run(-.12)
assert(up>0&&up<flat&&flat<down)
