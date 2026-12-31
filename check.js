import { p, tool, keys, stepSim, restart, swap, contacts, input } from "./sim";
import { mass, h, original, area, filled, ground, step, N } from "./soil";
import assert from "node:assert/strict";
const startMass = mass.slice();
function run(n, k = "", stop = () => false) {
  keys.clear();
  keys.add(k);
  for (let j = 0; j < n && !stop(); j++) stepSim(1 / 60);
  let error = Math.abs(
    mass.reduce((s, v, i) => s + (v - startMass[i]), 0) + p.cargo,
  );
  console.log(
    p.z.toFixed(2),
    tool().z.toFixed(2),
    p.load.toFixed(3),
    filled().toFixed(3),
    p.delivered.toFixed(3),
    p.distance.toFixed(1),
    error,
  );
  assert(error < 1e-7);
}
function collect() {
  p.mode = "cut";
  run(60);
  run(700, "w", () => p.load > 3.599);
  run(100);
}
function front(line) {
  let sum = 0;
  h.forEach((v, i) => {
    if ((Math.floor(i / N) - 256) * step < line)
      sum += Math.max(0, v - original[i]) * area;
  });
  return sum;
}
swap();
p.mode = "cut";
run(60);
run(1000, "w", () => tool().z < 2);
run(65, " ");
let line = tool().z;
console.log("push", front(line));
run(120, "r");
console.log("left", front(line + 1.25));
restart();
collect();
run(500, "w");
p.mode = "dump";
run(260);
console.log("won", p.won);
assert(p.won);
assert(filled() >= 2.65);
restart();
collect();
let carried = p.load,
  dist = p.distance;
assert(carried > 3.59);
run(680, "s", () => p.z >= 31);
run(80, " ");
run(800, "w", () => p.stop);
run(70);
assert(p.distance - dist >= 50);
assert.equal(p.load, carried);
console.log("retained over", p.distance - dist);
p.mode = "dump";
run(250);
assert(p.won);
restart();
swap();
p.mode = "cut";
run(65);
run(750, "w", () => tool().z < 2);
run(72, " ");
const initial = front(tool().z);
assert(initial > 2);
run(150, "r");
assert(front(tool().z + 1.25) > initial * 0.8);
let changed = 0;
for (let i = 0; i < 225; i++) {
  keys.add("w");
  stepSim(1 / 60);
  let x = p.x - 1.13,
    z = p.z - 1.48;
  assert(Math.abs(p.heights[0] - ground(x, z)) < 0.06);
  changed = Math.max(
    changed,
    Math.abs(
      p.heights[0] -
        original[(Math.round(z / step) + 256) * N + Math.round(x / step) + 256],
    ),
  );
}
assert(changed > 0.1);
console.log("wheel change", changed);
restart();
for (let j = 0; j < 6; j++) {
  p.x = -3 + j * 1.15;
  p.z = 12;
  p.v = 0;
  p.lift = 0.29;
  p.tilt = 0;
  p.mode = "cut";
  run(60);
  run(150, "w");
  run(70, " ");
  p.mode = "dump";
  run(275);
}
console.log("Repeated operations passed");
