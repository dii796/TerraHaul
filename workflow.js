import { p, stepSim, switchTo, restart, input, tool, keys } from "./sim";
import { parked, falling, overBed } from "./fleet";
import { mass, comp, ground, id } from "./soil";
import assert from "node:assert/strict";
const initial = mass.slice();
function step(n) {
  for (let k = 0; k < n; k++) stepSim(1 / 60);
}
function audit() {
  let error =
    mass.reduce((s, x, i) => s + x - initial[i], 0) +
    parked.reduce((s, x) => s + x.cargo, 0) +
    falling.reduce((s, f) => s + f.m, 0);
  console.log("mass residual", error);
  assert(Math.abs(error) < 1e-7);
}
switchTo(2);
p.mode = "cut";
step(180);
console.log("dig", p.load, tool());
assert(p.load > 0);
audit();
p.mode = "carry";
step(210);
input.drive = 1;
step(95);
input.drive = 0;
input.turn = -1;
step(71);
input.turn = 0;
console.log("truck aim", tool(), overBed(tool()), p.load);
assert(overBed(tool()));
p.mode = "dump";
step(250);
audit();
switchTo(3);
console.log("truck", p.load);
assert(p.load > 0);
let hold = p.cargo;
input.drive = 1;
step(181);
input.drive = 0;
step(100);
console.log("transport", p.z, p.load);
assert(p.z < 2 && hold === p.cargo);
let prev = ground(p.x, p.z + 4.4);
p.mode = "dump";
step(320);
console.log("discharged", p.load, ground(p.x, p.z + 4.4), prev);
assert(!p.load && ground(p.x, p.z + 4.4) > prev);
audit();
// Reposition chassis between passes to isolate the effects on the same patch.
const x = p.x,
  z = p.z + 4.4,
  peak = ground(x, z);
p.z = -15;
switchTo(1);
Object.assign(p, { x, z: z + 5, a: 0, y: ground(x, z + 5), mode: "cut" });
step(110);
input.drive = 1;
step(178);
input.drive = 0;
console.log("pushed", peak, ground(x, z), p.z);
audit();
assert(ground(x, z) < peak);
p.z = -7;
switchTo(4);
Object.assign(p, { x, z: z + 4, a: 0, y: ground(x, z + 4), vibrate: true });
let was = comp[id(x, z)];
input.drive = 1;
step(160);
input.drive = 0;
console.log("packed", was, comp[id(x, z)], p.z);
audit();
assert(comp[id(x, z)] > was);
restart();
p.mode = "cut";
keys.add("w");
step(410);
keys.clear();
step(95);
console.log("carry", p.load);
assert(p.load > 0);
Object.assign(p, { x: 14.56, z: 9, a: Math.PI / 2 });
input.lift = 1;
step(160);
input.lift = 0;
p.highDump = true;
p.mode = "dump";
step(270);
console.log("loader to truck", parked[3].load, p.load);
audit();
assert(parked[3].load > 0);
