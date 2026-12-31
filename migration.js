import {save as oldSave} from './previous/persist'
import {p as old,switchTo as select,stepSim as tick} from './previous/sim'
import {p,switchTo} from './sim'
import {discharge} from './fleet'
import {restore} from './persist'
import assert from 'node:assert/strict'
let data=new Map()
global.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
select(2);old.mode="cut"
for(let i=0;i<215;i++)tick(1/60)
console.log("prior dig",old.load);Object.assign(old,{load:1.6,cargo:2.48});
assert(oldSave());assert(restore())
console.log("7.0 to 8.0",old.load,p.load,old.cargo,p.cargo,p.cap)
assert.equal(p.load,old.load);assert.equal(p.cargo,old.cargo)
switchTo(3);switchTo(2);assert.equal(p.load,old.load)
discharge(p,{x:0,z:10,y:5,a:0},p.load)
assert.equal(p.cap,1.2)
console.log("retained through switch, restored standard capacity after dumping")
