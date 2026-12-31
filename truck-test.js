import assert from "node:assert";
import { switchTo, p, input, stepSim, restart } from "./sim";
import { steering } from "./dynamics";
function run(drive, turn, load, n = 360) {
  restart();
  switchTo(3);
  Object.assign(p, { x: -20, z: 30, a: 0, v: 0, steer: 0, yaw: 0, engine: true, park: false, cargo: load, load: load / 1.6 });
  input.gear = drive < 0 ? -1 : 1;
  input.drive = drive;
  input.turn = turn;
  for (let j = 0; j < n; j++) stepSim(1 / 60);
  return { a: p.a, v: p.v, d: Math.hypot(p.x + 20, p.z - 30) };
}
const still = run(0, 1, 0);
const deg = (x) => (steering(p, x, -2.25) * 180) / Math.PI;
console.log("still", still, "wheels", deg(-1.19).toFixed(1), deg(1.19).toFixed(1), "rear", steering(p, 1.19, 0.73));
assert(still.d < 0.01 && Math.abs(still.a) < 0.001);
assert(Math.abs(deg(-1.19) - 35) < 0.5 && deg(1.19) < deg(-1.19));
const f = run(1, 1, 0), r = run(-1, 1, 0), full = run(1, 1, 16);
console.log("forward", f, "reverse", r, "loaded", full);
assert(f.a > 0.2 && r.a < -0.1 && full.a > 0.1);
input.turn = 0;
input.drive = 0;
for (let j = 0; j < 240; j++) stepSim(1 / 60);
assert(Math.abs(p.steer) < 0.01, "did not centre");
const e2 = run(1, 0, 0, 120), l2 = run(1, 0, 16, 120);
console.log("2s straight: empty", e2.v.toFixed(2), e2.d.toFixed(2), "loaded", l2.v.toFixed(2), l2.d.toFixed(2));
assert(l2.d < e2.d);
console.log("truck passed");
