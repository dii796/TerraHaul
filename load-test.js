import {p,input,restart,switchTo,stepSim} from './sim'
import {type} from './soil'
import assert from 'node:assert/strict'
function run(i,cargo,material,drive){
 restart();switchTo(i)
 type.fill(material)
 p.cargo=cargo;p.load=cargo/1.55
 if(drive)input.drive=1
 else input.lift=1
 for(let j=0;j<32;j++)stepSim(1/60)
 return [p.v,p.lift,p.stability]
}
const light=run(3,0,0,true),heavy=run(3,15.5,0,true)
const mud=run(3,0,1,true),sand=run(3,0,3,true)
const empty=run(2,0,0,false),full=run(2,1.86,0,false)
console.log('truck speed after 32 steps', {light:light[0],heavy:heavy[0],mud:mud[0],sand:sand[0]})
console.log('excavator [speed, lift, stability assist]',{empty,full})
assert(heavy[0]<light[0]&&heavy[0]>0)
assert(mud[0]<sand[0]&&sand[0]<light[0])
assert(empty[1]>full[1]&&empty[2]>full[2])
