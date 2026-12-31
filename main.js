import { renderHabitat } from "./scene";
import { sell, tow, credits } from "./environment";
import { sceneMusic } from "./music";
import { navigation } from "./navigator";
import { tools, mount } from "./attachments";
import { world, travel, follow } from "./streaming";
import { colors, cell, regions, origin, destination } from "./landscape";
import { support } from "./dynamics";
import { grains } from "./gravel";
import { drawCable, renderFleet } from "./machines";
import { specs, parked, falling, overBed, stats } from "./fleet";
import { switchTo } from "./sim";
import { audioFrame, initSound, hush } from "./sound";
import * as T from "three";
import {
  atmosphere,
  scene,
  camera,
  r,
  obstacles,
  followSun,
  refresh,
  graphics,
} from "./scene";
import {
  p,
  keys,
  goal,
  tool,
  recover,
  restart,
  stepSim,
  clear,
  input,
  swap,
} from "./sim";
import { ground, filled, capacity, clamp, surface } from "./soil";
import { pose } from "./loader";
import { save, restore, openStore } from "./persist";
const $ = (s) => document.getElementById(s);
let paused = false,
  view = 0,
  orbit = 0.69,
  zoom = 1,
  quality = 1,
  scale = 1,
  fps = 0,
  notice = "",
  until = 0,
  snap = true;
try {
  quality = +(localStorage.quality ?? 1);
  zoom = +(localStorage.zoom ?? 1);
} catch {}
world.enabled = true;
world.obstacles = obstacles;
const staticObstacles = obstacles.map((o) => o.slice());
restore();
function resetObstacles() {
  obstacles.splice(
    0,
    obstacles.length,
    ...staticObstacles.map(([x, z, r]) => [x - origin.x, z - origin.z, r]),
  );
}
resetObstacles();
let lastX = origin.x,
  lastZ = origin.z;

initSound();
$("lights").onclick = () => {
  p.lights = !p.lights;
  $("lights").classList.toggle("hot", p.lights);
};
$("press").onclick = () => {
  p.mode = "press";
  p.stop = false;
};

let celebrated = p.won;
const pointers = new Map(),
  cameraTouches = new Map();
let pending = true,
  lost = false,
  renderW = 0,
  renderH = 0,
  streak = 0;
const diagnostics = [];
window.frameEvents = diagnostics;
function log(kind, data) {
  diagnostics.push([performance.now(), kind, data]);
  if (diagnostics.length > 64) diagnostics.shift();
}
function resize() {
  pending = true;
}
function applySize() {
  if (!pending) return;
  pending = false;
  let ratio =
    Math.min(
      devicePixelRatio,
      [1, 1.4, 1.8, 2.2][quality],
      Math.sqrt(
        [460000, 800000, 1350000, 2150000][quality] /
          (innerWidth * innerHeight),
      ),
    ) *
    scale *
    options.resolution;
  let w = Math.max(1, Math.round(innerWidth * ratio)),
    h = Math.max(1, Math.round(innerHeight * ratio));
  if (w !== renderW || h !== renderH) {
    r.setSize(w, h, false);
    renderW = w;
    renderH = h;
    log("resize", [w, h]);
  }
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
r.domElement.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  lost = true;
  log("lost");
});
r.domElement.addEventListener("webglcontextrestored", () => {
  lost = false;
  renderW = 0;
  resize();
  snap = true;
  log("restored");
});
window.addEventListener("error", (e) => log("error", e.message));
window.onresize = resize;
graphics(quality);
$("preset").selectedIndex = quality;
$("preset").onchange = () => {
  quality = $("preset").selectedIndex;
  scale = 1;
  graphics(quality);
  resize();
  try {
    localStorage.quality = quality;
  } catch {}
};
$("zoom").value = zoom * 100;
$("zoom").oninput = () => {
  zoom = $("zoom").value / 100;
  try {
    localStorage.zoom = zoom;
  } catch {}
};
let home = true,
  vertical = 0,
  custom = false,
  editing = false;
const defaults = {
  weather: "Clear",
  grass: 0.47,
  fog: 1,
  reflect: true,
  effects: true,
  layout: "Stick",
  size: 1,
  opacity: 0.9,
  dead: 0.14,
  steer: 1,
  grade: "Natural",
  hydro: 1,
  camera: 1,
  left: false,
  invert: false,
  motion: true,
  resolution: 1,
  adaptive: true,
  battery: false,
  fps: 60,
  positions: {},
};
const options = { ...defaults };
try {
  Object.assign(options, JSON.parse(localStorage.th4 || "{}"));
} catch {}
function applyControls() {
  r.domElement.style.filter =
    {
      Natural: "saturate(.88) contrast(1.045)",
      Cinematic: "contrast(1.14) saturate(.77) sepia(.09)",
      Bright: "brightness(1.12) saturate(.94)",
      Performance: "none",
    }[options.grade] || "none";
  for (let id of ["drive", "hyd", "gear", "ops", "pedals"]) {
    let el = $(id);
    el.style.opacity = options.opacity;
    let offset = options.positions[id] || [0, 0];
    el.style.translate = offset[0] + "vw " + offset[1] + "vh";
    el.style.scale = options.size;
  }
  $("ui").classList.toggle("mirror", options.left);
  $("drive").className = "stick " + options.layout.toLowerCase();
  try {
    localStorage.th4 = JSON.stringify(options);
  } catch {}
  resize();
}
function panel(title, content) {
  resetTouches();
  paused = true;
  $("panel").hidden = false;
  $("label").textContent = title;
  $("fields").replaceChildren();
  for (let [key, name, kind] of content) {
    let row = document.createElement("label");
    row.textContent = name;
    let field = document.createElement(
      Array.isArray(kind) && typeof kind[0] === "string" ? "select" : "input",
    );
    if (field.tagName === "SELECT") {
      for (let value of kind) field.add(new Option(value, value));
      field.value = options[key];
    } else if (kind) {
      field.type = "range";
      [field.min, field.max, field.step] = kind;
      field.value = options[key];
    } else {
      field.type = "checkbox";
      field.checked = options[key];
    }
    field.oninput = async () => {
      if (
        key === "layout" &&
        field.value === "Tilt" &&
        typeof DeviceOrientationEvent?.requestPermission === "function"
      ) {
        try {
          if ((await DeviceOrientationEvent.requestPermission()) !== "granted")
            field.value = "Stick";
        } catch {
          field.value = "Stick";
        }
      }
      options[key] = !kind
        ? field.checked
        : typeof defaults[key] === "number"
          ? +field.value
          : field.value;
      applyControls();
    };
    row.append(field);
    $("fields").append(row);
  }
}
function action(name, fn, id = "fields") {
  let el = document.createElement("button");
  el.textContent = name;
  el.onclick = fn;
  $(id).append(el);
  return el;
}
function endPanel() {
  paused = false;
  $("panel").hidden = true;
  snap = true;
  resetTouches();
  last = performance.now();
}
$("done").onclick = endPanel;
function controls() {
  panel("Controls", [
    ["hideAssist", "Hide bucket assists"],
    [
      "layout",
      "Steering",
      [
        "Stick",
        "Arrows",
        "Wheel",
        ...("DeviceOrientationEvent" in window ? ["Tilt"] : []),
      ],
    ],
    ["size", "Control size", [0.74, 1.16, 0.02]],
    ["opacity", "Opacity", [0.32, 1, 0.02]],
    ["steer", "Steering sensitivity", [0.45, 1.6, 0.05]],
    ["hydro", "Hydraulics", [0.35, 1.4, 0.05]],
    ["camera", "Orbit speed", [0.4, 2, 0.1]],
    ["dead", "Dead zone", [0.05, 0.34, 0.01]],
    ["left", "Left-handed"],
    ["invert", "Invert lift"],
  ]);
  action("Restore defaults", () => {
    Object.assign(options, defaults, { positions: {} });
    applyControls();
    controls();
  });
  action("Move controls", () => {
    enter();
    editing = true;
    paused = true;
    $("doneEdit").hidden = false;
  });
}
function enter() {
  home = false;
  endPanel();
  $("home").hidden = true;
  $("ui").hidden = false;
  $("sheet").hidden = true;
  hush(!p.engine);
}
let garage = false,
  inspection = false;
