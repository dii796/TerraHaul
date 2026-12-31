import { needleAtlas } from "./foliage";
import { outskirts } from "./horizon";
import { origin, colors, cell, road } from "./landscape";
import { grit } from "./texture";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { N, h, step, base, ground, clamp } from "./soil";
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(53, 1, 0.1, 400),
  r = new T.WebGLRenderer({ antialias: false });
document.body.prepend(r.domElement);
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFSoftShadowMap;
scene.fog = new T.FogExp2(0xdce5e5, 0.011);
scene.background = new T.Color(0xa3cde7);
const sun = new T.DirectionalLight(0xffefd4, 2.45);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {
  left: -21,
  right: 21,
  top: 21,
  bottom: -21,
  near: 1,
  far: 100,
});
sun.shadow.normalBias = 0.027;
const hemi = new T.HemisphereLight(0xeaf5ff, 0xb9af99, 1.65);
scene.add(sun, sun.target, hemi);
export function followSun(x, z) {
  sun.position.set(x - 22, ground(x, z) + 34, z + 15);
  sun.target.position.set(x, ground(x, z), z);
}
let seed = 42;
export const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const group = (p, x = 0, y = 0, z = 0) => {
  let g = new T.Group();
  p.add(g);
  g.position.set(x, y, z);
  return g;
};
let mats = {};
export function mesh(p, g, col, x, y, z) {
  let m = new T.Mesh(
    g,
    col.isMaterial
      ? col
      : (mats[col] ??= new T.MeshStandardMaterial({
          color: col,
          roughness: 0.72,
        })),
  );
  p.add(m);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const box = (p, c, x, y, z, w, t, l) =>
  mesh(p, new T.BoxGeometry(w, t, l), c, x, y, z);
export const cyl = (p, c, x, y, z, d, l, n = 16) =>
  mesh(p, new T.CylinderGeometry(d, d, l, n), c, x, y, z);
export function batch(p) {
  let groups = new Map();
  for (let m of [...p.children])
    if (m.isMesh && !m.isInstancedMesh && !m.userData.dynamic) {
      m.updateMatrix();
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      g.applyMatrix4(m.matrix);
      if (!groups.has(m.material)) groups.set(m.material, []);
      groups.get(m.material).push(g);
      p.remove(m);
    }
  for (let [mat, gs] of groups) mesh(p, mergeGeometries(gs), mat, 0, 0, 0);
}
let tex = document.createElement("canvas");
tex.width = tex.height = 512;
let ctx = tex.getContext("2d");
ctx.fillStyle = "#e5e1d9";
ctx.fillRect(0, 0, 512, 512);
for (let i = 0; i < 60000; i++) {
  let k = rand() * 100 + 135;
  ctx.fillStyle = "rgba(" + k + "," + k + "," + k + ",.84)";
  ctx.fillRect(rand() * 512, rand() * 512, rand() * 3, rand() * 2);
}
for (let i = 0; i < 2900; i++) {
  let x = rand() * 512,
    y = rand() * 512,
    t = rand() ** 4 * 3 + 0.22;
  ctx.fillStyle = "#52402e75";
  ctx.beginPath();
  ctx.ellipse(x, y, t, t * 0.63, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#fff9ea92";
  ctx.fillRect(x - t, y - t * 0.7, t, 0.7);
}
for (let k = 0; k < 40; k++) {
  let x = rand() * 512,
    y = rand() * 512;
  ctx.strokeStyle = "#36281755";
  ctx.lineWidth = 0.8;
  for (let j = 0; j < 3; j++) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    let a = rand() * 6;
    for (let l = 1; l < 7; l++)
      ctx.lineTo(
        x + l * 3 * Math.cos(a) + rand() * 3,
        y + l * 3 * Math.sin(a) + rand() * 3,
      );
    ctx.stroke();
  }
}
let map = grit(r, tex);
map.wrapS = map.wrapT = T.RepeatWrapping;
map.repeat.set(3, 3);
map.colorSpace = T.SRGBColorSpace;
map.anisotropy = 4;
import { type, comp, original, dirty } from "./soil";
const chunks = [],
  paint = new T.Color(),
  shared = new T.MeshStandardMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: 0.038,
    roughness: 0.94,
  });
