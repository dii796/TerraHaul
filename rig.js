import { decal, panel } from "./trim";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { box, cyl, group, mesh, batch } from "./scene";
import { steel, chrome, reflection } from "./metal";
import { floor, rim, top } from "./pit";
import { width } from "./attachments";
import { joints } from "./excavator";
const { sin, cos, PI } = Math,
  ink = 0x202831,
  iron = 0x414a52,
  pale = 0xc2ccd1;
function plate(o, m, points, w, x = 0, bevel = 0.018) {
  const shape = new T.Shape(points.map(([z, y]) => new T.Vector2(z, y)));
  const geo = new T.ExtrudeGeometry(shape, {
    depth: w,
    bevelSegments: 3,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelEnabled: !!bevel,
  });
  geo.rotateY(-PI / 2);
  return mesh(o, geo, m, x + w / 2, 0, 0);
}
function tube(o, m, r, points) {
  const g = new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
    20,
    r,
    6,
    false,
  );
  return mesh(o, g, m, 0, 0, 0);
}
function pin(o, y, z, len, r = 0.106) {
  cyl(o, iron, 0, y, z, r, len, 24).rotation.z = PI / 2;
  for (let s of [-1, 1])
    cyl(o, chrome, s * len * 0.5, y, z, r * 0.71, 0.025, 16).rotation.z =
      PI / 2;
}
const axis = new T.Vector3(0, 1, 0);
// All cylinder components have fixed lengths. The rod slides into the bore.
function actuator(parent, length, rod, r) {
  let o = group(parent),
    barrel = cyl(o, ink, 0, length / 2, 0, r, length, 18);
  cyl(o, steel, 0, length - 0.048, 0, r + 0.013, 0.098, 18);
  cyl(o, steel, 0, 0.088, 0, r + 0.007, 0.048, 18);
  for (let h of [0.02, 0.072, 0.13])
    cyl(o, h === 0.072 ? chrome : iron, 0, length - h, 0, r + 0.015, 0.024, 20);
  tube(o, ink, 0.018, [
    [r, 0.12, 0],
    [r + 0.048, 0.17, 0],
    [r + 0.048, length - 0.214, 0],
    [r, length - 0.18, 0],
  ]);
  let shaft = cyl(o, chrome, 0, 0, 0, r * 0.62, rod, 16);
  let eye = cyl(o, iron, 0, 0, 0, r * 1.07, r * 2.45, 16);
  eye.rotation.z = PI / 2;
  let dir = new T.Vector3();
  return (a, b) => {
    o.position.set(...a);
    dir.set(...b).sub(o.position);
    let d = dir.length();
    o.quaternion.setFromUnitVectors(axis, dir.normalize());
    shaft.position.y = d - rod / 2;
    eye.position.y = d;
  };
}
function seam(o, m, a, b, r = 0.03) {
  let v = new T.Vector3(...a),
    w = new T.Vector3(...b),
    dir = w.clone().sub(v);
  let rod = cyl(o, m, 0, 0, 0, r, dir.length(), 10);
  rod.position.lerpVectors(v, w, 0.5);
  rod.quaternion.setFromUnitVectors(axis, dir.normalize());
}
function payload(bucket) {
  let rows = 22,
    cols = 26,
    stride = cols + 1,
    n = (rows + 1) * stride;
  let geo = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(6 * n), 3),
    c = new T.BufferAttribute(new Float32Array(6 * n), 3),
    tri = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      let k = i + j * stride,
        t = 0.72 + 0.26 * sin(k * 41) + 0.13 * cos(k * 24);
      for (let l of [k, k + n]) c.setXYZ(l, 0.28 * t, 0.13 * t, 0.061 * t);
      if (j < rows && i < cols)
        tri.push(
          k,
          k + stride,
          k + 1,
          k + 1,
          k + stride,
          k + stride + 1,
          k + n,
          k + n + 1,
          k + n + stride,
          k + n + 1,
          k + n + stride + 1,
          k + n + stride,
        );
      function skirt(l) {
        tri.push(k, l, k + n, l, l + n, k + n);
      }
      if ((i === 0 || i === cols) && j < rows) skirt(k + stride);
      if ((j === 0 || j === rows) && i < cols) skirt(k + 1);
    }
  geo.setIndex(tri);
  geo.setAttribute("position", pos);
  geo.setAttribute("color", c);
  const m = mesh(
    group(bucket),
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      side: T.DoubleSide,
      roughness: 1,
    }),
    0,
    0,
    0,
  );
  m.frustumCulled = false;
  let last = -1,
    angle = -2;
  return (p) => {
    let f = Math.min(1, p.load / p.cap);
    const gravel = p.stone > p.load * 0.48;
    m.material.color.setRGB(
      gravel ? 1.24 : 1,
      gravel ? 2.75 : 1,
      gravel ? 6.4 : 1,
    );
    m.visible = f > 0.00001;
    if (!m.visible || (last === f && Math.abs(angle - p.tilt) < 0.02)) return;
    last = f;
    angle = p.tilt;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        let k = i + j * stride,
          z = -0.59 + (j / rows) * 1.32,
          u = (2 * i) / cols - 1;
        pos.setXYZ(k, u * 0.699, top(z, u, f, p.tilt), z);
        pos.setXYZ(k + n, u * 0.699, floor(z) + 0.043, z);
      }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
}
function shovel(o, Y) {
  let profile = Array.from({ length: 34 }, (_, i) => {
    let z = -0.634 + 1.41 * (i / 33) ** 1.4;
    return [z, floor(z)];
  });
  plate(
    o,
    steel,
    [
      ...profile,
      ...profile
        .slice()
        .reverse()
        .map(([z, y]) => [z - 0.04, y - 0.078]),
    ],
    1.48,
    0,
    0.008,
  );
  box(o, iron, 0, -0.172, -0.39, 1.53, 0.18, 0.5);
  for (let s of [-1, 1]) {
    plate(
      o,
      iron,
      [...profile, [0.8, -0.962], [-0.33, -0.094], [-0.604, -0.18]],
      0.062,
      s * 0.751,
      0.011,
    );
    plate(
      o,
      steel,
      [
        [0.76, -1.04],
        [0.78, -0.9],
        [0.28, -0.56],
        [0.16, -0.65],
        [0.31, -0.94],
      ],
      0.033,
      s * 0.796,
      0.007,
    );
    plate(
      o,
      Y,
      [
        [-0.53, -0.21],
        [-0.46, 0.073],
        [-0.3, 0.14],
        [0.045, 0.105],
        [0.18, -0.14],
      ],
      0.085,
      s * 0.195,
    );
    tube(
      o,
      chrome,
      0.021,
      profile.map(([z, y]) => [s * 0.781, y, z]),
    );
  }
  for (let i = -2; i <= 2; i++) {
    let x = i * 0.299;
    tube(
      o,
      iron,
      0.032,
      profile.slice(1, -1).map(([z, y]) => [x, y - 0.084, z]),
    );
    box(o, iron, x, -1.028, 0.719, 0.205, 0.137, 0.19);
    plate(
      o,
      chrome,
      [
        [0.73, -0.972],
        [0.859, -0.984],
        [1.02, -1.12],
        [0.873, -1.13],
        [0.69, -1.093],
      ],
      0.139,
      x,
      0.009,
    );
  }
  box(o, steel, 0, -1.026, 0.729, 1.61, 0.099, 0.134);
  for (let j = -2; j <= 2; j++) {
    cyl(o, chrome, j * 0.299, -0.95, 0.719, 0.037, 0.025, 6);
    box(o, steel, j * 0.299, -1.027, 0.719, 0.249, 0.145, 0.045);
  }
  for (let s of [-1, 1]) {
    plate(
      o,
      steel,
      [
        [-0.56, -0.47],
        [-0.23, -0.32],
        [0.43, -0.889],
        [0.09, -1.045],
        [-0.36, -0.92],
      ],
      0.033,
      s * 0.807,
    );
    for (let k = 0; k < 4; k++)
      cyl(
        o,
        chrome,
        s * 0.834,
        -0.487 - k * 0.128,
        -0.34 + k * 0.171,
        0.035,
        0.038,
        6,
      ).rotation.z = PI / 2;
  }
  pin(o, 0, 0, 0.595, 0.103);
  pin(o, 0.025, -0.36, 0.58, 0.078);
  batch(o);
  return payload(o);
}
// Plan-view profile with a swept tail, bevelled and extruded downwards.
function counterweight(o, Y) {
  const s = new T.Shape();
  s.moveTo(-1.54, 0.62);
  s.lineTo(1.54, 0.62);
  s.lineTo(1.54, 1.45);
  s.quadraticCurveTo(1.45, 2.28, 0, 2.28);
  s.quadraticCurveTo(-1.45, 2.28, -1.54, 1.45);
  const g = new T.ExtrudeGeometry(s, {
    depth: 1.05,
    curveSegments: 20,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 4,
  });
  g.rotateX(PI / 2);
  mesh(o, g, Y, 0, 1.37, 0);
}
const pane = new T.MeshStandardMaterial({
  color: 0x6f93a6,
  transparent: true,
  opacity: 0.34,
  roughness: 0.06,
  metalness: 0.5,
  envMap: reflection,
  envMapIntensity: 1.8,
  depthWrite: false,
});
// Sloped-front operator cab: profiled glazing, tubular frame, seat, levers, mirror, wiper.
function cabin(c, Y) {
  const side = [[-0.93, 0.1], [0.9, 0.1], [0.9, 1.5], [0.72, 1.68], [-0.62, 1.68], [-0.9, 0.95]];
  plate(c, pane, side, 1.06, 0, 0.01);
  for (const x of [-0.55, 0.55]) {
    tube(c, ink, 0.04, [...side, side[0]].map(([z, y]) => [x, y, z]));
    tube(c, ink, 0.032, [[x, 0.1, 0.12], [x, 1.68, 0.12]]);
    plate(c, Y, [[-0.93, 0.08], [0.9, 0.08], [0.9, 0.52], [-0.4, 0.52], [-0.93, 0.34]], 0.05, x, 0.02);
  }
  plate(c, Y, [[-0.72, 1.66], [0.82, 1.66], [0.72, 1.8], [-0.56, 1.8]], 1.14, 0, 0.04);
  box(c, ink, 0, 0.5, 0.35, 0.48, 0.13, 0.46);
  box(c, ink, 0, 0.86, 0.6, 0.46, 0.66, 0.12).rotation.x = 0.12;
  box(c, iron, 0, 0.62, -0.62, 0.62, 0.3, 0.16);
  for (const x of [-0.34, 0.34]) {
    tube(c, ink, 0.022, [[x, 0.45, 0.08], [x, 0.74, 0.02]]);
    cyl(c, iron, x, 0.77, 0.02, 0.045, 0.08, 12);
  }
  tube(c, ink, 0.018, [[-0.56, 0.7, -0.82], [-0.82, 1.02, -0.95], [-0.82, 1.3, -0.95]]);
  box(c, chrome, -0.82, 1.22, -0.95, 0.14, 0.28, 0.05);
  tube(c, ink, 0.012, [[0.3, 0.2, -0.99], [0.05, 0.98, -0.93]]);
  const beacon = group(c, 0.3, 1.88, 0.55);
  cyl(beacon, 0xffa514, 0, 0, 0, 0.09, 0.12, 16);
  box(beacon, chrome, 0.05, 0, 0, 0.03, 0.09, 0.1);
  batch(c);
  return beacon;
}
export function buildDigger(o, Y, cab) {
  const upper = group(o, 0, 1.12, 0);
  for (let [r, h, m] of [
    [1.09, -0.12, iron],
    [1.15, -0.03, ink],
    [1.1, 0.06, steel],
  ])
    cyl(o, m, 0, 1.12 + h, 0, r, 0.084, 44);
  for (let i = 0; i < 26; i++)
    cyl(
      o,
      steel,
      1.057 * sin(i * 0.242),
      1.19,
      1.057 * cos(i * 0.242),
      0.034,
      0.056,
      6,
    );
  function rounded(w, h, d, r, x, y, z, m = Y) {
    mesh(upper, new RoundedBoxGeometry(w, h, d, 4, r), m, x, y, z);
  }
  rounded(3.02, 0.59, 3.52, 0.17, 0, 0.37, 0.3);
  counterweight(upper, Y);
  rounded(3.06, 0.22, 1.26, 0.1, 0, 0.36, 1.61, ink);
  rounded(1.09, 0.88, 1.97, 0.12, 0.922, 1.01, 0.1);
  rounded(0.955, 0.068, 1.4, 0.031, 0.924, 1.46, 0.11, ink);
  for (let k = 0; k < 13; k++)
    box(
      upper,
      ink,
      1.468,
      1.03,
      -0.36 + k * 0.074,
      0.023,
      0.47,
      0.042,
    ).rotation.x = -0.13;
  for (let k = 0; k < 8; k++)
    box(upper, ink, 0, 0.74 + k * 0.075, 2.295, 1.1, 0.037, 0.036);
  const beacon = cabin(group(upper, -0.87, 0.634, -0.43), Y);
  cyl(upper, ink, 0.867, 1.77, 0.82, 0.084, 1.02, 18);
  cyl(upper, steel, 0.867, 1.75, 0.82, 0.114, 0.47, 18);
  tube(upper, ink, 0.083, [
    [0.867, 2.22, 0.82],
    [0.867, 2.29, 0.84],
    [0.867, 2.33, 1],
  ]);
  for (let s of [-1, 1]) {
    tube(upper, ink, 0.028, [
      [s * 1.494, 0.65, -1.35],
      [s * 1.515, 1.407, -1.34],
      [s * 1.519, 1.482, -1.21],
      [s * 1.52, 1.48, -0.74],
      [s * 1.51, 0.64, -0.67],
    ]);
    for (let k = 0; k < 3; k++)
      box(
        upper,
        steel,
        s * 1.495,
        0.154 + k * 0.184,
        -1.029,
        0.245,
        0.069,
        0.574,
      );
    box(upper, 0xc3341b, s * 1.1, 0.795, 2.09, 0.32, 0.105, 0.052);
    for (let z of [-1.56, 1.56])
      for (let n = 0; n < 12; n++) {
        let a = (n * PI) / 6;
        box(
          o,
          steel,
          s * 1.507,
          0.51 + 0.354 * sin(a),
          z + 0.354 * cos(a),
          0.04,
          0.11,
          0.11,
        ).rotation.x = -a;
        cyl(
          o,
          chrome,
          s * 1.507,
          0.51 + 0.187 * sin(a),
          z + 0.187 * cos(a),
          0.026,
          0.05,
          6,
        ).rotation.z = PI / 2;
      }
  }
  const boom = group(upper, 0, 0.43, 0),
    arm = group(boom, 0, 0, -3.85),
    bucket = group(arm, 0, 0, -3.1);
  const upperEdge = [],
    lowerEdge = [];
  for (let i = 0; i <= 32; i++) {
    let t = i / 32,
      z = -3.85 * t,
      y = 0.746 * sin(PI * t) + 0.055 * sin(2 * PI * t),
      r = 0.198 + 0.18 * sin(PI * t) ** 2;
    upperEdge.push([z, y + r]);
    lowerEdge.push([z, y - r]);
  }
  plate(boom, Y, [...upperEdge, ...lowerEdge.slice().reverse()], 0.41);
  plate(
    arm,
    Y,
    [
      [0.64, 0.12],
      [0.55, 0.306],
      [-0.24, 0.248],
      [-2.95, 0.143],
      [-3.19, 0.102],
      [-3.215, -0.107],
      [-2.92, -0.146],
      [-0.57, -0.24],
      [0.46, -0.32],
      [0.69, -0.2],
    ],
    0.32,
  );
  for (let s of [-1, 1]) {
    for (let path of [upperEdge, lowerEdge])
      tube(
        boom,
        Y,
        0.024,
        path.map(([z, y]) => [s * 0.218, y, z]),
      );
    plate(
      boom,
      Y,
      [
        [-1.22, 0.57],
        [-1.39, 0.297],
        [-1.912, 0.367],
        [-2.31, 0.64],
        [-2.05, 0.83],
      ],
      0.041,
      s * 0.245,
    );
    plate(
      arm,
      Y,
      [
        [0.53, 0.14],
        [-0.24, 0.16],
        [-2.38, 0.083],
        [-1.13, -0.075],
        [-0.22, -0.146],
        [0.548, -0.21],
      ],
      0.027,
      s * 0.184,
    );
    for (let j = 0; j < 2; j++) {
      tube(
        boom,
        ink,
        0.023,
        upperEdge.map(([z, y]) => [s * (0.11 - j * 0.075), y + 0.055, z]),
      );
      tube(arm, ink, 0.019, [
        [s * 0.13, 0.292, 0.13],
        [s * 0.135, 0.316, -0.51],
        [s * 0.143, 0.246, -1.03],
        [s * 0.133, 0.224, -2.26],
      ]);
    }
  }
  pin(boom, 0, 0, 0.95, 0.233);
  pin(boom, 0, -3.85, 0.63, 0.172);
  pin(boom, 0.46, -1.64, 0.98);
  pin(arm, 0.013, -2.4, 0.55, 0.084);
  pin(arm, 0.228, 0.45, 0.5, 0.082);
  pin(arm, 0.25, -0.342, 0.49, 0.082);
  const load = shovel(bucket, Y);
  const mount = group(arm, 0, 0, -3.1),
    hammer = group(mount),
    claw = group(mount),
    saw = group(mount),
    jaws = [];
  box(hammer, 0xb43921, 0, -0.68, 0, 0.41, 1.27, 0.48);
  for (let y of [-0.16, -1.22]) {
    box(hammer, iron, 0, y, 0, 0.45, 0.134, 0.52);
    for (let i of [-1, 1])
      cyl(hammer, chrome, i * 0.232, y, 0, 0.044, 0.025).rotation.z = PI / 2;
  }
  cyl(hammer, ink, 0, -1.4, 0, 0.156, 0.26);
  const bit = group(hammer);
  cyl(bit, chrome, 0, -1.67, 0, 0.081, 0.42);
  mesh(bit, new T.ConeGeometry(0.083, 0.17, 10), iron, 0, -1.85, 0).rotation.z =
    PI;
  for (let i of [-1, 1]) {
    tube(hammer, ink, 0.024, [
      [i * 0.14, -0.35, 0.23],
      [i * 0.14, 0.08, 0.48],
      [i * 0.12, 0.27, 0.16],
      [i * 0.09, 0, 0],
    ]);
    const j = group(claw, 0, -0.26, i * 0.1);
    jaws.push(j);
    for (let t of [-1, 1])
      plate(
        j,
        iron,
        [
          [0, 0],
          [i * 0.48, -0.31],
          [i * 0.5, -0.79],
          [i * 0.13, -1.07],
          [i * 0.34, -0.71],
          [i * 0.33, -0.39],
          [-0.06 * i, -0.08],
        ],
        0.09,
        t * 0.28,
      );
  }
  box(claw, Y, 0, -0.16, 0, 0.73, 0.34, 0.46);
  box(saw, Y, 0, -0.39, 0, 0.43, 0.84, 0.49);
  const disk = group(saw, 0, -0.91, 0);
  cyl(disk, pale, 0, 0, 0, 0.38, 0.06, 32).rotation.z = PI / 2;
  for (let i = 0; i < 22; i++) {
    let a = (i * PI) / 11;
    box(
      disk,
      iron,
      0,
      0.38 * sin(a),
      0.38 * cos(a),
      0.075,
      0.062,
      0.075,
    ).rotation.x = -a;
  }

  const lift = [
    actuator(upper, 1.23, 1.1, 0.111),
    actuator(upper, 1.23, 1.1, 0.111),
  ];
  const stick = actuator(boom, 1.43, 1.33, 0.093);
  const curl = actuator(arm, 1.4, 1.34, 0.08);
  const links = [];
  for (let s of [-1, 1])
    for (let j = 0; j < 2; j++) {
      let m = group(arm),
        len = j ? 0.64 : 0.53;
      box(m, j ? iron : Y, 0, 0, 0, 0.074, len, 0.108);
      batch(m);
      links.push({ m, s, j });
    }
  const cross = group(arm);
  pin(cross, 0, 0, 0.63, 0.088);
  batch(cross);
  const flex = [];
  for (let s of [-1, 1]) {
    let holder = group(boom);
    for (let i = 0; i < 9; i++)
      flex.push({ s, i, m: cyl(holder, ink, 0, 0, 0, 0.031, 1, 7) });
  }
  for (let s of [-1, 1]) {
    rounded(0.065, 0.55, 1.03, 0.03, s * 1.53, 0.897, 1.35, ink);
    decal(upper, s, 1.568, 0.936, 1.35, 0.975, 0.254, "EX  23");
    for (let j = -3; j <= 3; j++)
      box(upper, steel, s * 1.572, 0.734, 1.37 + j * 0.11, 0.025, 0.077, 0.031);
    tube(upper, ink, 0.029, [
      [s * 1.24, 1.43, 0.97],
      [s * 1.24, 1.76, 0.99],
      [s * 1.24, 1.78, 1.64],
      [s * 1.24, 1.39, 1.7],
    ]);
    for (let j = 0; j < 2; j++) {
      let x = s * (0.239 + j * 0.045);
      tube(
        boom,
        j ? ink : steel,
        0.017,
        upperEdge.slice(3, 29).map(([z, y]) => [x, y - 0.091, z]),
      );
      tube(arm, j ? ink : steel, 0.018, [
        [x, 0.07, -0.16],
        [x, 0.09, -0.6],
        [x, 0.07, -1.77],
        [x, 0.044, -2.19],
        [s * 0.158, 0.045, -2.33],
      ]);
    }
    decal(boom, s, 0.235, 0.73, -1.9, 1.17, 0.274, "TH  /  23");
  }
  rounded(1.88, 0.255, 0.05, 0.02, 0, 1.249, 2.136, ink);
  for (let j = -6; j <= 6; j++)
    box(upper, Y, j * 0.125, 1.248, 2.167, 0.057, 0.19, 0.014).rotation.z =
      -0.48;
  for (let node of [upper, boom, arm]) batch(node);
  return {
    upper,
    update(p) {
      beacon.rotation.y = p.engine ? performance.now() * 0.006 : 0;
      let { b, c } = joints(p),
        rel = c - b,
        t = -p.tilt - c;
      upper.rotation.y = p.slew;
      boom.rotation.x = b;
      arm.rotation.x = rel;
      bucket.rotation.x = t;
      bucket.visible = !p.head;
      mount.rotation.x = -c;
      hammer.visible = p.head === "Breaker";
      claw.visible = p.head === "Grapple";
      saw.visible = p.head === "Saw";
      bit.position.y = 0.07 * Math.sin((p.pulse || 0) * 54);
      jaws.forEach(
        (j, i) =>
          (j.rotation.x +=
            ((i ? 1 : -1) * (p.closed ? 0.19 : -0.46) - j.rotation.x) * 0.23),
      );
      if (p.firing) disk.rotation.x += 0.21;
      bucket.scale.x = width(p) / 0.78;
      function rotate(y, z, a) {
        return [y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)];
      }
      let [y, z] = rotate(0.46, -1.64, b);
      for (let j = 0; j < 2; j++) {
        let x = j ? 0.377 : -0.377;
        lift[j]([x, 0.38, 0.375], [x, y + 0.43, z]);
      }
      let [sy, sz] = rotate(0.228, 0.45, rel);
      stick([0, 1.06, -1.48], [0, sy, sz - 3.85]);
      // Fixed-length two-link mechanism. Solve the shared pin by intersecting two circles.
      let [by, bz] = rotate(0.025, -0.36, t);
      bz -= 3.1;
      let dy = by - 0.013,
        dz = bz + 2.4,
        d = Math.hypot(dy, dz);
      let along = (0.53 ** 2 - 0.64 ** 2 + d * d) / (2 * d),
        rise = Math.sqrt(Math.max(0, 0.53 ** 2 - along * along));
      let cy = 0.013 + (along * dy - rise * dz) / d,
        cz = -2.4 + (along * dz + rise * dy) / d;
      cross.position.set(0, cy, cz);
      curl([0, 0.25, -0.342], [0, cy, cz]);
      for (let { m, s, j } of links) {
        let y0 = j ? by : 0.013,
          z0 = j ? bz : -2.4;
        m.position.set(s * (j ? 0.245 : 0.165), (cy + y0) / 2, (cz + z0) / 2);
        m.rotation.x = Math.atan2(cz - z0, cy - y0);
      }
      let [fy, fz] = rotate(0.28, -0.19, rel);
      for (let { m, i, s } of flex) {
        const at = (t) =>
          new T.Vector3(
            s * 0.134,
            0.354 * (1 - t) + fy * t + 0.42 * sin(t * PI),
            -3.59 * (1 - t) + (fz - 3.85) * t,
          );
        let a = at(i / 9),
          b = at((i + 1) / 9);
        m.position.lerpVectors(a, b, 0.5);
        m.scale.y = a.distanceTo(b) + 0.02;
        m.quaternion.setFromUnitVectors(axis, b.sub(a).normalize());
      }
      load(p);
    },
  };
}
