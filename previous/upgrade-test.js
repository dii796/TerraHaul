import { parked } from "./fleet";
import { p, tool, restart, stepSim, keys, swap, contacts } from "./sim";
import {
  h,
  original,
  mass,
  ground,
  step,
  id,
  density,
  comp,
  area,
  bed,
  surface,
  filled,
  materials,
  type,
} from "./soil";
import assert from "node:assert/strict";
let start = mass.slice();
function audit() {
  let err = p.cargo,
    vol = 0;
  for (let i = 0; i < h.length; i++) {
    err += mass[i] - start[i];
    vol += (original[i] - h[i]) * area;
    assert(
      mass[i] >= 0 &&
        Math.abs((h[i] - bed[i]) * density[i] * area - mass[i]) < 1e-8,
    );
  }
  console.log({ err, vol });
  assert(Math.abs(err) < 1e-7);
}
function tick(n, key = "", stop = () => false) {
  keys.clear();
  keys.add(key);
  for (let j = 0; j < n && !stop(); j++) stepSim(1 / 60);
}
function place(x, z) {
  // Clear the isolated test lane occupied by parked machinery in V4.
  for (const q of parked) if (q !== p) q.x = -30 + q.i * 3;
  p.x = x;
  p.z = z;
  p.v = 0;
  contacts();
}
function peak(x, z, span = 1.5) {
  let m = -1e3;
  for (let j = -5; j <= 5; j++)
    for (let i = -span; i <= span; i += step)
      m = Math.max(m, ground(x + j * step, z + i));
  return m;
}
restart();
place(4, 7.25);
let i = id(4, 4.2),
  before = h[i],
  rho = density[i];
p.mode = "press";
tick(170);
console.log("mud", before, h[i], rho, density[i], comp[i], p.pressure);
assert(h[i] < before - 0.015 && density[i] > rho);
audit();
restart();
let heights = [peak(0, 5)];
for (let k = 0; k < 4; k++) {
  place(0, 12);
  p.mode = "press";
  tick(50);
  tick(280, "w", () => tool().z < 1.4);
  tick(65, " ");
  heights.push(peak(0, 5));
}
console.log("passes", heights);
assert(heights.at(-1) < heights[0] * 0.4);
audit();
restart();
swap();
p.mode = "cut";
tick(60);
let maxDrag = 0,
  maxSlip = 0,
  slow = 6;
for (let j = 0; j < 420; j++) {
  tick(1, "w");
  maxDrag = Math.max(maxDrag, p.work);
  maxSlip = Math.max(maxSlip, p.slip);
  if (p.work > 2) slow = Math.min(slow, p.v);
}
console.log({ maxDrag, maxSlip, slow });
assert(maxDrag > 2 && maxSlip > 0.25 && slow < 3.5);
audit();
restart();
p.mode = "cut";
tick(70);
tick(490, "w");
tick(100);
console.log("collected", p.load, p.cargo);
assert(p.load > 3.59);
let m = p.cargo;
tick(600, "w", () => p.z < -1);
tick(120, " ");
assert(p.cargo === m);
audit();
p.mode = "dump";
tick(300);
let z = tool().z - 1,
  old = peak(0, z);
console.log("dump position", p.z, z, old);
p.mode = "press";
tick(190);
tick(270, "w", () => tool().z < z - 3);
tick(80, " ");
let after = peak(0, z);
console.log("road", old, after, p.z);
audit();
tick(220, "r");
tick(250, "w");
assert(p.z < z - 4);
assert(after < old);
for (let x of [4, 9]) {
  restart();
  place(x, 4);
  tick(120, "w");
  console.log(surface(x, 4).name, p.v, p.slip);
}
// Repeat under raised hydraulics to isolate the wheel loads.
restart();
let tread = [];
for (let k = 0; k < 5; k++) {
  place(0, 11);
  p.lift = 0.82;
  tick(300, "w", () => p.z < 1);
  tick(70, " ");
  let sum = 0;
  for (let z = 4.25; z <= 5.75; z += step) sum += ground(1.13, z);
  tread.push(sum / 9);
}
console.log("wheel only ridge", tread);
assert(tread[4] < tread[0]);
audit();
// Build a wet stockpile using the normal deposit pathway and track it
// against the post-deposit mass baseline.
import { pour } from "./soil";
restart();
let wetTool = { x: 4, z: 5, a: 0 };
pour(wetTool, 5.4, 5.4 * 1.32);
let originalMass = mass.slice();
place(4, 11);
swap();
p.mode = "cut";
tick(65);
let force = 0,
  slip = 0,
  minimum = 6;
for (let i = 0; i < 420; i++) {
  tick(1, "w");
  force = Math.max(force, p.work);
  slip = Math.max(slip, Math.abs(p.slip));
  if (p.work > 2) minimum = Math.min(minimum, p.v);
}
let diff = mass.reduce((s, q, i) => s + q - originalMass[i], 0);
console.log("wet stockpile", { force, slip, minimum, diff });
assert(force > 2 && slip > 0.3 && minimum < 3.5 && Math.abs(diff) < 1e-7);