// Wet depressions stay glossy after a pass, then drain back to damp soil.
import { reflection } from "./metal";
shared.envMap = reflection;
shared.envMapIntensity = 0.35;
const clock = { value: 0 },
  wetSince = new Float32Array(h.length).fill(-100);
shared.onBeforeCompile = (s) => {
  s.uniforms.siteTime = clock;
  s.vertexShader =
    "attribute vec2 groundState;varying vec2 siteWet;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nsiteWet=groundState;",
    );
  s.fragmentShader =
    "varying vec2 siteWet;uniform float siteTime;\n" +
    s.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
 float pond=siteWet.x*(1.-smoothstep(7.,38.,siteTime-siteWet.y));
 roughnessFactor=mix(roughnessFactor,.33,siteWet.x);
 roughnessFactor=mix(roughnessFactor,.11,pond);
 diffuseColor.rgb*=1.-pond*.32;
 #ifdef USE_MAP
 vec2 st=vMapUv;
 vec3 grit=texture2D(map,mat2(.78,-.63,.63,.78)*st*3.73).rgb;
 float strata=texture2D(map,st*.157).g;
 diffuseColor.rgb*=clamp(.46+.42*grit+.34*strata,.61,1.21);
 #endif`,
    );
};

const indexes = [];
for (let stride of [1, 4]) {
  let tri = [];
  for (let z = 0; z < 64; z += stride)
    for (let x = 0; x < 64; x += stride) {
      let i = z * 65 + x,
        j = i + stride * 65;
      if (stride === 1 || x * z * (60 - x) * (60 - z) !== 0)
        tri.push(i, j, i + stride, i + stride, j, j + stride);
      else {
        let mid = i + 132;
        for (let [a, b, border] of [
          [i, j, x === 0],
          [j, j + 4, z === 60],
          [j + 4, i + 4, x === 60],
          [i + 4, i, z === 0],
        ]) {
          let n = border ? 4 : 1;
          for (let k = 0; k < n; k++)
            tri.push(mid, a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n);
        }
      }
    }
  indexes.push(new T.Uint16BufferAttribute(tri, 1));
}
for (let k = 0; k < 64; k++) {
  let geo = new T.PlaneGeometry(12, 12, 64, 64).rotateX(-Math.PI / 2);
  let x = (k % 8) * 12 - 42,
    z = (k >> 3) * 12 - 42;
  geo.setAttribute(
    "color",
    new T.BufferAttribute(new Float32Array(65 * 65 * 3), 3),
  );
  geo.setAttribute(
    "groundState",
    new T.BufferAttribute(new Float32Array(65 * 65 * 2), 2),
  );
  let m = mesh(scene, geo, shared, x, 0, z);
  m.castShadow = false;
  geo.boundingSphere = new T.Sphere(new T.Vector3(), 16);
  chunks.push(m);
}
const regionColor = new T.Color(),
  pathColor = new T.Color(0xaa9271);
const sandTone = new T.Color(0xc9ac75),
  clayTone = new T.Color(0x87523a);
const mud = new T.Color(0x644535),
  grass = new T.Color(0x798145),
  gravel = new T.Color(0x95897c),
  soil = new T.Color(0xbc9066);
