import { origin, cell, colors, road } from "./landscape";
import { base } from "./soil";
export function navigation(p, fleet, stats) {
  let map = document.createElement("canvas"),
    ctx = map.getContext("2d"),
    rad = 100,
    last = -1e5,
    active = new Map(),
    span = 0,
    moved = false;
  map.width = map.height = 230;
  map.style.cssText =
    "position:fixed;z-index:2;right:3vw;top:18vh;width:min(20vh,14vw);height:auto;touch-action:none;border-radius:12px;border:2px solid #f4d58b";
  map.hidden = true;
  document.body.append(map);
  function distance() {
    let a = [...active.values()];
    return Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
  }
  map.onpointerdown = (e) => {
    map.setPointerCapture(e.pointerId);
    active.set(e.pointerId, [e.clientX, e.clientY]);
    if (active.size === 2) {
      span = distance();
      moved = true;
    }
  };
  map.onpointermove = (e) => {
    if (!active.has(e.pointerId)) return;
    active.set(e.pointerId, [e.clientX, e.clientY]);
    if (active.size === 2) {
      let d = distance();
      rad = Math.min(4000, Math.max(32, (rad * span) / Math.max(1, d)));
      span = d;
      last = 0;
    }
  };
  map.onpointercancel = () => {
    moved = false;
    active.clear();
  };
  map.onpointerup = (e) => {
    if (!moved) {
      let r = map.getBoundingClientRect();
      stats.pin = [
        origin.x + p.x + ((e.clientX - r.left) / r.width - 0.5) * rad * 2,
        origin.z + p.z + ((e.clientY - r.top) / r.height - 0.5) * rad * 2,
      ];
    }
    active.delete(e.pointerId);
    if (!active.size) moved = false;
    last = 0;
  };
  return (show) => {
    map.hidden = !show;
    if (!show || performance.now() - last < 200) return;
    last = performance.now();
    let X = origin.x + p.x,
      Z = origin.z + p.z,
      k = 115 / rad;
    for (let j = 0; j < 46; j++)
      for (let i = 0; i < 46; i++) {
        let x = X + ((i - 23) / k) * 5,
          z = Z + ((j - 23) / k) * 5;
        ctx.fillStyle = "#" + colors[cell(x, z)].toString(16).padStart(6, "0");
        ctx.fillRect(i * 5, j * 5, 5, 5);
        ctx.fillStyle =
          "rgba(0,0,0," +
          Math.min(0.62, Math.max(0.08, 0.34 - 0.026 * base(x, z))) +
          ")";
        ctx.fillRect(i * 5, j * 5, 5, 5);
      }
    ctx.fillStyle = "#dbbe8b";
    for (let j = -16; j <= 16; j++) {
      let a = 115 + ((Math.round(X / 288) + j) * 288 - X) * k,
        b = 115 + ((Math.round(Z / 288) + j) * 288 - Z) * k;
      ctx.fillRect(a - 1, 0, 2, 230);
      ctx.fillRect(0, b - 1, 230, 2);
    }
    for (let v of fleet)
      if (v !== p) {
        ctx.fillStyle = "#252d31";
        ctx.fillRect(109 + (v.x - p.x) * k, 109 + (v.z - p.z) * k, 12, 12);
        ctx.fillStyle = "#ffd147";
        ctx.fillRect(111 + (v.x - p.x) * k, 111 + (v.z - p.z) * k, 8, 8);
      }
    let text = "N  ↑   " + Math.round(rad * 2) + " m";
    if (stats.pin) {
      let dx = stats.pin[0] - X,
        dz = stats.pin[1] - Z,
        d = Math.hypot(dx, dz);
      ctx.strokeStyle = "#ffdc4a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(115, 115);
      ctx.lineTo(115 + dx * k, 115 + dz * k);
      ctx.stroke();
      ctx.fillStyle = "white";
      ctx.fillRect(109 + dx * k, 109 + dz * k, 12, 12);
      text = "N ↑    " + Math.round(d) + " m";
      if (d < 3) stats.pin = null;
    }
    ctx.save();
    ctx.translate(115, 115);
    ctx.rotate(-p.a);
    ctx.fillStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#192a39";
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(11, 12);
    ctx.lineTo(0, 7);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#14222ecf";
    ctx.fillRect(0, 197, 230, 33);
    ctx.fillStyle = "white";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(text, 10, 222);
  };
}
