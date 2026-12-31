import {p,input,stepSim,keys,switchTo,restart} from './sim'
import {parked} from './fleet'
import {support} from './dynamics'
import {h,bed} from './soil'
import assert from 'node:assert/strict'
let total=0
for(let i=0;i<8;i++){
 restart();switchTo(i);if(i===2)p.travel=true
 for(let u of parked)if(u!==p)u.x=30
 Object.assign(p,{x:0,z:0,v:0,a:0,lift:.68});support(p,1/60,true)
 let obstacles=[[0,-9,1.2]],step=n=>{while(n--){stepSim(1/60,obstacles);total++;assert(Number.isFinite(p.v+p.x+p.y+p.a+p.pitch+p.roll))}}
 input.drive=1;step(50);let forward=p.v;assert(forward>0)
 keys.add(" ");input.drive=0;step(150);assert(Math.abs(p.v)<.03);keys.clear()
 input.drive=-1;step(55);assert(p.v<0);let back=p.v
 input.drive=1;step(1);assert(p.v<=0)
 step(450);assert(p.z>-9)
 let near=p.z
 for(let j=0;j<34;j++){input.turn=Math.sin(j)*.58;input.drive=j%2?-.55:.55;step(110)}
 console.log('vehicle',i,'forward',forward,'reverse',back,'rock stop',near,'final',p.x,p.z)
}
console.log('finite simulation steps',total,'seconds',total/60)
