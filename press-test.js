import { parked } from "./fleet";
import { switchTo, p, input, stepSim, restart, tool } from "./sim";
import {
  h,
  comp,
  density,
  mass,
  id,
  area,
  N,
  step,
  pour,
  ground,
  type,
  cover,
  sweep,
  settle,
} from "./soil";
import { tip } from "./excavator";
import { support } from "./dynamics";
import { underside } from "./contacts";
import { save, restore } from "./persist";
import assert from "node:assert/strict";
const sum = (a) => a.reduce((s, v) => s + v, 0);
function steps(n) {
  for (let j = 0; j < n; j++) stepSim(1 / 60);
}
switchTo(2);
p.tilt = 0;
p.arm = 0.6;
p.lift = 0.18;
let q = tip(p, 0, [0.3, -1.13]);
pour({ x: q.x, z: q.z + 0.85, a: 0 }, 0.54, 0.54 * 1.55);
const start = sum(mass),
  b = h.slice(),
  d = density.slice();
input.lift = -1;
let peak = 0;
for (let j = 0; j < 180; j++) {
  steps(1);
  peak = Math.max(peak, p.pressure);
}
let contact = tip(p, 0, [0.3, -1.13]),
  i = id(contact.x, contact.z);
console.log(
  "Manual boom only",
  contact,
  b[i],
  h[i],
  d[i],
  density[i],
  p.load,
  peak,
  "mass error",
  sum(mass) - start,
);
assert(peak > 0 && h[i] < b[i] && density[i] > d[i] && p.load === 0);
assert(Math.abs(sum(mass) - start) < 1e-8);
restart();
switchTo(4);
parked[1].x = -32;
p.vibrate = true;
let stripe = [];
for (let z = 13; z < 20; z += step)
  for (let x = -5.85; x < -4.14; x += step) stripe.push(id(x, z));
let edge = id(-3.48, 16),
  side = h[edge],
  init = sum(mass),
  before = 0;
for (let j = 0; j < 5; j++) {
  p.z = 22;
  p.x = -5;
  p.v = 1;
  p.a = 0;
  support(p, 1 / 60, true);
  input.drive = 1;
  for (let k = 0; k < 540 && p.z > 10; k++) steps(1);
  assert(p.z <= 10);
  let avg = (a) => sum(stripe.map((i) => a[i])) / stripe.length;
  let delta = avg(comp) - before;
  before = avg(comp);
  console.log(
    "Pass",
    j + 1,
    p.z,
    avg(h),
    avg(density),
    before,
    "gain",
    delta,
    "edge",
    h[edge] - side,
  );
  assert(delta > 0 && Math.abs(h[edge] - side) < 1e-6);
}
assert(Math.abs(sum(mass) - init) < 1e-8);
restart();
switchTo(1);
let gravel = { x: 0, z: 1, a: 0, stone: 0.7 };
pour(gravel, 0.7, 1.19);
let orig = sum(cover),
  m = sum(mass);
for (let k = 0; k < 24; k++) {
  let a = { x: 0, z: 1.1 - k * 0.12, a: 0, w: 1.8, y: 0.04 };
  sweep(a, { ...a, z: a.z - 0.12 }, p, false);
  settle(a);
}
console.log("gravel moved", sum(cover) - orig, sum(mass) - m);
assert(Math.abs(sum(cover) - orig) < 1e-6 && Math.abs(sum(mass) - m) < 1e-7);
let count = 0;
for (let z = -4; z < -0.8; z += step)
  for (let x = -2; x <= 2; x += step) if (type[id(x, z)] === 2) count++;
console.log("new gravel cells", count);
assert(count > 0);
let mem = new Map();
global.localStorage = {
  getItem: (k) => mem.get(k),
  setItem: (k, v) => mem.set(k, v),
};
assert(save());
restart();
assert(restore());
assert(Math.abs(sum(cover) - orig) < 1e-6);
// A fully curled excavator bucket must rest on the soil, never pass through it.
for (const curl of [0, 1]) {
  restart();
  switchTo(2);
  p.arm = 0.6;
  p.tilt = 0.62;
  p.lift = 0.4;
  input.lift = -1;
  input.curl = curl;
  for (let j = 0; j < 360; j++) {
    steps(1);
    assert(underside(p, tool().w).depth < 0.02, "curled bucket penetrated");
  }
  input.lift = input.curl = 0;
}
console.log("curled bucket stays above soil");
// Manual boom-down from a raised, tipped bucket must not bury it.
for (const tilt of [-1, -0.6, -0.2]) {
  restart();
  switchTo(2);
  p.arm = 0.6;
  p.tilt = tilt;
  p.lift = 1;
  input.lift = -1;
  for (let j = 0; j < 360; j++) {
    steps(1);
    assert(underside(p, tool().w).depth < 0.2, "tipped bucket buried");
  }
  input.lift = 0;
}
console.log("tipped bucket stops at soil");
