import assert from "node:assert";
import { switchTo, p, input, stepSim, restart } from "./sim";
import { parked } from "./fleet";
import { contact, boxes } from "./collision";
import { support } from "./dynamics";
import { tip } from "./excavator";
// Put the active machine on open ground and a parked one straight ahead, then drive.
function run(name, a, b, gap) {
  restart();
  switchTo(a);
  const q = parked[b];
  Object.assign(p, { x: -18, z: 30, a: 0, v: 0, engine: true, park: false, lift: 0.35 });
  Object.assign(q, { x: -18, z: 30 - gap, a: 0 });
  support(q, 1, true);
  input.gear = 1;
  input.drive = 1;
  if (a === 2) Object.assign(p, { travel: true, slew: 0 });
  let worst = 0, jump = 0, hits = 0, y = q.y;
  for (let j = 0; j < 420; j++) {
    stepSim(1 / 60);
    const c = contact(p, q);
    if (j === 0) y = q.y;
    if (c) worst = Math.max(worst, c.depth);
    if (30 - gap - q.z > 0.01) hits++;
    jump = Math.max(jump, Math.abs((q.y ?? y ?? 0) - (y ?? q.y ?? 0)));
    y = q.y;
  }
  input.drive = 0;
  console.log("  pusher travelled", (30 - p.z).toFixed(2), "bucket", JSON.stringify(boxes(p).at(-1)));
  const moved = Math.hypot(q.x + 18, q.z - (30 - gap));
  console.log(name, "moved", moved.toFixed(2), "m, max overlap", worst.toFixed(3), "max step dy", jump.toFixed(3));
  assert(worst < 0.25, name + " clipped");
  return moved;
}
assert(run("dozer>pickup", 1, 6, 8) > 1, "dozer failed to push pickup");
assert(run("pickup>dozer", 6, 1, 8) < 0.05, "pickup moved a dozer");
assert(run("excavator>pickup", 2, 6, 10) > 0.3, "bucket/excavator did not push");
run("truck>excavator", 3, 2, 12);
// Swinging a lowered bucket into a parked pickup.
restart();
switchTo(2);
Object.assign(p, { x: -18, z: 30, a: 0, slew: 0, lift: 0.3, engine: true, travel: false });
const q = parked[6], t = tip({ ...p, slew: 0.6 }, 0);
Object.assign(q, { x: t.x, z: t.z, a: 0.6 + Math.PI / 2 });
support(q, 1, true);
const from = { x: q.x, z: q.z };
input.turn = 1;
for (let j = 0; j < 240; j++) stepSim(1 / 60);
input.turn = 0;
console.log("swing moved", Math.hypot(q.x - from.x, q.z - from.z).toFixed(2), "slew", p.slew.toFixed(2));
console.log("collision passed");
