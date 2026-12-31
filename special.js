import { p, stepSim, switchTo, restart, input, keys, tool, swap } from "./sim";
import { blocked, parked } from "./fleet";
import assert from "node:assert/strict";
function run(n) {
  for (let k = 0; k < n; k++) stepSim(1 / 60);
}
switchTo(5);
parked[3].x += 20; // keep the dump truck out of this digging run
p.mode = "cut";
p.shift = 0.5;
p.bank = 0.04;
input.drive = 1;
run(200);
console.log("grader", p.z, p.work);
assert(p.z < 20 && p.work > 0);
switchTo(6);
p.winch = true;
let prev = parked[7].x;
run(65);
console.log("winch", p.anchor, prev, parked[7].x);
assert(parked[7].x < prev);
switchTo(7);
input.turn = 1;
run(60);
assert(p.a > 1);
input.turn = 0;
p.a = 0;
p.mode = "cut";
run(80);
input.drive = 1;
run(210);
console.log("skid", p.load);
assert(p.load > 0.01);
let amount = p.load,
  loc = p.z;
switchTo(4);
run(60);
switchTo(7);
assert(p.load === amount && p.z === loc);
assert(!swap());
console.log("persistence ok");

switchTo(1);
p.float = true;
switchTo(2);
p.stability = 0.54;
switchTo(5);
assert(!p.float && p.stability === 1);
switchTo(1);
assert(p.float);
console.log("independent hydraulic state ok");