function garageOpen() {
  garage = true;
  home = false;
  endPanel();
  $("home").hidden = true;
  $("ui").hidden = true;
  $("garage").hidden = false;
  orbit = 2.42;
  zoom = 1;
  vertical = 0;
  snap = true;
  updateSpecs();
}
function updateSpecs() {
  const s = specs[p.i];
  $("model").textContent = s[0];
  $("info").innerText =
    s[3] +
    " t   /   " +
    s[4] +
    " kW   /   " +
    Math.round(s[5] * 3.6) +
    " km/h\n" +
    (s[6] ? s[6] + " m³ capacity   ·   " : "") +
    s[8] +
    " m clearance\n" +
    s[9] +
    " L tank   ·   " +
    (p.distance / 1000).toFixed(2) +
    " km driven";
  $("testEngine").textContent = p.engine ? "Stop engine" : "Start engine";
  $("inspect").textContent = inspection ? "Full view" : "Inspect wheels";
}
$("yard").onclick = garageOpen;
$("leaveGarage").onclick = () => {
  garage = false;
  $("garage").hidden = true;
  inspection = false;
  startMenu();
};
$("testDrive").onclick = () => {
  garage = false;
  $("garage").hidden = true;
  inspection = false;
  enter();
  orbit = 0.69;
  zoom = 1;
  view = 0;
  vertical = 0;
};
$("prev").onclick = () => {
  switchTo((p.i + 7) % 8);
  updateSpecs();
};
$("next").onclick = () => {
  switchTo((p.i + 1) % 8);
  updateSpecs();
};
$("testEngine").onclick = () => {
  p.engine = !p.engine;
  hush(!p.engine);
  updateSpecs();
};
$("inspect").onclick = () => {
  inspection = !inspection;
  orbit = 1.45;
  zoom = inspection ? 0.75 : 1;
  updateSpecs();
};
$("color").onclick = () => {
  p.color = (p.color + 1) % 4;
};

function startMenu() {
  home = true;
  paused = false;
  resetTouches();
  $("sheet").hidden = true;
  $("ui").hidden = true;
  $("home").hidden = false;
  snap = true;
  $("progress").value = 1;
  $("stage").textContent = "Preparing materials";
  applyControls();
  draw(0.01);
  $("progress").value = 2;
  $("stage").textContent = "Compiling shaders";
  Promise.resolve(r.compileAsync?.(scene, camera))
    .catch((e) => log("compile", String(e)))
    .finally(() => {
      $("progress").value = 3;
      $("boot").hidden = true;
    });
}
$("play").onclick = enter;
$("new").onclick = () => {
  if (confirm("Reset the site, loads and progress?")) {
    restart();
    resetObstacles();
    celebrated = false;
    save();
    enter();
  }
};
$("free").onclick = () => {
  p.free = true;
  enter();
};
$("setup").onclick = controls;
$("prefs").onclick = () => pause(true, "Settings");
$("mainMenu").onclick = () => {
  save();
  startMenu();
};
$("quick").onclick = () => {
  $("wheel").hidden = true;
  $("quickMenu").hidden = !$("quickMenu").hidden;
};
function quick(name, fn) {
  return action(
    name,
    function () {
      fn();
      $("quickMenu").hidden = true;
    },
    "quickMenu",
  );
}
quick("Controls", controls);
quick("Cargo value", () => {
  notice = p.load
    ? "Estimated $" +
      (p.appraisal ?? p.cargo * 10).toFixed(2) +
      " · " +
      p.cargo.toFixed(2) +
      " t"
    : "No cargo";
  until = performance.now() + 2700;
});

