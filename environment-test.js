import { stepSim, restart, p, switchTo, input, tool } from "./sim";
import { parked, falling, overBed } from "./fleet";
import {
  environmentStep as tick,
  object as get,
  seedObject as seed,
  snapshot,
  unloadFar,
  visible,
  credits,
  tow,
  sell,
  growth,
} from "./environment";
import { moveOrigin } from "./streaming";
import { ground as g, move, id, pour, type, step, h, comp, pack } from "./soil";
import { save, restore } from "./persist";
import assert from "node:assert/strict";
const dt = 1 / 60;
function place(i, x = 0, z = 0) {
  switchTo(i);
  Object.assign(p, {
    x,
    z,
    a: 0,
    y: g(x, z),
    lift: 0.07,
    v: 1,
    tilt: 0,
    throttle: 1,
    engine: true,
    travel: false,
  });
  input.drive = 1;
}
function run(n, b) {
  while (n--)
    if (b) tick(p, b, { ...p }, input, dt, parked, overBed);
    else stepSim(dt);
}
const at = (x, z, y = g(x, z) + 0.1) => ({ x, z, y, w: 1.4, a: 0 });
function rock(k, x, z, r) {
  return seed(k, "rock", x, g(x, z) + r, z, r, 0, true);
}
function ok(i, ...a) {
  console.log("PASS", i, ...a);
}
restart();
place(1);
let b = tool();
let z = b.z - 0.22;
seed("tile-push", "rock", 0, g(0, z) + 0.36, z, 0.36);
run(85);
assert(
  get("tile-push").z < z - 0.25,
  JSON.stringify([z, get("tile-push"), p.z, p.v, tool()]),
);
ok(1, get("tile-push").z - z);
let r = rock("big", 4, 0, 0.96),
  start = r.y;
for (let i = -4; i <= 4; i++)
  for (let j = -4; j <= 4; j++)
    move(id(4 + i * step, j * step), id(9 + i * step, j * step), 0.5);
run(70, at(-8, 0));
assert(get("big").y < start - 0.25);
ok(2, start - get("big").y);
// Scoop away from the parked truck so chassis contact cannot stop the loader.
place(0, 15, 14);
b = tool();
rock("cargo", b.x, b.z, 0.29);
run(2);
assert.equal(get("cargo").carrier, 0, JSON.stringify([b, p.v, get("cargo")]));
let t = parked[3];
p.lift = 1;
p.tilt = -0.55;
p.z += t.z + 1.27 - tool().z;
p.x += t.x - tool().x;
run(2);
assert.equal(get("cargo").carrier, 3, JSON.stringify([t.y, tool(), p.solidV]));
assert(t.solidT > 0 && !p.solidV);
ok(3, t.solidT);
place(1, -6, 13);
b = tool();
let x = b.x;
z = b.z;
seed("oak", "tree", x, g(x, z), z, 0.11, 4, true);
run(205, at(x, z));
assert.equal(get("oak").kind, "stump");
ok(4);
let log = snapshot().objects.find((o) => o.length > 3 && o.kind === "log");
start = g(x, z);
run(1, at(x, z + 2));
run(60, at(x, z));
assert.equal(get("oak").kind, "log");
let low = g(x, z);
assert(low < start - 0.06, [start, low]);
pour({ x, z: z + 0.76, a: 0 }, 0.025, 0.039);
assert(g(x, z) > low);
ok(5, start, low, g(x, z));
place(2, x, z + 4);
p.head = "Grapple";
p.closed = true;
run(3, at(log.x, log.z, log.y));
assert.equal(get(log.key).carrier, 2);
run(3, at(x, z, 4));
assert(get(log.key).y > 4);
ok(6);
p.closed = false;
run(1, at(x - 2, z, 2));
place(2, 4, 5);
p.head = "Breaker";
p.firing = true;
let big = get("big");
run(30, at(big.x, big.z, big.y + 1.5));
assert.equal(big.damage, 0);
run(8, at(big.x, big.z, big.y + 0.94));
assert(big.damage > 0 && !big.gone);
for (let n = 0; n < 30 && !big.gone; n++)
  run(1, at(big.x, big.z, big.y + 0.94));
