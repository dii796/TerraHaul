import * as T from "three";
// Draw cutout sprigs once. The meshes have fixed orientations around each trunk.
export function needleAtlas() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  let seed = 714;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function line(x, y, X, Y, w, col) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    g.stroke();
  }
  line(128, 257, 128, 9, 6, "#665b36");
  for (let j = 0; j < 70; j++) {
    let side = j % 2 ? 1 : -1,
      t = j / 70,
      y = 248 - 225 * t,
      x = 128 + side * (98 * (1 - t) ** 0.55 + 8) * (0.71 + rand() * 0.42),
      z = y - 24 - 33 * rand();
    line(128, y, x, z, 3, "#536139");
    for (let k = 0; k < 36; k++) {
      let u = k / 36,
        px = 128 + u * (x - 128),
        py = y + (z - y) * u;
      let col = Math.round(52 + 52 * rand() + 38 * t);
      line(
        px,
        py,
        px + side * (7 + rand() * 15),
        py + rand() * 26 - 20,
        2 + rand() * 3,
        "rgb(" +
          Math.round(col * 0.75) +
          "," +
          col +
          "," +
          Math.round(col * 0.61) +
          ")",
      );
    }
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