quick("Hyd lock", () => {
  if (p.i === 2) {
    p.hydLock = !p.hydLock;
    resetTouches();
  } else {
    notice = "Excavator only";
    until = performance.now() + 1500;
  }
});
quick("Flow", () => {
  if (p.i === 2) p.flow = p.flow === 1 ? 0.55 : p.flow === 0.55 ? 1.2 : 1;
  else p.precise = !p.precise;
});
quick("Parking", () => (p.park = !p.park));
quick("Precision", () => (p.precise = !p.precise));
quick("Engine", () => {
  p.engine = !p.engine;
  hush(!p.engine);
});
quick("Recenter", () => {
  vertical = 0;
  orbit = 0.69;
  view = 0;
  zoom = 1;
});
quick("Display", displayOptions);
function siteTools() {
  panel("Site tools · $" + credits(), []);
  if (p.i === 2)
    for (let head of [null, "Breaker", "Grapple", "Saw"]) {
      let el = action(head || "Bucket", () => {
        if (Math.abs(p.v) > 0.1 || p.load || p.solidV || p.chain) {
          $("label").textContent = "Stop, release chain and empty tool first";
          return;
        }
        Object.assign(p, {
          head,
          closed: false,
          firing: false,
          mode: "",
          travel: false,
          tilt: 0,
        });
        endPanel();
        machineUI();
        save();
      });
      if (p.head === head) el.classList.add("hot");
    }
  action(p.chain ? "Release chain" : "Attach chain", () => {
    $("label").textContent = tow(p);
    save();
  });
  if (p.i === 3)
    action("Sell timber", () => {
      $("label").textContent = sell(p);
      save();
    });
}
quick("Site tools", siteTools);
quick("Buckets", () => {
  panel("Bucket coupling", []);
  if (!tools[p.i] || p.blade || p.head || p.solidV) {
    $("label").textContent = "Select a loader or excavator with a bucket";
    return;
  }
  for (let [i, [name, w, v, m]] of tools[p.i].entries()) {
    let el = action(
      name + " · " + (w * 2).toFixed(2) + " m · " + v + " m³ · " + m + " t",
      () => {
        if (!mount(p, i)) {
          $("label").textContent = "Stop and empty the bucket first";
          return;
        }
        endPanel();
        save();
      },
    );
    if (i === (p.kit || 0)) el.classList.add("hot");
  }
});
const nav = navigation(p, parked, stats);
quick("Mini map", () => {
  options.nav = !options.nav;
  applyControls();
});
quick("Atlas", () => {
  panel("World atlas  /  select a road junction", []);
  let container = $("fields"),
    map = document.createElement("div");
  map.style.cssText =
    "display:grid;grid-template-columns:repeat(5,1fr);gap:2px;margin:5px 0";
  container.append(map);
  for (let row = 0; row < 4; row++)
    for (let column = 0; column < 5; column++) {
      let x = (column - 2) * 200000,
        z = (row - 2) * 250000,
        i = cell(x, z);
      const el = action(regions[i], () => {
        let destX = Math.round(x / 288) * 288,
          destZ = Math.round(z / 288) * 288;
        if (i === 0) {
          destX = 0;
          destZ = 14;
        }
        let ok = false;
        for (let j = 0; j < 6 && !ok; j++)
          ok = travel(
            p,
            parked,
            falling,
            destX,
            destZ + (i === 0 || destZ < -499950 ? 1 : -1) * j * 7,
            obstacles,
          );
        if (!ok) {
          $("label").textContent =
            "Wait for material to land or clear the junction";
          return;
        }
        endPanel();
        snap = true;
        save();
      });
      map.append(el);
      el.style.cssText =
        "min-width:0;width:100%;height:auto;min-height:46px;font-size:11px;padding:3px;margin:0;white-space:normal;overflow-wrap:anywhere;border-bottom:3px solid #" +
        colors[i].toString(16).padStart(6, "0");
      if (i === cell(p.x + origin.x, p.z + origin.z)) el.classList.add("hot");
    }
  container.append(
    "E " +
      (origin.x + p.x).toFixed(1) +
      " m   N " +
      (-origin.z - p.z).toFixed(1) +
      " m  ·  1,000 × 1,000 km",
  );
});
let debug = false,
  physicsTime = 0;
quick("Telemetry", () => (debug = !debug));
const badge = document.createElement("pre");
document.body.append(badge);
badge.style.cssText =
  "position:fixed;pointer-events:none;z-index:9;left:34%;top:14%;background:#081214cd;color:#fff;padding:6px;font:11px monospace";
badge.hidden = true;
quick("Lite", () => {
  quality = 0;
  options.resolution = 0.65;
  options.grass = 0.09;
  options.reflect = false;
  options.effects = false;
  options.battery = true;
  $("preset").selectedIndex = 0;
  graphics(0);
  applyControls();
});
function displayOptions() {
  panel("Display", [
    [
      "grade",
      "Color profile",
      ["Natural", "Cinematic", "Bright", "Performance"],
    ],
    [
      "weather",
      "Weather",
      ["Clear", "Cloudy", "Rain", "Storm", "Mist", "Sunset", "Night"],
    ],
    ["effects", "Weather particles"],
    ["reflect", "Ground reflections"],
    ["grass", "Grass density", [0, 1, 0.1]],
    ["fog", "Distance haze", [0.6, 2, 0.1]],
    ["fps", "FPS limit", ["30", "45", "60"]],
    ["adaptive", "Automatic resolution"],
    ["resolution", "Resolution", [0.55, 1.15, 0.05]],
    ["motion", "Menu animation"],
    ["battery", "Battery saver"],
  ]);
}
$("doneEdit").onclick = () => {
  editing = false;
  paused = false;
  $("doneEdit").hidden = true;
  applyControls();
};
for (let id of ["drive", "hyd", "gear", "ops", "pedals"]) {
  const el = $(id);
  el.addEventListener(
    "pointerdown",
    (e) => {
      if (!editing) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      let base = options.positions[id] || [0, 0];
      const move = (v) => {
        options.positions[id] = [
          base[0] +
            ((options.left ? -1 : 1) * (v.clientX - e.clientX) * 100) /
              innerWidth,
          base[1] + ((v.clientY - e.clientY) * 100) / innerHeight,
        ];
        applyControls();
      };
      el.addEventListener("pointermove", move);
      el.addEventListener(
        "lostpointercapture",
        () => el.removeEventListener("pointermove", move),
        { once: true },
      );
    },
    true,
  );
}
window.addEventListener("deviceorientation", (e) => {
  if (options.layout === "Tilt" && !paused && !home)
    input.turn = clamp(
      (-e.beta / 26) *
        options.steer *
        (screen.orientation?.angle === 270 ? -1 : 1),
      -1,
      1,
    );
});

const wheel = $("wheel");
$("data").onclick = () => {
  if (editing || paused) return;
  resetTouches();
  $("quickMenu").hidden = true;
  wheel.replaceChildren();
  const items = [
    ["Engine", "Engine"],
    ["Lights", "Work light"],
    ["Horn", () => $("horn").onpointerdown()],
    ["Beacon", "Beacon"],
    ["Tools", tools[p.i] ? "Buckets" : "Tools"],
    ["Fleet", () => $("fleet").click()],
    ["Recover", () => $("reset").click()],
    ["View", () => $("cam").click()],
    p.i === 2 ? ["Lock", "Hyd lock"] : ["Slow", "Precision"],
    p.i === 2 && !p.travel
      ? [
          "Level",
          () => {
            if (!p.hydLock) p.mode = "level";
          },
        ]
      : [
          p.i === 0 || p.i === 7 ? "Level" : "Park",
          p.i === 0 || p.i === 7 ? () => $("press").click() : "Parking",
        ],
  ];
  items.forEach(([label, fn], i) => {
    let el = action(
      label,
      () => {
        wheel.hidden = true;
        if (typeof fn === "function") fn();
        else
          Array.from($("quickMenu").children)
            .find((n) => n.textContent === fn)
            ?.click();
      },
      "wheel",
    );
    let a = (i * Math.PI) / 5;
    el.style.left = 50 + 40 * Math.sin(a) + "%";
    el.style.top = 50 - 40 * Math.cos(a) + "%";
  });
  action("Close", () => (wheel.hidden = true), "wheel").className = "hot";
  wheel.hidden = false;
};
function resetTouches() {
  $("wheel").hidden = true;
  for (let fn of pointers.values()) fn();
  input.gas = input.brake = 0;
  pointers.clear();
  cameraTouches.clear();
  clear();
}
function pause(v = true, title = "Paused") {
  resetTouches();
  paused = v;
  hush(v || !p.engine);
  $("sheet").hidden = !v;
  $("heading").textContent = title;
  if (v) $("saved").textContent = save() ? "Saved" : "Session only";
}
$("pause").onclick = () => pause();
$("config").onclick = () => pause(true, "Settings");
$("resume").onclick = () => pause(false);
$("again").onclick = () => {
  restart();
  resetObstacles();
  celebrated = false;
  save();
  snap = true;
  pause(false);
};
async function fullscreen() {
  try {
    if (!document.fullscreenElement)
      await document.documentElement.requestFullscreen();
    await screen.orientation.lock("landscape");
  } catch {}
}
$("full").onclick = $("rotateBtn").onclick = fullscreen;
$("reset").onclick = () => {
  resetTouches();
  if (origin.x || origin.z) {
    for (let j = 0; j < 6; j++)
      if (
        travel(
          p,
          parked,
          falling,
          Math.round((p.x + origin.x) / 288) * 288,
          Math.round((p.z + origin.z) / 288) * 288 + 7 * j,
          obstacles,
        )
      )
        break;
  } else recover();
  snap = true;
};
$("cam").onclick = () => {
  view = (view + 1) % 3;
  orbit = [0.69, 1.45, 0][view];
};
$("swap").onclick = () => {
  if (!swap()) {
    notice = "Park and empty the bucket first";
    until = performance.now() + 2200;
  }
};
$("cut").onclick = () => {
  p.mode = "cut";
  p.stop = false;
};
$("dump").onclick = () => {
  if (p.blade) {
    p.mode = "raise";
  } else if (p.load) p.mode = "dump";
  else {
    notice = "Bucket is empty";
    until = performance.now() + 1500;
  }
};
$("gears").onclick = () =>
  (input.gear = input.gear === 1 ? -1 : input.gear === -1 ? 0 : 1);
