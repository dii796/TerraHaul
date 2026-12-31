import { mount, width, tools } from "./attachments";
import { p, input, stepSim, switchTo, restart } from "./sim";
import assert from "node:assert/strict";
for (let i of [0, 2])
  for (let k of [0, 1, 2]) {
    restart();
    switchTo(i);
    assert(mount(p, k));
    p.mode = "cut";
    if (i === 0) input.drive = 1;
    for (let j = 0; j < 430; j++) stepSim(1 / 60);
    console.log("kit", i, k, width(p), p.load, p.cap);
    assert(p.load > 0 && p.load <= p.cap + 1e-9);
    assert(!mount(p, 0));
  }
