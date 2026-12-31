import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { box, cyl, mesh } from "./scene";
import { steel, chrome } from "./metal";
const black = 0x1a2024;
export function panel(o, m, x, y, z, w, h, d, r = 0.045) {
  return mesh(
    o,
    new RoundedBoxGeometry(
      w,
      h,
      d,
      2,
      Math.min(r, w * 0.48, h * 0.48, d * 0.48),
    ),
    m,
    x,
    y,
    z,
  );
}
export function pipe(o, m, r, ...pts) {
  return mesh(
    o,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map((x) => new T.Vector3(...x))),
      pts.length * 3,
      r,
      6,
    ),
    m,
    0,
    0,
    0,
  );
}
export function ring(o, m, x, y, z, r, w) {
  return mesh(o, new T.TorusGeometry(r, w, 6, 32), m, x, y, z).rotateY(
    Math.PI / 2,
  );
}
export function hub(o, s, x, y, z, r, Y) {
  const disc = (m, h, d, w) =>
    cyl(o, m, s * (x + h), y, z, d, w, 24).rotateZ(Math.PI / 2);
  disc(black, 0.01, r, 0.035);
  disc(steel, 0.036, r * 0.86, 0.04);
  disc(Y, 0.058, r * 0.62, 0.047);
  disc(black, 0.085, r * 0.28, 0.062);
  ring(o, chrome, s * (x + 0.065), y, z, r * 0.72, r * 0.033);
  for (let k = 0; k < 8; k++)
    cyl(
      o,
      chrome,
      s * (x + 0.087),
      y + r * 0.48 * Math.sin((k * Math.PI) / 4),
      z + r * 0.48 * Math.cos((k * Math.PI) / 4),
      r * 0.073,
      0.037,
      6,
    ).rotateZ(Math.PI / 2);
}
export function decal(o, s, x, y, z, w, h, title) {
  const e = document.createElement("canvas");
  e.width = 512;
  e.height = 128;
  const ctx = e.getContext("2d");
  ctx.fillStyle = "#182027";
  ctx.fillRect(0, 0, 512, 128);
  for (let j = 0; j < 3; j++) {
    ctx.fillStyle = ["#fbc432", "#f09614", "#ce5618"][j];
    ctx.beginPath();
    let a = 32 * j;
    ctx.moveTo(a, 128);
    ctx.lineTo(a + 55, 0);
    ctx.lineTo(a + 79, 0);
    ctx.lineTo(a + 24, 128);
    ctx.fill();
  }
  ctx.fillStyle = "#faf1d8";
  ctx.textAlign = "center";
  ctx.font = "italic 900 71px sans-serif";
  ctx.fillText(title, 318, 88, 343);
  const tx = new T.CanvasTexture(e);
  tx.colorSpace = T.SRGBColorSpace;
  tx.anisotropy = 4;
  return mesh(
    o,
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({ map: tx, roughness: 0.58 }),
    s * x,
    y,
    z,
  ).rotateY((s * Math.PI) / 2);
}