const names = [
  "Chase",
  "Tool",
  "Overhead",
  "Cab",
  "Side",
  "Rear",
  "Orbit",
  "Cinematic",
];
function choose(i) {
  switchTo(i);
  input.gear = p.gear ?? 1;
  snap = true;
  view = 0;
  orbit = 0.69;
  vertical = 0;
  endPanel();
  enter();
  machineUI();
}
function fleetMenu() {
  panel("Pine Cut  /  Fleet", []);
  for (let q of parked) {
    let s = specs[q.i],
      el = action("", () => choose(q.i));
    el.className = "unit";
    let paths = [
      "M2 27L12 23L10 10H21V21L37 28V34H2Z M32 26L47 19V34H37Z",
      "M4 26H42V37H4Z M9 25V7H23V15H38V25 M43 19H48V37H43Z",
      "M2 29H31V36H2Z M5 26V16H15V8H23V26Z M21 18L33 1L45 22L41 27H49L35 4Z",
      "M2 8L6 26H33L36 8Z M35 12H45L49 29H35Z",
      "M4 23H30V28H4Z M11 22V6H25V22 M27 29A10 10 0 1 0 47 29A10 10 0 1 0 27 29",
      "M2 25V14H12V7H21V16L46 24H14Z M19 28H34L31 35H17Z",
      "M2 17H18L21 9H34L39 16L48 19V27H2Z",
      "M9 27V16L14 7H26L31 25L42 28L46 22V34H8Z",
    ];
    el.innerHTML =
      '<svg viewBox="0 0 52 40" fill="currentColor"><path d="' +
      paths[q.i] +
      '"/><circle cx="12" cy="31" r="6"/><circle cx="38" cy="31" r="6"/></svg><b>' +
      s[0] +
      "</b><br>" +
      (q.x + origin.x).toFixed(0) +
      " E · " +
      (-q.z - origin.z).toFixed(0) +
      " N &nbsp; " +
      (q.load ? q.load.toFixed(2) + " m³" : s[3] + " t");
    if (q === p) el.classList.add("hot");
  }
}
$("fleet").onclick = fleetMenu;
function machineUI() {
  $("quick").textContent = p.park ? "Parked" : p.engine ? "More" : "Off";
  $("hyd").style.opacity = options.opacity;
  $("hyd").style.visibility = p.i === 6 && !p.winch ? "hidden" : "visible";

  let i = p.i;
  $("ui").classList.toggle("digging", i === 2);
  $("pedals").hidden = $("gears").hidden = i === 2;
  $("ops").hidden = !!(
    options.hideAssist &&
    !p.head &&
    ((i === 2 && !p.travel) || ((i === 0 || i === 7) && !p.blade))
  );
  let labels = [
    ["Press", "Lower", "Dump", "Blade"],
    ["Float", "Lower", "Lift", "Ripper"],
    p.travel
      ? [p.park ? "Release" : "Park", p.low ? "Fast" : "Slow", "Stop", "Work"]
      : p.head
        ? [
            p.head === "Grapple"
              ? p.closed
                ? "Open"
                : "Grip"
              : p.firing
                ? "Stop"
                : "Run",
            "Raise",
            "Tools",
            "Travel",
          ]
        : ["Dig", "Carry", "Dump", "Travel"],
    ["Tip", "Lower", "Hold", "Park"],
    ["Vibrate", "Softer", "Firmer", "Level"],
    ["Float", "Lower", "Lift", "Center"],
    ["Range", "Diff", "Winch", "Release"],
    ["Press", "Lower", "Dump", "Blade"],
  ][i];
  for (let [j, k] of ["press", "cut", "dump", "swap"].entries())
    $(k).textContent =
      k === "swap" && (!i || i === 7) && p.blade ? "Bucket" : labels[j];
  let ex = i === 2 && !p.travel;
  for (let [k, a] of [
    [
      "drive",
      i === 2 && !ex
        ? ["FWD", "REV", "L", ""]
        : ex
          ? ["OUT", "IN", "↶", "↷"]
          : ["FWD", "REV", "‹", "›"],
    ],
    [
      "hyd",
      i === 2
        ? ex
          ? ["LOWER", "LIFT", "↶", "↷"]
          : ["FWD", "REV", "", "R"]
        : i === 4
          ? ["HARD", "SOFT", "−", "+"]
          : i === 3
            ? ["TIP", "LOWER", "", ""]
            : i === 6
              ? ["PULL", "OUT", "", ""]
              : ["LIFT", "LOWER", "↶", "↷"],
    ],
  ]) {
    $(k)
      .querySelectorAll("span")
      .forEach((v, j) => (v.textContent = a[j]));
  }
}
function machineAction(j) {
  let i = p.i;
  if (!p.engine) return;
  if (i === 0 || i === 7) {
    if (j === 3) {
      if (!swap()) {
        notice = "Park and empty the bucket first";
        until = performance.now() + 1800;
      }
    }
    if (j === 0) p.mode = "press";
    if (j === 1) {
      p.mode = "cut";
      p.stop = false;
    }
    if (j === 2) {
      p.highDump = p.lift > 0.64;
      p.mode = p.blade ? "raise" : p.load || p.solidV ? "dump" : "carry";
    }
  }
  if (i === 2) {
    if (j === 3) {
      p.travel = !p.travel;
      p.firing = false;
      p.mode = "";
      input.gear = 1;
      p.cruise = false;
      resetTouches();
    } else if (p.travel) {
      if (j === 0) p.park = !p.park;
      if (j === 1) p.low = !p.low;
      if (j === 2) {
        p.park = true;
        resetTouches();
      }
    } else if (p.head) {
      if (j === 0) {
        if (p.head === "Grapple") p.closed = !p.closed;
        else p.firing = !p.firing;
      }
      if (j === 1) p.mode = "raise";
      if (j === 2) siteTools();
    } else p.mode = ["cut", "carry", "dump"][j];
  }
  if (i === 1 || i === 5) {
    if (j === 0) p.float = !p.float;
    if (j === 1 || j === 2) {
      p.float = false;
      p.mode = j === 1 ? "cut" : "raise";
    }
    if (j === 3) {
      if (i === 1) p.rip = !p.rip;
      else p.angle = p.bank = p.shift = 0;
    }
  }
  if (i === 3) {
    p.mode = ["dump", "lowerBed", "", ""][j];
    if (j === 3) {
      p.park = !p.park;
    }
  }
  if (i === 4) {
    if (!j) p.vibrate = !p.vibrate;
    else if (j === 3) p.strength = 1;
    else p.strength = clamp(p.strength + (j === 1 ? -0.25 : 0.25), 0.5, 2);
  }
  if (i === 6) {
    if (j === 0) p.low = !p.low;
    if (j === 1) p.lock = !p.lock;
    if (j === 2) p.winch = true;
    if (j === 3) p.winch = false;
  }
  machineUI();
}
for (let [j, k] of ["press", "cut", "dump", "swap"].entries())
  $(k).onclick = () => machineAction(j);
