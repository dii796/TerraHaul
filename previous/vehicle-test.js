import { fresh } from "./fleet";
import { advance, support, steering } from "./dynamics";
import { h, ground, N, step } from "./soil";
import assert from "node:assert/strict";
const keep = h.slice();
for (let i = 0; i < 8; i++) {
  let p = fresh(i);
  Object.assign(p, { x: 0, z: 0, steer: 0.8 });
  h.fill(0);
  support(p, 1 / 60, true);
  assert.equal(p.y, 0);
  let turn = advance(p, 1 / 60, 0.9);
  if ([1, 2, 7].includes(i)) assert(turn.a > 0);
  else assert(turn.a === 0);
  if (i === 6) assert(steering(p, -0.92, -1.45) > steering(p, 0.92, -1.45));
  p.v = 3;
  for (let j = 0; j < 60; j++) {
    let next = advance(p, 1 / 60, 0.9),
      a = (p.a + next.a) / 2;
    assert(
      ((next.z - p.z) * Math.cos(a) + (next.x - p.x) * Math.sin(a)) * p.v < 0,
    );
    Object.assign(p, next);
  }
  assert(p.a > 0);
  p.v = -3;
  for (let j = 0; j < 60; j++) {
    let next = advance(p, 1 / 60, 0.9),
      a = (p.a + next.a) / 2;
    assert(
      ((next.z - p.z) * Math.cos(a) + (next.x - p.x) * Math.sin(a)) * p.v < 0,
    );
    Object.assign(p, next);
  }
  assert(Number.isFinite(p.z));
  for (let j = 0; j < h.length; j++) {
    let x = ((j % N) - 256) * step,
      z = (Math.floor(j / N) - 256) * step;
    h[j] =
      0.27 * z +
      Math.max(0, 0.86 - Math.hypot(x + 1, z)) -
      (z > 4 && z < 6 ? 0.69 : 0);
  }
  p.x = p.a = p.steer = 0;
  p.z = 10;
  let maxDepth = 0;
  for (let j = 0; j < 240; j++) {
    p.z -= 0.06;
    support(p, 1 / 60, j === 0);
    for (let q of p.contacts)
      maxDepth = Math.max(
        maxDepth,
        q.h -
          (p.y +
            q.travel +
            q.x * Math.sin(p.roll) * Math.cos(p.pitch) -
            q.z * Math.sin(p.pitch)),
      );
    assert(Number.isFinite(p.pitch + p.y));
  }
  console.log(
    "vehicle",
    i,
    "contacts",
    p.contacts.length,
    "support residual",
    maxDepth,
  );
  assert(maxDepth < 1e-6);
}
h.set(keep);
