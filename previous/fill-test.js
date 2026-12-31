import * as T from "three";
import { makeFill } from "./fill";
import assert from "node:assert/strict";
let parent = new T.Group(),
  { pos, count, load, update } = makeFill(parent);
for (let tilt of [-1, -0.4, 0, 0.46]) {
  let last = 0;
  for (let f of [0, 0.25, 0.5, 1]) {
    update(f, tilt, 2);
    assert.equal(load.visible, f > 0);
    if (!f) continue;
    let total = 0;
    for (let k = 0; k < count; k++) {
      let x = pos.getX(k),
        z = pos.getZ(k),
        bottom = pos.getY(k + count),
        top = pos.getY(k);
      assert(
        bottom >= -0.206 &&
          top >= bottom &&
          Math.abs(x) < 1.3 &&
          z >= -0.841 &&
          z < 0.46,
      );
      total += top - bottom;
    }
    assert(total > last);
    last = total;
    for (let eye of [
      [0, 1, -5],
      [0, 2, 5],
      [5, 1, 0],
      [0, 7, 0.01],
      [0, 2, 3],
    ]) {
      let cam = new T.PerspectiveCamera(55, 1, 0.05, 60);
      cam.position.set(...eye);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      parent.rotation.x = tilt;
      parent.updateMatrixWorld();
      let v = new T.Vector3();
      for (let i = 0; i < count; i++) {
        v.fromBufferAttribute(pos, i)
          .applyMatrix4(parent.matrixWorld)
          .project(cam);
        assert(Number.isFinite(v.length()));
      }
    }
    console.log("fraction", f, "tilt", tilt, "mean depth", total / count);
  }
}