function quickTools() {
  const i = p.i;
  if (i === 1 || i === 5) {
    panel("Blade adjustments", []);
    for (let [key, name, max] of [
      ["angle", "Blade angle", 0.74],
      ["bank", "Cross slope", 0.19],
      ...(i === 5 ? [["shift", "Side shift", 1.45]] : []),
    ]) {
      let label = document.createElement("label"),
        field = document.createElement("input");
      field.type = "range";
      field.min = -max;
      field.max = max;
      field.step = 0.01;
      field.value = p[key];
      field.oninput = () => (p[key] = +field.value);
      label.textContent = name;
      label.append(field);
      $("fields").append(label);
    }
  } else {
    p.mode = "carry";
  }
}
quick("Tools", () => {
  if ([1, 5].includes(p.i)) quickTools();
  else if ([0, 2, 7].includes(p.i)) p.mode = "carry";
  else {
    notice = "Use the right-side controls";
    until = performance.now() + 1500;
  }
});
quick("Work light", () => (p.workLight = !p.workLight));
quick("Beacon", () => (p.beacon = !p.beacon));
quick("Cruise", () => (p.cruise = !p.cruise));
quick("Shift", () => {
  p.manual = (p.manual + 1) % 4;
  notice = p.manual ? "Manual " + p.manual : "Automatic";
  until = performance.now() + 1600;
});
$("cam").onclick = () => {
  view = (view + 1) % names.length;
  orbit = [0.69, 1.38, 0, 0, 1.57, Math.PI, 0.4, 0.3][view];
  vertical = 0;
  notice = names[view];
  until = performance.now() + 1500;
};
function hudMachine(b) {
  let i = p.i;
  if (i) {
    $("title").textContent =
      specs[i][0].toUpperCase() +
      "   /   " +
      (p.engine ? (p.park ? "PARK" : p.precise ? "SLOW" : "PINE CUT") : "OFF");
    $("mark").hidden = true;
    $("bar").style.width =
      (i === 4 ? p.packed || 0 : p.cap ? p.load / p.cap : p.lift) * 100 + "%";
    let aim = overBed(b);
    $("hint").textContent =
      performance.now() < until
        ? notice
        : [
            null,
            (p.float ? "Float · " : "") +
              (p.rip ? "Ripper down" : "Right stick angles blade"),
            p.hydLock && !p.travel
              ? "Hydraulics locked · More"
              : p.travel
                ? "Left track　 /　 Right track"
                : aim
                  ? "Over truck · Tap Dump"
                  : "← Curl　→ Open　·　" +
                    Math.round((p.flow || 1) * 100) +
                    "% flow",
            p.lift > 0.38 ? "Tailgate open" : "Tip to unload behind truck",
            (p.vibrate ? "Vibration" : "Static") +
              " · " +
              p.strength.toFixed(2) +
              "×",
            p.float ? "Float · Reverse to finish" : "More → Tool setup",
            p.winch
              ? "Winching nearest machine"
              : (p.low ? "Low range" : "High range") +
                (p.lock ? " · Locked" : ""),
            p.blade ? "Blade attached" : "Lower and drive to scoop",
          ][i];
    $("load").textContent = p.cap
      ? p.load.toFixed(2) + " / " + p.cap.toFixed(1) + " m³"
      : i === 4
        ? "Packed " + Math.round((p.packed || 0) * 100) + "%"
        : i === 6
          ? "4WD"
          : "Angle " + Math.round(p.angle * 57.3) + "°";
    $("press").hidden = false;
    $("press").classList.toggle(
      "hot",
      !!(p.float || p.vibrate || p.low || p.flat),
    );
  }
  if (!i && overBed(b)) $("hint").textContent = "Above truck · Tap Dump";
  if (p.free && !p.won && !i) {
    $("title").textContent = "PINE CUT · FREE ROAM";
    $("mark").hidden = true;
    if (!p.flat) $("hint").textContent = "Lower to dig · Press to grade";
  }
  if (p.park || !p.engine)
    $("hint").textContent = p.engine
      ? "Parking brake · More"
      : "Engine off · More";
  machineUI();
}

document.onvisibilitychange = () => {
  if (document.hidden && !home && !garage) pause();
};
window.onpagehide = save;
window.onblur = resetTouches;
// Any menu opening releases held sticks and pedals.
const menus = new MutationObserver((list) => {
  if (list.some((m) => !m.target.hidden)) resetTouches();
});
for (const id of ["home", "garage", "panel", "sheet"])
  menus.observe($(id), { attributes: true, attributeFilter: ["hidden"] });