export function refresh(px, pz, quality) {
  const ox = origin.x,
    oz = origin.z;
  if (rev !== origin.revision) {
    localSite.position.set(-ox, 0, -oz);
    localSite.visible = Math.max(Math.abs(ox), Math.abs(oz)) < 228;
    const dx = (ox - prevX) / 12,
      dz = (oz - prevZ) / 12,
      old = chunks.slice();
    if (dx || dz) {
      let used = new Set(),
        replace = [];
      for (let k = 0; k < 64; k++) {
        let a = (k % 8) + dx,
          b = (k >> 3) + dz;
        if (a >= 0 && a < 8 && b >= 0 && b < 8) {
          chunks[k] = old[a + 8 * b];
          used.add(chunks[k]);
          if (
            Math.abs(dx) <= 2 &&
            Math.abs(dz) <= 2 &&
            Math.hypot((k % 8) * 12 - 42 - px, (k >> 3) * 12 - 42 - pz) > 23
          )
            dirty.delete(k);
        } else replace.push(k);
      }
      for (let m of old) if (!used.has(m)) chunks[replace.pop()] = m;
      chunks.forEach((m, k) =>
        m.position.set((k % 8) * 12 - 42, 0, (k >> 3) * 12 - 42),
      );
      wetSince.fill(-100);
    }
    rev = origin.revision;
    prevX = ox;
    prevZ = oz;
    refreshOutskirts();
  }
  treeLOD(px + ox, pz + oz, quality);
  clock.value = performance.now() / 1000;
  shared.bumpScale = quality ? 0.086 : 0.022;
  for (let k = 0; k < 64; k++) {
    let m = chunks[k],
      g = m.geometry;
    g.setIndex(
      indexes[
        Math.hypot(px - m.position.x, pz - m.position.z) < 13 + quality * 3
          ? 0
          : 1
      ],
    );
    if (!dirty.has(k)) continue;
    let { position: P, color: C, normal: A } = g.attributes;
    for (let j = 0; j <= 64; j++)
      for (let u = 0; u <= 64; u++) {
        let i = ((k >> 3) * 64 + j) * N + (k % 8) * 64 + u,
          t = j * 65 + u,
          x = P.getX(t) + m.position.x + ox,
          z = P.getZ(t) + m.position.z + oz;
        P.setY(t, h[i]);
        let dx = (h[i - 1] ?? 0) - (h[i + 1] ?? 0),
          dz = (h[i - N] ?? 0) - (h[i + N] ?? 0),
          len = Math.hypot(dx, dz, 2 * step);
        A.setXYZ(t, dx / len, (2 * step) / len, dz / len);
        let d = h[i] - original[i],
          blend =
            (type[i] * 4 +
              (type[i - 1] || 0) +
              (type[i + 1] || 0) +
              (type[i - N] || 0) +
              (type[i + N] || 0)) /
            8;
        if (type[i] === 1 && d < -0.016 && wetSince[i] < 0)
          wetSince[i] = clock.value;
        if (d > -0.01) wetSince[i] = -100;
        g.attributes.groundState.setXY(
          t,
          type[i] === 1 ? 1 : type[i] === 4 ? 0.38 : 0,
          wetSince[i],
        );
        paint
          .copy(soil)
          .lerp(
            type[i] === 2 || blend > 1 ? gravel : mud,
            Math.min(1, blend / (type[i] === 2 ? 2 : 1)),
          )
          .lerp(
            grass,
            clamp(
              (Math.abs(x + Math.sin(z * 0.47) * 1.7) -
                10 +
                Math.sin(z * 1.5 + x)) /
                4,
              0,
              1,
            ),
          )
          .lerp(
            mud,
            clamp(
              Math.abs(d) * 3 + comp[i] * 0.49 + (h[i] < -0.1 ? 0.26 : 0),
              0,
              0.77,
            ),
          );
        let k2 =
          0.98 +
          0.068 * Math.sin(x * 2 + Math.sin(z)) +
          0.06 * Math.sin(x * 16 + Math.sin(z) * 3) +
          0.076 * Math.cos(z * 3.1 + x * 0.9) +
          0.065 * Math.sin(i * 343.27);
        k2 *= clamp(
          1 -
            ((h[i - 1] || 0) +
              (h[i + 1] || 0) +
              (h[i - N] || 0) +
              (h[i + N] || 0) -
              4 * h[i]) *
              0.62,
          0.65,
          1.05,
        );
        if (type[i] === 3) paint.lerp(sandTone, 0.72);
        if (type[i] === 4) paint.lerp(clayTone, 0.63);
        if (Math.max(Math.abs(x), Math.abs(z)) > 42) {
          const path = road(x, z);
          let region = cell(x, z);
          const c2 = regionColor.setHex(colors[region]);
          c2.lerp(pathColor, clamp(3.7 - path, 0, 1)).lerp(
            mud,
            clamp(Math.abs(d) * 4 + comp[i] * 0.52, 0, 0.85),
          );
          paint.lerp(
            c2,
            clamp((Math.max(Math.abs(x), Math.abs(z)) - 42) / 7, 0, 1),
          );
        }
        C.setXYZ(t, paint.r * k2, paint.g * k2, paint.b * k2);
      }
    g.computeBoundingSphere();
    g.attributes.groundState.needsUpdate =
      P.needsUpdate =
      A.needsUpdate =
      C.needsUpdate =
        true;
  }
  dirty.clear();
}
const sky = new T.Mesh(
  new T.SphereGeometry(260, 32, 16),
  new T.ShaderMaterial({
    uniforms: { siteClock: clock, lightLevel: { value: 1 } },
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float siteClock;uniform float lightLevel;varying vec3 v;
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(dot(i,vec2(17.3,57.4))+vec4(0.,17.3,57.4,74.7))*413.2);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
void main(){vec3 d=normalize(v);vec2 p=vec2(.019*siteClock,0.)+d.xz*2.3/max(.1,d.y+.07);float n=noise(p)*.6+noise(2.2*p)*.26+.14*noise(5.*p);vec3 c=mix(vec3(.9,.925,.94),vec3(.32,.61,.84),smoothstep(-.04,.63,d.y));gl_FragColor=vec4(lightLevel*mix(c,vec3(.99,.99,1.),smoothstep(.48,.82,n)*.88),1.);}`,
  }),
);
sky.renderOrder = -2;
scene.add(sky);
export const obstacles = [];
const env = group(scene);
const localSite = group(scene);
localSite.add(env);
let trees = [],
  dummy = new T.Object3D();
for (let i = 0; i < 560; i++) {
  let x = rand() * 132 - 66,
    z = rand() * 132 - 66;
  if (
    Math.abs(z + 26) < 4 ||
    (Math.abs(x - 16) < 5 && Math.abs(z - 6) < 5) ||
    (Math.abs(x) < 16 && Math.abs(z) < 30) ||
    Math.hypot(x + 14, z + 7) < 10
  )
    continue;
  let y =
    Math.max(Math.abs(x), Math.abs(z)) > 47
      ? base(x, z) - 0.22
      : ground(x, z) - 0.22;
  if (Math.max(Math.abs(x), Math.abs(z)) < 47) obstacles.push([x, z, 0.27]);
  trees.push([x, y, z, 3 + rand() * 9, rand() * 6]);
}
function plant(g, mat, items) {
  let inst = new T.InstancedMesh(g, mat, items.length);
  items.forEach(([x, y, z, t, a], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.y = a;
    dummy.scale.setScalar(t);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, new T.Color().setScalar(0.56 + rand() * 0.49));
  });
  localSite.add(inst);
  inst.receiveShadow = true;
  return inst;
}
let trunk = new T.CylinderGeometry(0.008, 0.023, 0.85, 5).translate(
  0,
  0.425,
  0,
);
const barkCanvas = document.createElement("canvas");
barkCanvas.width = 128;
barkCanvas.height = 256;
let ink = barkCanvas.getContext("2d");
ink.fillStyle = "#805f47";
ink.fillRect(0, 0, 128, 256);
for (let i = 0; i < 800; i++) {
  ink.fillStyle = rand() < 0.6 ? "#321d1166" : "#bf9e7c44";
  ink.fillRect(rand() * 128, rand() * 256, rand() * 3, rand() * 62);
}
let bark = new T.CanvasTexture(barkCanvas);
bark.colorSpace = T.SRGBColorSpace;
const wood = new T.MeshLambertMaterial({ map: bark });
plant(trunk, wood, trees);
const forestSets = [],
  sprig = needleAtlas();
function canopy(pine, fine) {
  let parts = [],
    branches = [];
  let count = fine ? (pine ? 58 : 16) : pine ? 30 : 6;
  for (let j = 0; j < count; j++) {
    let t = j / count,
      a = j * 2.4,
      rad = pine ? 0.182 * (1 - t) + 0.032 : 0.185 * Math.sin(0.56 + 2.3 * t),
      y = pine ? 0.25 + 0.74 * t : 0.52 + 0.4 * t;
    if (pine) {
      const length = rad * 1.64;
      const leaf = new T.PlaneGeometry(rad * 1.57, length, 2, 2).toNonIndexed();
      leaf
        .translate(0, length * 0.5, 0)
        .rotateZ(-Math.PI * 0.58)
        .rotateX(j % 2 ? 0.66 : -0.74)
        .translate(0, y, 0)
        .rotateY(a);
      parts.push(leaf);
      if (fine && j % 3 === 0)
        branches.push(
          new T.CylinderGeometry(0.002, 0.009, length * 0.8, 4)
            .rotateZ(-1.78)
            .translate(length * 0.37, y - 0.02, 0)
            .rotateY(a),
        );
      continue;
    }
    let leaf = new T.IcosahedronGeometry(1, 1),
      pos = leaf.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      let x = pos.getX(k),
        z = pos.getZ(k),
        f = 1 + 0.21 * Math.sin(x * 26 + z * 43 + j);
      pos.setXYZ(k, x * f, pos.getY(k) * f, z * f);
    }
    leaf
      .scale(
        pine ? rad * 0.84 : 0.148,
        pine ? 0.083 : 0.145,
        pine ? rad * 0.62 : 0.169,
      )
      .rotateZ(pine ? -0.26 : 0)
      .translate(rad * 0.7, y, 0)
      .rotateY(a);
    leaf.computeVertexNormals();
    parts.push(leaf);
    if (fine && j % 2 === 0)
      branches.push(
        new T.CylinderGeometry(0.003, 0.012, rad * 1.18, 4)
          .rotateZ(-1.12)
          .translate(rad * 0.48, y - 0.041, 0)
          .rotateY(a),
      );
  }
  let mat = new T.MeshLambertMaterial({
    color: pine ? 0xaedec9 : 0x698049,
    map: pine ? sprig : null,
    side: pine ? T.DoubleSide : T.FrontSide,
    alphaTest: pine ? 0.31 : 0,
    flatShading: true,
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.windTime = clock;
    s.vertexShader =
      "uniform float windTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed.x+=.011*position.y*sin(windTime*1.55+instanceMatrix[3].z+position.y*6.);",
      );
  };
  let items = trees.filter((v, i) => (i % 3 !== 0) === pine);
  let obj = plant(mergeGeometries(parts), mat, items),
    limbs = fine ? plant(mergeGeometries(branches), wood, items) : null;
  forestSets.push({
    items,
    obj,
    limbs,
    fine,
    matrices: obj.instanceMatrix.array.slice(),
  });
  return obj;
}
const forest = canopy(true, true);
canopy(true, false);
canopy(false, true);
canopy(false, false);
let treeX = 999,
  treeZ = 999,
  treeQ = -1;
function treeLOD(x, z, q) {
  if (Math.hypot(treeX - x, treeZ - z) < 4 && treeQ === q) return;
  treeX = x;
  treeZ = z;
  treeQ = q;
  for (let { items, obj, limbs, fine, matrices } of forestSets) {
    let count = 0;
    items.forEach(([a, b, c], i) => {
      let d = Math.hypot(a - x, c - z);
      if (d < 18 + q * 6 !== fine || d > 72 + q * 10) return;
      obj.instanceMatrix.array.set(
        matrices.subarray(i * 16, i * 16 + 16),
        16 * count++,
      );
    });
    obj.count = count;
    obj.frustumCulled = false;
    obj.instanceMatrix.needsUpdate = true;
    if (limbs) {
      limbs.count = count;
      limbs.frustumCulled = false;
      limbs.instanceMatrix.array.set(obj.instanceMatrix.array);
      limbs.instanceMatrix.needsUpdate = true;
    }
  }
}
plant(
  new T.IcosahedronGeometry(0.53, 1).scale(1, 0.77, 1),
  new T.MeshLambertMaterial({ color: 0x6e7c37 }),
  trees
    .slice(0, 146)
    .map(([x, y, z, t, a]) => [x + 1, y + 0.4, z, 0.7 + rand() * 1.3, a]),
);
plant(
  new T.CylinderGeometry(0.28, 0.36, 0.86, 9),
  wood,
  trees.slice(50, 81).map(([x, y, z]) => [x - 1, y + 0.46, z, 1, 0]),
);
plant(
  new T.CylinderGeometry(0.04, 0.087, 2.26, 6).rotateX(1.53),
  wood,
  trees.slice(82, 130).map(([x, y, z, t, a]) => [x, y + 0.36, z + 1, 1, a]),
);
let tufts = [];
for (let i = 0; i < 6200; i++) {
  let x = (rand() > 0.5 ? 1 : -1) * (8 + rand() * 30),
    z = rand() * 84 - 42;
  if (Math.abs(x) < 12 + Math.sin(z * 2) + rand() * 3) continue;
  tufts.push([x, ground(x, z) - 0.05, z, 0.16 + rand() * 0.44, rand() * 6]);
}
let blades = [];
for (let i = 0; i < 6; i++)
  blades.push(
    new T.ConeGeometry(0.09, 1, 3)
      .translate(0.26, 0.5, 0)
      .rotateZ(-0.26)
      .rotateY(i * 2.4),
  );
const grassField = plant(
  mergeGeometries(blades),
  new T.MeshLambertMaterial({ color: 0x8a884d }),
  tufts,
);
export function graphics(q) {
  r.shadowMap.enabled = q > 0;
  forest.castShadow = q >= 2;
  grassField.count = Math.floor(tufts.length * [0.16, 0.45, 0.8, 1][q]);
  sun.shadow.mapSize.setScalar([512, 768, 1024, 1536][q]);
  if (sun.shadow.map) {
    sun.shadow.map.dispose();
    sun.shadow.map = null;
  }
}
const rock = new T.MeshStandardMaterial({
  map,
  bumpMap: map,
  bumpScale: 0.092,
  color: 0x968c74,
});
for (let i = 0; i < 240; i++) {
  let x = (rand() > 0.5 ? 1 : -1) * (8 + rand() * 32),
    z = rand() * 80 - 40,
    t = 0.08 + rand() ** 3 * 0.95;
  if (
    Math.abs(z + 26) < 4 ||
    (Math.abs(x - 10) < 4 && z > -16 && z < 18) ||
    (Math.abs(x + 11) < 4 && z > 12)
  )
    continue;
  mesh(
    env,
    new T.DodecahedronGeometry(t, 1)
      .scale(0.79 + rand(), 0.7 + rand(), 1)
      .rotateX(rand() * 2),
    rock,
    x,
    ground(x, z),
    z,
  ).scale.y = 0.65;
  if (t > 0.45) obstacles.push([x, z, t * 0.72]);
}
for (let j = 0; j < 3; j++) {
  let x = -14,
    z = j * 6.4 - 14;
  box(env, [0x964728, 0x415964, 0xa76732][j], x, 1.25, z, 3, 2.5, 6);
  for (let k = -2.9; k < 3; k += 0.26)
    box(env, 0x313c40, x + 1.5, 1.25, z + k, 0.06, 2.38, 0.065);
  obstacles.push([x, z - 1.5, 1.85], [x, z + 1.5, 1.85]);
}
for (let x of [-1.95, 1.95])
  for (let z of [-11.5, -8.5, 5]) {
    cyl(env, 0x303339, x, 0.65, z, 0.042, 1.45);
    box(env, z === 5 ? 0xffb500 : 0x06d9d0, x, 1.19, z, 0.37, 0.32, 0.05);
  }
batch(env);
const site = group(scene),
  iron = 0x465055,
  safety = 0xe9a429,
  cement = 0xb2a898;
function board(x, y, z, word, w) {
  let c = document.createElement("canvas");
  c.width = 512;
  c.height = 96;
  let pen = c.getContext("2d");
  pen.fillStyle = "#15232a";
  pen.fillRect(0, 0, 512, 96);
  pen.fillStyle = "#ffbd34";
  pen.fillRect(0, 0, 12, 96);
  pen.font = "bold 52px Arial";
  pen.fillText(word, 28, 67, 462);
  let tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  mesh(
    site,
    new T.PlaneGeometry(w, w * 0.1875),
    new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
    x,
    y,
    z,
  );
}
function shed(x, z, w, h, sign) {
  let y = ground(x, z);
  for (let dx of [-1, 1])
    for (let dz of [-1, 1])
      box(
        site,
        iron,
        x + (dx * w) / 2,
        y + h / 2,
        z + dz * 2.84,
        0.28,
        h,
        0.28,
      );
  box(site, iron, x, y + h, z, w + 0.84, 0.29, 6.53);
  box(site, 0x93a1a1, x, y + h * 0.49, z - 2.85, w, h, 0.16);
  for (let j = 0; j < w * 4; j++)
    box(
      site,
      0x717e7c,
      x - w / 2 + j / 4,
      y + h * 0.49,
      z - 2.7,
      0.063,
      h,
      0.09,
    );
  box(site, safety, x, y + h - 0.3, z + 3.06, w + 0.64, 0.44, 0.28);
  board(x, y + h - 0.49, z + 3.23, sign, w * 0.76);
  for (let dx of [-1, 1]) obstacles.push([x + (dx * w) / 2, z + 2.8, 0.23]);
  for (let u = -w / 2; u < w / 2; u += 1.4)
    obstacles.push([x + u, z - 2.8, 0.63]);
}
shed(10, -13, 9, 4.8, "TH   /   WORKSHOP");
shed(-10, -19, 7, 4, "SITE OFFICE");
shed(16, 6, 5, 4.25, "DIESEL");
for (let x of [15, 17]) {
  let z = 5,
    y = ground(x, z);
  box(site, safety, x, y + 0.74, z, 0.76, 1.51, 0.72);
  box(site, iron, x, y + 1.08, z + 0.39, 0.59, 0.54, 0.08);
  obstacles.push([x, z, 0.55]);
}
for (let j = 0; j < 17; j++) {
  let x = 13.8,
    z = -6 + j * 1.42;
  if (z > 1 && z < 10) continue;
  let y = ground(x, z);
  box(site, iron, x, y + 0.63, z, 0.1, 1.34, 0.1);
  for (let h of [0.51, 1.02])
    box(site, 0x8c775b, x, y + h, z, 0.12, 0.11, 1.45);
}
for (let j = 0; j < 6; j++) {
  let x = -9.1,
    z = -10 + j * 2.24,
    y = ground(x, z);
  box(site, cement, x, y + 0.39, z, 0.62, 0.78, 2.08);
  box(site, safety, x, y + 0.76, z, 0.65, 0.09, 0.69);
  obstacles.push([x, z, 0.62]);
}
for (let j = 0; j < 15; j++) {
  let x = 4.8 + Math.sin(j * 1.64) * 0.36,
    z = -16 + j * 1.12,
    y = ground(x, z);
  box(site, iron, x, y + 0.034, z, 0.39, 0.07, 0.39);
  mesh(
    site,
    new T.CylinderGeometry(0.035, 0.17, 0.55, 8),
    0xd95919,
    x,
    y + 0.315,
    z,
  );
  cyl(site, 0xf1e8d9, x, y + 0.34, z, 0.109, 0.09);
}
for (let j = 0; j < 6; j++) {
  let x = -16,
    z = 21 - j * 8,
    y = ground(x, z);
  cyl(site, 0x644f36, x, y + 3.5, z, 0.117, 7);
  box(site, iron, x, y + 6.74, z, 2.13, 0.105, 0.113);
  if (j)
    for (let s of [-1, 1]) {
      let dy = ground(x, z + 8) - y;
      box(
        site,
        0x292e2a,
        x + s * 0.86,
        y + 6.9 + dy / 2,
        z + 4,
        0.036,
        0.036,
        Math.hypot(8, dy),
      ).rotation.x = -Math.atan2(dy, 8);
    }
}
for (let j = 0; j < 56; j++) {
  let x = -23 + rand() * 15,
    z = -33 + rand() * 5,
    t = 0.31 + rand() * 2.37;
  mesh(
    site,
    new T.DodecahedronGeometry(t, 1),
    rock,
    x,
    ground(x, z) + 0.22,
    z,
  ).scale.set(1.4, 0.73, 1.2);
}
for (let j = 0; j < 28; j++) {
  let z = -29.4 + j * 0.245;
  box(
    site,
    j % 2 ? 0x816449 : 0x946f4e,
    0,
    ground(0, z) + 0.052,
    z,
    5,
    0.16,
    0.24,
  );
  for (let x of [-2.38, 2.38]) {
    if (j % 4 === 0)
      box(site, iron, x, ground(x, z) + 0.48, z, 0.13, 1.13, 0.14);
    box(site, safety, x, ground(x, z) + 0.95, z, 0.12, 0.12, 0.29);
  }
}
const river = mesh(
  scene,
  new T.PlaneGeometry(57, 5.2).rotateX(-Math.PI / 2),
  new T.MeshStandardMaterial({
    color: 0x446d72,
    metalness: 0.26,
    roughness: 0.19,
    envMap: reflection,
    transparent: true,
    opacity: 0.83,
  }),
  0,
  -0.093,
  -26,
);
river.castShadow = false;
batch(site);
localSite.add(site, river);
const refreshOutskirts = outskirts(
  scene,
  forestSets,
  wood,
  trunk,
  rock,
  obstacles,
);
let prevX = 0,
  prevZ = 0,
  rev = -1;
const drops = new T.BufferGeometry(),
  lines = new Float32Array(750 * 6);
for (let i = 0; i < lines.length; i += 6) {
  let x = rand() * 26 - 13,
    y = rand() * 14,
    z = rand() * 26 - 13;
  lines.set([x, y, z, x + 0.053, y - 0.47, z], i);
}
drops.setAttribute("position", new T.BufferAttribute(lines, 3));
let showers = new T.LineSegments(
  drops,
  new T.LineBasicMaterial({
    color: 0xd3e1ee,
    transparent: true,
    opacity: 0.31,
  }),
);
showers.frustumCulled = false;
scene.add(showers);
export function atmosphere(p, stats, options, dt) {
  let w = options.weather,
    n = w === "Night",
    rain = w === "Rain" || w === "Storm",
    cloud = w === "Cloudy" || rain,
    gold = w === "Sunset";
  stats.rain = clamp(
    stats.rain + dt * (rain ? (w === "Storm" ? 0.095 : 0.044) : -0.012),
    0,
    1,
  );
  showers.visible = rain && options.effects;
  if (showers.visible) {
    showers.position.set(p.x, p.y, p.z);
    for (let i = 0; i < lines.length; i += 6) {
      let y = (lines[i + 1] - dt * 10 + 14) % 14;
      lines[i + 1] = y;
      lines[i + 4] = y - 0.47;
    }
    drops.attributes.position.needsUpdate = true;
    drops.setDrawRange(0, w === "Storm" ? 1500 : 620);
  }
  sky.material.uniforms.lightLevel.value = n ? 0.095 : cloud ? 0.74 : 1;
  sun.color.setHex(gold ? 0xffb367 : n ? 0x99baff : 0xfff0d9);
  sun.intensity = n ? 0.16 : cloud ? 1.21 : 3.04;
  hemi.intensity = n ? 0.26 : cloud ? 1.44 : 1.62;
  scene.fog.color.setHex(n ? 0x162234 : gold ? 0xffd1ad : 0xcbd8df);
  scene.fog.density =
    (w === "Mist" ? 0.041 : rain ? 0.022 : 0.011) * options.fog;
  shared.roughness = 0.93 - 0.41 * stats.rain;
  shared.color.setScalar(1 - 0.34 * stats.rain);
  shared.envMapIntensity = options.reflect ? 0.39 : 0.05;
  grassField.count = Math.round(tufts.length * options.grass);
}
