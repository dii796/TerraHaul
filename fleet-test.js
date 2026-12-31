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
switchTo(1);
p.mode = "cut";
step(100);
input.drive = 1;
step(190);
console.log("blade", p.z, p.work);
audit();
switchTo(4);
p.vibrate = true;
input.drive = 1;
step(130);
console.log("roller", p.packed);
assert(p.packed > 0);
audit();