window.oncontextmenu = (e) => e.preventDefault();
window.onkeydown = (e) => {
  let k = e.key.toLowerCase();
  if (k === " ") e.preventDefault();
  if (e.repeat || home || garage) return;
  if (k === "escape" || k === "p") pause(!paused);
  else if (!paused) {
    let b = { x: "reset", c: "cam", e: "cut", q: "dump", b: "swap" }[k];
    if (b) $(b).click();
    keys.add(k);
  }
};
window.onkeyup = (e) => keys.delete(e.key.toLowerCase());
function bind(id, move) {
  let b = $(id),
    owner = null;
  b.onpointerdown = (e) => {
    if (owner !== null) return;
    owner = e.pointerId;
    b.setPointerCapture(owner);
    e.preventDefault();
    let rect = b.getBoundingClientRect();
    function update(ev) {
      if (ev.pointerId !== owner) return;
      let x = ((ev.clientX - rect.left - rect.width / 2) * 2) / rect.width,
        y = ((ev.clientY - rect.top - rect.height / 2) * 2) / rect.height;
      let n = Math.max(1, Math.hypot(x, y));
      x /= n;
      y /= n;
      if (b.lastElementChild)
        b.lastElementChild.style.transform =
          "translate(" + x * 72 + "%," + y * 72 + "%)";
      move(
        Math.abs(x) < options.dead ? 0 : x,
        Math.abs(y) < options.dead ? 0 : y,
        true,
      );
    }
    b.onpointermove = update;
    update(e);
    b.classList.add("held");
    pointers.set(owner, () => {
      owner = null;
      b.classList.remove("held");
      if (b.lastElementChild) b.lastElementChild.style.transform = "";
      move(0, 0, false);
    });
  };
  b.onlostpointercapture =
    b.onpointerup =
    b.onpointercancel =
      (e) => {
        if (e.pointerId === owner) {
          pointers.get(owner)?.();
          pointers.delete(e.pointerId);
        }
      };
}
bind("drive", (x, y) => {
  if (p.i === 2) {
    if (p.travel) {
      input.crawlers = true;
      input.leftTrack = -y;
    } else {
      input.turn = clamp(-x * options.steer, -1, 1);
      input.drive = -y;
    }
    return;
  }
  if (options.layout !== "Tilt" || (p.i === 2 && !p.travel))
    input.turn =
      options.layout === "Arrows"
        ? -Math.sign(x)
        : clamp(-x * options.steer, -1, 1);
  if (options.layout === "Wheel")
    $("drive").lastElementChild.style.transform = "rotate(" + x * 135 + "deg)";
  input.drive = options.layout === "Stick" || (p.i === 2 && !p.travel) ? -y : 0;
});
bind("hyd", (x, y) => {
  if (p.i === 2 && p.travel) {
    input.crawlers = true;
    input.rightTrack = -y;
    return;
  }
  input.lift = (p.i === 2 ? y : -y) * options.hydro * (options.invert ? -1 : 1);
  input.curl = -x * options.hydro;
});
for (let [id, k] of [
  ["gas", "gas"],
  ["brake", " "],
])
  bind(id, (x, y, on) => {
    if (on) keys.add(k);
    else keys.delete(k);
    input[id] = on ? clamp(1 - y, 0.12, 1) : 0;
  });
const canvas = r.domElement;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  cameraTouches.set(e.pointerId, e);
};
const span = () => {
  let [a, b] = cameraTouches.values();
  return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
};
canvas.onpointermove = (e) => {
  let prev = cameraTouches.get(e.pointerId);
  if (!prev) return;
  let d = span();
  cameraTouches.set(e.pointerId, e);
  if (d > 1) zoom = clamp((zoom * d) / Math.max(2, span()), 0.75, 1.6);
  else {
    orbit -= (e.clientX - prev.clientX) * 0.008 * options.camera;
    vertical = clamp(vertical + (e.clientY - prev.clientY) * 0.026, -2.5, 6);
  }
  $("zoom").value = zoom * 100;
};
canvas.onlostpointercapture = (e) => cameraTouches.delete(e.pointerId);
canvas.onwheel = (e) => (zoom = clamp(zoom + e.deltaY * 0.001, 0.75, 1.6));
let marker = new T.Vector3(),
  look = new T.Vector3(),
  eye = new T.Vector3(),
  focus = new T.Vector3();
