import { stepSim, p, input, restart, switchTo } from "./sim";
import { world, travel, moveOrigin } from "./streaming";
import { parked, falling } from "./fleet";
import {
  base,
  ground,
  pour,
  archive,
  h,
  original,
  id,
  step,
  comp,
  mass,
  flush,
  relocate,
} from "./soil";
import { regions, cell, destination, origin } from "./landscape";
import { save, restore } from "./persist";
import assert from "node:assert/strict";
world.enabled = true;
globalThis.localStorage = {
  getItem(k) {
    return this[k] ?? null;
  },
  setItem(k, v) {
    this[k] = v;
  },
};
restart();
let location = parked.map((q) => [q.x, q.z]);
function jump(x, z) {
  assert(travel(p, parked, falling, x, z));
  assert.equal(p.x + origin.x, x);
  assert.equal(p.z + origin.z, z);
}
function sample() {
  return [h[id(1, 2.25)], mass[id(1, 2.25)], comp[id(1, 2.25)]];
}
pour({ a: 0, x: 1, z: 3 }, 2, 3.1);
let start = sample();
assert(start[0] > original[id(1, 2.25)]);
switchTo(6);
for (let i = 0; i < 20; i++) {
  let [x, z] = destination(i);
  x = Math.round(x / 288) * 288;
  z = Math.round(z / 288) * 288;
  if (i === 0) continue;
  jump(x, z);
  assert.equal(cell(x, z), i);
  assert(Number.isFinite(p.y));
  let prior = ground(p.x + 1, p.z + 2);
  moveOrigin(origin.x + 12, origin.z - 12, parked, falling);
  assert(Math.abs(ground(p.x + 1, p.z + 2) - prior) < 1e-7);
  console.log(regions[i], x, z);
}
jump(499980, 499980);
let old = ground(p.x, p.z - 4);
pour({ a: 0, x: p.x, z: p.z - 3.25 }, 1.3, 2.1);
let pile = ground(p.x, p.z - 4);
assert(pile > old);
assert(save());
restart();
assert(restore());
assert.equal(ground(p.x, p.z - 4), pile);
jump(2880, 2880);
input.drive = 1;
let before = p.distance,
  shifts = world.shifts,
  times = [];
for (let k = 0; k < 6000; k++) {
  let x = p.x + origin.x,
    z = p.z + origin.z,
    t = performance.now(),
    n = world.shifts;
  stepSim(1 / 60);
  if (n !== world.shifts) times.push(performance.now() - t);
  assert(Math.hypot(p.x + origin.x - x, p.z + origin.z - z) < 0.3);
  assert(Number.isFinite(p.y + p.a + p.v));
}
console.log(
  "100 seconds continuous",
  p.distance - before,
  "m",
  world.shifts - shifts,
  "rebases, median/max step ms",
  times.sort((a, b) => a - b)[times.length >> 1],
  Math.max(...times),
);
assert(p.distance - before > 800);
switchTo(0);
assert.equal(p.x + origin.x, location[0][0]);
assert.equal(p.z + origin.z, location[0][1]);
moveOrigin(0, 0, parked, falling);
assert.deepEqual(sample(), start);
for (let q of parked)
  if (q.i !== 6)
    assert(Math.hypot(q.x - location[q.i][0], q.z - location[q.i][1]) < 1e-7);
switchTo(6);
jump(499980, 499980);
assert.equal(ground(p.x, p.z - 4), pile);
console.log("edits", archive.size, "persistent, all passes");
