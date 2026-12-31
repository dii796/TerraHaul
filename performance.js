import { p, keys, restart, stepSim, swap } from "./sim";
import {
  h,cover,
  original,
  mass,
  density,
  bed,
  comp,
  type,
  moisture,
  hardness,
} from "./soil";
import { performance } from "node:perf_hooks";
console.log(
  "terrain typed arrays MiB",
  [h,cover, original, mass, density, bed, comp, type, moisture, hardness].reduce(
    (s, v) => s + v.byteLength,
    0,
  ) / 1048576,
);
for (const mode of ["travel", "press", "blade"]) {
  let times = [];
  for (let j = 0; j < 3; j++) {
    restart();
    if (mode === "blade") {
      swap();
      p.mode = "cut";
    }
    if (mode === "press") p.mode = "press";
    for (let i = 0; i < 480; i++) {
      if (i === 65) keys.add("w");
      let start = performance.now();
      stepSim(1 / 60);
      times.push(performance.now() - start);
    }
  }
  times.sort((a, b) => a - b);
  console.log(
    mode,
    "60Hz CPU sim only, ms median / p95 / p99 / max",
    ...[0.5, 0.95, 0.99, 1].map((q) =>
      times[Math.floor(q * (times.length - 1))].toFixed(3),
    ),
  );
}
