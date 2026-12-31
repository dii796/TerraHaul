import { p, restart, stepSim, input, switchTo } from "./sim";
import { origin } from "./landscape";
import { save, restore } from "./persist";
import { parked, falling } from "./fleet";
import { travel, world } from "./streaming";
import { h, comp, id, mass, density, ground, pour } from "./soil";
import assert from "node:assert/strict";
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => mem.get(k) || null,
  setItem: (k, v) => mem.set(k, v),
};
world.enabled = true;
restart();
p.mode = "cut";
input.drive = 1;
for (let i = 0; i < 420; i++) stepSim(1 / 60);
const old = { ...p, load: p.load };
assert(old.load === 3.6);
const j = id(3, 5),
  delta = [
    j,
    h[j] + 0.5,
    0.24,
    mass[j] + 0.5 * 0.1875 ** 2 * density[j],
    density[j],
  ];
const prev = JSON.stringify({
  fleet: parked,
  state: p,
  changes: delta,
  loose: [],
  falling: [],
  stats: {},
});
mem.set("TerraHaul.PineCut.4", prev);
restart();
assert(restore());
assert(p.load === 3.6 && Math.abs(comp[j] - 0.24) < 1e-6 && h[j] === delta[1]);
assert(save());
assert(mem.get("TerraHaul.PineCut.4") === prev);
assert(travel(p, parked, falling, 40320, 8640));
assert(save());
restart();
assert(restore());
assert.equal(p.load, 3.6);
assert.equal(p.x + origin.x, 40320);
assert(travel(p, parked, falling, 0, 0));
assert.equal(h[j], delta[1]);
console.log(
  "V4-shaped fixture and V6 save roundtrip passed, previous key retained",
);