const gritPass = grains(scene);
let grainCount = 0;
const debris = new T.InstancedMesh(
  new T.DodecahedronGeometry(0.055),
  new T.MeshLambertMaterial({ color: 0x865b3b }),
  36,
);
debris.frustumCulled = false;
scene.add(debris);
const particle = new T.Object3D();
const dust = new T.InstancedMesh(
  new T.IcosahedronGeometry(0.093),
  new T.MeshBasicMaterial({
    color: 0xc6996d,
    transparent: true,
    opacity: 0.115,
    depthWrite: false,
  }),
  24,
);
dust.frustumCulled = false;
scene.add(dust);
function draw(dt) {
  sceneMusic(home ? 0 : garage ? 1 : 2);
  if (lost) return;
  if (lastX !== origin.x || lastZ !== origin.z) {
    for (let q of [look, camera.position]) {
      q.x += lastX - origin.x;
      q.z += lastZ - origin.z;
    }
    lastX = origin.x;
    lastZ = origin.z;
  }
  applySize();
  atmosphere(p, stats, options, paused ? 0 : dt);
  refresh(p.x, p.z, quality);
  renderFleet(p, dt, garage, home);
  renderHabitat(p, paused ? 0 : dt, quality);
  drawCable(p);
  followSun(p.x, p.z);
  let b = tool(),
    a =
      p.a +
      (p.i === 2 ? p.slew : 0) +
      orbit +
      (view === 7 ? performance.now() * 0.00023 : 0),
    d =
      [9.85, 6.8, 3.4, 5, 9, 10, 10, 12][view] *
      zoom *
      (p.i === 7 ? 0.69 : p.i === 3 || p.i === 2 ? 1.14 : 1);
  focus.set(p.x - 2.45 * Math.sin(p.a), p.y + 1.09, p.z - 2.45 * Math.cos(p.a));
  if (p.i === 2 && view === 0 && !home) {
    a -= 1.94;
    focus.set((p.x + b.x) * 0.5, p.y + 1.55, (p.z + b.z) * 0.5);
    d *= 0.92;
  }
  if (view === 1) focus.set(b.x, b.y + 0.45, b.z);
  if (p.i === 2 && view === 1) {
    a -= 2.54;
    d = 3.75 * zoom;
    focus.y = b.y + 0.4;
  }
  look.lerp(focus, snap ? 1 : 1 - Math.exp(-7 * dt));
  eye.set(
    (view === 1 ? b.x : p.x) + Math.sin(a) * d,
    p.y + [5.55, 3.9, 14, 4, 3, 4, 5, 5][view] * zoom + vertical,
    (view === 1 ? b.z : p.z) + Math.cos(a) * d,
  );
  if (p.i === 2 && view === 0 && !home) {
    eye.x += focus.x - p.x;
    eye.z += focus.z - p.z;
  }
  if (p.i === 2 && view === 1) eye.y = b.y + 3.12 * zoom + vertical;
  for (let [x, z, radius] of obstacles) {
    let dx = eye.x - x,
      dz = eye.z - z,
      t = Math.hypot(dx, dz);
    if (t < radius + 1.4 && t > 0.001) {
      eye.x += (dx / t) * (radius + 1.4 - t);
      eye.z += (dz / t) * (radius + 1.4 - t);
    }
  }
  camera.position.lerp(eye, snap ? 1 : 1 - Math.exp(-6 * dt));
  snap = false;
  for (let i = 1; i <= 12; i++) {
    let t = i / 12,
      g = ground(
        look.x * (1 - t) + camera.position.x * t,
        look.z * (1 - t) + camera.position.z * t,
      );
    camera.position.y = Math.max(
      camera.position.y,
      (g + 0.22 - look.y * (1 - t)) / t,
    );
  }
  if (!Number.isFinite(camera.position.lengthSq() + look.lengthSq())) {
    snap = true;
    look.set(0, 1, 0);
    camera.position.set(0, 7, 13);
    log("camera");
  }
  if (p.pulse > 0.06) camera.position.y += 0.017 * Math.sin(151 * p.pulse);
  camera.lookAt(look);
  if (view === 3 && !home) {
    let a = p.a + (p.i === 2 ? p.slew : 0),
      side = p.i === 2 ? -0.83 : 0,
      d = [0.13, -0.34, 0.55, 1.67, -0.1, -0.27, 0.4, 0.03][p.i];
    camera.position.set(
      p.x - Math.sin(a) * d + Math.cos(a) * side,
      p.y +
        [2.72, 2.84, 2.9, 2.6, 2.69, 2.72, 1.67, 1.87][p.i] +
        p.bounce * 0.14,
      p.z - Math.cos(a) * d - Math.sin(a) * side,
    );
    camera.lookAt(
      camera.position.x - 7 * Math.sin(a + orbit),
      camera.position.y - 2 - vertical,
      camera.position.z - 7 * Math.cos(a + orbit),
    );
  }
  camera.updateMatrixWorld();
  let dumping = p.tilt < -0.38 && p.load > 0;
  grainCount = gritPass(p, b, paused ? 0 : Math.min(0.05, dt), quality);
  debris.count = falling.length ? 36 : 0;
  for (let i = 0; i < debris.count; i++) {
    let f = (performance.now() / 550 + i * 0.618) % 1,
      u = Math.sin(i * 61) * 1.1,
      v = 0.15 + 0.63 * f;
    let x = b.x + u * Math.cos(b.a) - v * Math.sin(b.a),
      z = b.z - u * Math.sin(b.a) - v * Math.cos(b.a),
      g = ground(x, z);
    particle.position.set(
      x,
      dumping ? b.y + (g - b.y) * f * f : g + 0.32 * Math.sin(f * Math.PI),
      z,
    );
    if (falling.length) {
      let q = falling[i % falling.length],
        t = q.age / q.dur,
        dist =
          (q.from === 3 ? -1 : 1) *
          t *
          (q.bed ? 0.17 : 0.38 + (0.89 * ((i * 19) % 31)) / 31),
        side = Math.sin(i * 64) * q.w * 0.75;
      particle.position.set(
        q.x + side * Math.cos(q.a) - dist * Math.sin(q.a),
        q.y - 4.905 * q.age * q.age,
        q.z - side * Math.sin(q.a) - dist * Math.cos(q.a),
      );
    }
    particle.scale.setScalar(0.45 + 0.22 * (i % 6));
    particle.rotation.set(i, f * 9, i * f);
    particle.updateMatrix();
    debris.setMatrixAt(i, particle.matrix);
  }
  debris.instanceMatrix.needsUpdate = true;
  let wet = surface(b.x, b.z).name === "Mud";
  debris.material.color.setHex(
    falling[0]?.stone > falling[0]?.q * 0.48
      ? 0x8e939b
      : wet
        ? 0x503621
        : 0x805835,
  );
  dust.count =
    wet || quality === 0
      ? 0
      : Math.min(24, Math.floor(p.work * 7 + Math.abs(p.v) * 1.6));
  for (let i = 0; i < dust.count; i++) {
    let f = (performance.now() / 960 + i * 0.618) % 1,
      u = Math.sin(i * 18) * 1.23,
      v = p.work > 0.1 ? 0.14 : -4.5;
    particle.position.set(
      b.x + u * Math.cos(b.a) - v * Math.sin(b.a) + f * 0.54,
      p.y + 0.1 + f * 0.78,
      b.z - u * Math.sin(b.a) - v * Math.cos(b.a) + f * 0.24,
    );
    particle.scale.setScalar(0.3 + Math.sin(f * Math.PI) * 2.1);
    particle.updateMatrix();
    dust.setMatrixAt(i, particle.matrix);
  }
  particle.scale.setScalar(1);
  dust.instanceMatrix.needsUpdate = true;
  let loaded = p.source > 0.5,
    aim = (loaded ? -10 : 5) - origin.z,
    dist = Math.hypot(b.x + origin.x, b.z - aim);
  marker.set(-origin.x, loaded ? 1.42 : 1.82, aim).project(camera);
  let m = $("mark");
  m.hidden =
    p.blade ||
    p.won ||
    marker.z > 1 ||
    Math.abs(marker.x) > 0.89 ||
    Math.abs(marker.y) > 0.8;
  m.style.left = 50 + 53 * marker.x + "%";
  m.style.top = 50 - 53 * marker.y + "%";
  m.style.color = loaded ? "#62ffe6" : "#ffc025";
  m.textContent = (loaded ? "TRENCH" : "SOIL") + " · " + dist.toFixed(1) + " m";
  let count = Math.min(goal, p.delivered, filled());
  $("title").textContent =
    "PINE CUT　 /　 " +
    (p.won ? "COMPLETE" : count.toFixed(2) + " / " + goal + " m³");
  $("bar").style.width = (100 * count) / goal + "%";
  $("hint").textContent =
    performance.now() < until
      ? notice
      : p.blade
        ? p.lift > 0.05
          ? "Lower blade to push soil"
          : "Drive to push · Lift to release"
        : p.won
          ? "Trench filled · Free drive"
          : p.mode === "dump"
            ? "Unloading…"
            : p.mode === "carry"
              ? "Curling and lifting…"
              : loaded && dist < 0.8 && p.lift > 0.18
                ? "Stop here · Tap Dump"
                : p.stop
                  ? "Release Drive, then drive again"
                  : loaded && p.lift > 0.15
                    ? "Drive to the teal trench"
                    : p.lift > 0.05
                      ? "Lower to dig · Press to level"
                      : "Drive through the yellow pile";
  $("speed").textContent =
    Math.round(Math.abs(p.v) * 3.6) +
    " km/h · " +
    (Math.abs(p.slip) > 0.32 ? "Slip" : surface(p.x, p.z).name);
  $("load").textContent = p.blade
    ? "Blade · " + Math.round(p.lift * 100) + "%"
    : p.load.toFixed(2) + " / " + p.cap.toFixed(2) + " m³";
  $("gears").textContent = input.gear > 0 ? "D" : input.gear < 0 ? "R" : "N";
  $("gas").textContent =
    input.gear > 0 ? "Drive" : input.gear < 0 ? "Reverse" : "Neutral";
  $("swap").textContent = p.blade ? "Bucket" : "Blade";
  $("dump").textContent = p.blade ? "Lift" : "Dump";
  $("fps").textContent =
    (fps || "–") + " FPS　·　" + $("preset").options[quality].text;
  $("press").hidden = p.blade;
  $("press").classList.toggle("hot", p.flat);
  $("lights").classList.toggle("hot", !!p.lights);
  if (p.flat)
    $("hint").textContent = p.pressure
      ? "Leveling · " + Math.round(p.pressure) + " kPa"
      : p.lift > 0.01
        ? "Lowering flat bucket"
        : "Flat bucket · Drive slowly";
  $("speed").textContent +=
    " · " +
    Math.round(p.rpm) +
    " rpm" +
    (p.i === 2 ? " · " + (p.travel ? (p.low ? "L" : "H") : "WORK") : "") +
    (p.pressure ? " · " + Math.round(p.pressure) + " kPa" : "");
  hudMachine(b);
  if (p.solidV || p.head)
    $("load").textContent =
      (p.head || "Cargo") +
      " · " +
      (p.load + p.solidV).toFixed(2) +
      " m³ · " +
      (p.cargo + p.solidT).toFixed(2) +
      " t";
  if (p.head && !p.travel)
    $("hint").textContent =
      p.head === "Grapple"
        ? p.closed
          ? "Grip closed · Open to release"
          : "Lower onto log or stone · Grip"
        : p.firing
          ? p.pulse
            ? "Impact · 275 kPa"
            : "Lower onto target"
          : "Tap Run · Lower onto target";
  else if (p.i === 2 && p.pressure > 1)
    $("hint").textContent =
      "Bucket contact · " + Math.round(p.pressure) + " kPa";
  $("pumpBar").style.width = Math.round(100 * (p.hyd || 0)) + "%";
  const X = p.x + origin.x,
    Z = p.z + origin.z;
  if (Math.max(Math.abs(X), Math.abs(Z)) > 36) {
    $("title").textContent =
      regions[cell(X, Z)].toUpperCase() +
      "  /  " +
      (X / 1000).toFixed(2) +
      " E  " +
      (-Z / 1000).toFixed(2) +
      " N  km";
    $("mark").hidden = true;
  }
  audioFrame(camera, view);
  if (home || garage) {
    let a = garage
      ? orbit
      : -2.72 + 0.12 * Math.sin(performance.now() * 0.00018);
    let d = garage ? (inspection ? 5.3 : 10.6) * zoom : 9.5;
    let dx = p.x,
      dz = p.z;
    camera.position.set(
      dx + Math.sin(a) * d,
      p.y +
        (garage ? Math.max(1.3, (inspection ? 1.48 : 4.6) + vertical) : 3.63),
      dz + Math.cos(a) * d,
    );
    camera.lookAt(
      dx - d * 0.315 * Math.cos(a),
      p.y + (inspection ? 0.92 : 1.46),
      dz + d * 0.315 * Math.sin(a),
    );
    camera.updateMatrixWorld();
  }
  if (p.engine === false || p.park || p.precise)
    $("hint").textContent = !p.engine
      ? "Engine off · More"
      : p.park
        ? "Parking brake · More"
        : "Precision mode";
  nav(options.nav && !home && !garage);
  r.render(scene, camera);
  badge.hidden = !debug || home || garage;
  if (!badge.hidden)
    badge.textContent = [
      fps +
        " fps  " +
        (1000 / (fps || 1)).toFixed(1) +
        " ms  CPU physics " +
        physicsTime.toFixed(2) +
        " ms",
      "64 tiles  13.3 MiB terrain arrays  " + r.info.render.calls + " draws",
      "origin " +
        origin.x +
        ", " +
        origin.z +
        "   debris " +
        (grainCount + debris.count),
      "steer " +
        (p.steer * 100).toFixed(0) +
        "%   yaw " +
        (p.yaw || 0).toFixed(2) +
        " rad/s",
      ...(p.contacts || []).map(
        (q) =>
          q.x.toFixed(1) +
          " / " +
          q.z.toFixed(1) +
          " m   " +
          (1000 * q.travel).toFixed(0) +
          " mm  " +
          (q.force / 1000).toFixed(1) +
          " kN",
      ),
    ].join("\n");
}
let last = performance.now(),
  acc = 0,
  clock = last,
  frames = 0,
  saved = last;