assert(big.gone);
let pieces = snapshot().objects.filter(
  (o) => o.kind === "rock" && o.key.startsWith("part"),
);
assert.equal(pieces.length, 8);
assert(Math.abs(pieces.reduce((s, o) => s + o.mass, 0) - big.mass) < 1e-9);
ok(7, pieces.length);
place(1, 0, 3);
for (let i = 0; i < 6; i++) {
  let q = "shrub" + i;
  seed(q, "bush", 0, g(0, -i), -i, 0.3, 0, true);
  run(1, at(0, -i));
  assert(get(q).gone);
  pour({ x: 0, z: 0.76 - i, a: 0, stone: 0.25 }, 0.25, 0.42);
  assert.equal(type[id(0, -i)], 2);
  assert.equal(growth(0, -i), 0);
}
ok(8);
const pos = get("tile-push").z;
moveOrigin(144, 0, parked, falling);
unloadFar(144, 0);
assert(!visible(144, 0, 20).length);
moveOrigin(0, 0, parked, falling);
seed("tile-push", "rock", 0, 0, 0, 0.36);
assert.equal(get("tile-push").z, pos);
assert.equal(visible(0, 0, 19).filter((o) => o.key === "tile-push").length, 1);
assert.equal(type[id(0, 0)], 2);
ok(9);
global.localStorage = {
  setItem(k, v) {
    this[k] = v;
  },
  getItem(k) {
    return this[k];
  },
};
assert(save());
restart();
assert(restore());
assert.equal(get("tile-push").z, pos);
assert(get("big").gone);
assert.equal(get("oak").kind, "log");
assert.equal(get("cargo").carrier, 3);
assert.equal(type[id(0, 0)], 2);
assert.equal(growth(0, 0), 0);
ok(10);
// Additional transport, saw, tow, burial and force checks.
restart();
place(2, -5, 4);
p.head = "Saw";
p.firing = true;
seed("timber", "log", -5, g(-5, 0) + 0.16, 0, 0.16, 5.4, true);
run(44, at(-5, 0));
let halves = snapshot().objects.filter((o) => !o.gone && o.kind === "log");
assert.equal(halves.length, 2);
assert.equal(halves[0].length, 2.7);
ok("saw");
p.head = "Grapple";
p.closed = true;
p.firing = false;
run(2, at(halves[0].x, halves[0].z, halves[0].y));
assert(p.solidT > 0);
p.closed = false;
let truck = parked[3];
run(1, at(truck.x, truck.z + 1.27, truck.y + 3.5));
assert(truck.solidT > 0);
place(3, -14, 4);
p.v = 0;
run(2, tool());
assert(sell(p).includes("sold"));
assert(credits() > 0 && !p.solidV);
ok("timber truck and sale", credits());
restart();
place(1);
rock("tow", 0, 5, 0.44);
assert(tow(p).includes("attached"));
p.z = -1.2;
run(25, tool());
assert(get("tow").z < 5);
ok("chain");
restart();
place(6);
let giant = rock("giant", 0, -2, 1.35);
let oldZ = p.z;
run(15);
assert.equal(giant.z, -2);
assert.equal(p.z, oldZ);
ok("insufficient force");
restart();
place(1);
let little = rock("little", 3, 0, 0.12),
  y = little.y;
for (let i = -2; i <= 2; i++)
  for (let j = -2; j <= 2; j++)
    move(id(6 + i * step, j * step), id(3 + i * step, j * step), 0.55);
run(6, at(-2, 0));
assert(little.burial > 0.24 && little.y === y);
for (let i = -2; i <= 2; i++)
  for (let j = -2; j <= 2; j++)
    move(id(3 + i * step, j * step), id(6 + i * step, j * step), 0.55);
run(12, at(-2, 0));
assert(little.burial < 0.01);
ok("burial and exposure");
// Drive the full rig, including soil sweep, through the two initial yard contacts.
restart();
switchTo(1);
p.float = true;
input.drive = 1;
seed("yard-rock", "rock", -6, g(-6, 8.3) + 0.34, 8.3, 0.34, 0, true);
seed("yard-pine", "tree", -6, g(-6, 3), 3, 0.104, 4.4, true);
run(540);
console.log("Yard", p.z, get("yard-rock").z, get("yard-pine").kind);
assert(get("yard-rock").z < 7.8);
assert.notEqual(get("yard-pine").kind, "tree");
ok("yard drive");
restart();
place(1, 0, 7);
seed("unsupported", "tree", 0, g(0, 0), 0, 0.12, 4, true);
for (let i = -3; i <= 3; i++)
  for (let j = -3; j <= 3; j++)
    move(id(i * step, j * step), id(8 + i * step, j * step), 0.63);
run(220, at(3, 2));
assert.equal(get("unsupported").kind, "log");
ok("root support removed");
import { world } from "./streaming";
restart();
world.enabled = true;
input.drive = 0;
p.mode = "cut";
run(70);
input.drive = 1;
run(490);
input.drive = 0;
run(110);
let cargo = p.cargo,
  vol = p.load,
  distance = p.distance;
assert(vol > 3.5);
input.drive = -1;
for (let i = 0; i < 2200 && p.distance - distance < 50; i++) run(1);
console.log(
  "Retained",
  p.load,
  p.cargo,
  "metres travelled",
  p.distance - distance,
);
assert(p.distance - distance >= 50 && cargo === p.cargo && vol === p.load);
ok("50 m reverse carry");