let previous = 0,
  deadline = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (lost || document.hidden || innerWidth < innerHeight) {
    last = now;
    return;
  }
  const period = 1000 / (options.battery ? 30 : options.fps);
  if (now + 1 < deadline && !pending) return;
  deadline = Math.max(deadline + period, now + period * 0.42);
  let dt = clamp((now - last) * 0.001, 0, 0.2);
  last = now;
  if (dt > 0.1) log("slow", dt);
  if (paused && !pending) return;
  if (!paused && !home && !garage) {
    let tic = performance.now();
    acc += dt;
    while (acc >= 1 / 60) {
      stepSim(1 / 60, obstacles);
      if (!Number.isFinite(p.x + p.y + p.z + p.a + p.v + p.lift + p.tilt)) {
        recover();
        log("recovered");
      }
      acc -= 1 / 60;
    }
    physicsTime = performance.now() - tic;
  }
  if (!home || options.motion || pending || snap) draw(dt);
  frames++;
  if (now - clock >= 1800) {
    fps = Math.round((frames * 1000) / (now - clock));
    frames = 0;
    clock = now;
    let side =
      fps < Math.min(28, options.fps * 0.8)
        ? -1
        : fps >= options.fps * 0.94
          ? 1
          : 0;
    streak = side * streak > 0 ? streak + side : side;
    if (!home && options.adaptive && (streak <= -2 || streak >= 4)) {
      let next = clamp(scale + (side < 0 ? -0.09 : 0.045), 0.55, 1);
      streak = 0;
      if (next !== scale) {
        scale = next;
        resize();
      }
    }
  }
  if (home || garage) return;
  if (now - saved > 12000) {
    save();
    saved = now;
  }
  if (!p.free && p.won && !celebrated && !p.mode) {
    celebrated = true;
    pause(true, "Trench filled");
  }
}
openStore().finally(() => {
  resetObstacles();
  startMenu();
  requestAnimationFrame(frame);
});
