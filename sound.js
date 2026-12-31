import { initMusic, controlsMusic, musicState } from "./music";
import { DirtTownAudioEngine } from "./engine";
const motor = new DirtTownAudioEngine();
let cabin;
import { parked, stats } from "./fleet";
import bank from "./bank.json";
import { clamp, surface } from "./soil";
import { p, keys, input, tool } from "./sim";
let hornPending = false,
  ac,
  master,
  ready = false,
  off = false,
  last = {},
  nextBird = 0,
  nextBeep = 0,
  hit = 0,
  rumble = 0,
  prevGear = 1;
const channels = {},
  buffers = {},
  loops = {},
  sources = {},
  levels = {
    Engine: 0.75,
    Tools: 0.8,
    Ground: 0.66,
    Forest: 0.46,
    Haptics: 0.48,
  };
export const telemetry = {};
const $ = (s) => document.getElementById(s);
function smooth(param, value, t = 0.075) {
  param.setTargetAtTime(value, ac.currentTime, t);
}
function vibrate(ms) {
  if (levels.Haptics && performance.now() > rumble) {
    navigator.vibrate?.(Math.round(ms * levels.Haptics));
    rumble = performance.now() + 180;
  }
}
function one(name, volume = 1, bus = "Tools", rate = 1) {
  if (!ready || !buffers[name]) return;
  let src = ac.createBufferSource(),
    g = ac.createGain();
  src.buffer = buffers[name];
  src.playbackRate.value = rate;
  g.gain.value = volume;
  src.connect(g).connect(sources[bus]);
  src.start();
}
function loop(name, bus, key = name) {
  let src = ac.createBufferSource(),
    g = ac.createGain();
  src.buffer = buffers[name];
  src.loop = true;
  g.gain.value = 0;
  src.connect(g).connect(sources[bus]);
  src.start();
  loops[key] = { src, g };
}
function mix(name, v, rate = 1) {
  smooth(loops[name].g.gain, v);
  smooth(loops[name].src.playbackRate, rate);
  telemetry[name] = [v, rate];
}
function ignite() {
  one("start", 0.77, "Engine");
  vibrate(55);
}
async function open() {
  if (ac) {
    if (ac.state === "suspended") ac.resume();
    return;
  }
  if (!window.AudioContext) return;
  ac = new AudioContext();
  initMusic(ac);
  ac.resume();
  master = ac.createGain();
  master.gain.value = 0.84;
  const limit = ac.createDynamicsCompressor();
  limit.threshold.value = -13;
  limit.ratio.value = 5;
  cabin = ac.createBiquadFilter();
  cabin.type = "lowpass";
  cabin.frequency.value = 19000;
  master.connect(cabin).connect(limit).connect(ac.destination);
  for (let name of ["Engine", "Tools", "Ground", "Forest"]) {
    let bus = (channels[name] = ac.createGain());
    bus.gain.value = levels[name];
    let pos = (sources[name] = ac.createPanner());
    pos.panningModel = "equalpower";
    pos.refDistance = name === "Forest" ? 18 : 7;
    pos.rolloffFactor = 0.62;
    pos.connect(bus).connect(master);
  }
  motor.init(ac, sources.Tools);
  motor.setMasterVolume(0.45);
  motor.engineBus = ac.createGain();
  motor.engineBus.gain.value = 0.76;
  motor.engineBus.connect(sources.Engine);
  for (const [name, encoded] of Object.entries(bank)) {
    let raw = atob(encoded),
      data = new Uint8Array(raw.length);
    for (let j = 0; j < data.length; j++) data[j] = raw.charCodeAt(j);
    buffers[name] = await ac.decodeAudioData(data.buffer);
  }
  for (let k of ["brake", "fan", "turbo"]) loop(k, "Engine");
  loop("pump", "Tools");
  for (let k of ["roll", "gravel", "mud", "splash", "scrape", "pour"])
    loop(k, "Ground");
  loop("wind", "Forest");
  loop("pump", "Tools", "swing");
  buffers.vibrator = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const signal = buffers.vibrator.getChannelData(0);
  for (let j = 0; j < signal.length; j++) {
    let a = (2 * Math.PI * 32 * j) / ac.sampleRate;
    signal[j] =
      Math.sin(a) * 0.65 + Math.sin(a * 2) * 0.25 + Math.sin(a * 4) * 0.095;
  }
  loop("vibrator", "Tools", "drum");
  loop("splash", "Forest", "shower");
  loop("scrape", "Tools", "links");
  ready = true;
  telemetry.ready = true;
  if (!off) {
    ignite();
    if (hornPending) one("horn", 0.68);
    hornPending = false;
  }
}
export function initSound() {
  controlsMusic();
  for (let name in levels) {
    try {
      levels[name] = Number(localStorage["mix" + name] ?? levels[name]);
    } catch {}
    let row = document.createElement("label");
    row.textContent = name;
    let field = document.createElement("input");
    field.type = "range";
    field.value = levels[name] * 100;
    field.oninput = () => {
      levels[name] = field.value / 100;
      if (channels[name]) smooth(channels[name].gain, levels[name]);
      try {
        localStorage["mix" + name] = levels[name];
      } catch {}
    };
    row.append(field);
    $("mix").append(row);
  }
  for (let evt of ["pointerdown", "keydown"])
    window.addEventListener(evt, open, { capture: true });
  $("horn").onpointerdown = () => {
    if (ready) one("horn", 0.68);
    else hornPending = true;
  };
}
export function hush(v) {
  off = v;
  if (v) {
    motor.silence();
    last.unit = null;
  } else if (ac?.state === "suspended") ac.resume();
  if (!ready) return;
  if (v) {
    one("stop", 0.56, "Engine");
    for (let key in loops) mix(key, 0);
  } else ignite();
}
export function audioFrame(camera, view) {
  if (!ready || off) return;
  let now = ac.currentTime,
    eye = camera.position,
    direction = camera.getWorldDirection(camera.position.clone());
  ac.listener.setPosition(eye.x, eye.y, eye.z);
  ac.listener.setOrientation(direction.x, direction.y, direction.z, 0, 1, 0);
  let b = tool();
  sources.Engine.setPosition(
    p.x + Math.sin(p.a) * 2,
    p.y + 1.8,
    p.z + Math.cos(p.a) * 2,
  );
  sources.Tools.setPosition(b.x, b.y + 0.6, b.z);
  sources.Ground.setPosition(p.x, p.y, p.z);
  sources.Forest.setPosition(-13, 5, -21);
  const speed = clamp(Math.abs(p.v) / 5, 0, 1),
    load = clamp(p.work / 6 + p.cargo * 0.047, 0, 1),
    rpm = clamp((p.rpm - 760) / 1400, 0, 1),
    mat = surface(p.x, p.z).name;
  let wet = mat === "Mud",
    gravel = mat === "Gravel",
    press = clamp(p.pressure / 80, 0, 1),
    drag = clamp(p.work / 6, 0, 1),
    pour = p.load && (p.tilt < -0.39 || (p.i === 3 && p.lift > 0.4));
  const pitch = [1, 0.7, 0.82, 0.74, 0.92, 0.84, 1.32, 1.17][p.i];
  smooth(cabin.frequency, view === 3 ? 1750 : 19000);
  if (last.unit !== p.i) {
    motor.silence();
    last = { unit: p.i, load: p.load, kit: p.kit, blade: p.blade, won: p.won };
    motor.startEngine("active", p.i === 6 ? "pickup" : "diesel", p.i);
  }
  motor.pitch = pitch;
  motor.updateEngine("active", {
    rpm,
    load: Math.max(load, p.hyd || 0),
    reversing: p.v < -0.1,
  });
  if (p.load > last.load + 0.00001) motor.play("dirt_scoop", 0.56);
  if (p.load < last.load - 0.00001) motor.play("gravel_dump", 0.37);
  if (p.kit !== last.kit || p.blade !== last.blade)
    motor.play("attachment_lock");
  if (!last.won && p.won) motor.play("achievement");
  if (p.vibrate && !last.shaking) motor.play("roller_thud");
  if (p.winch && !last.winch) motor.play("tow_chain");
  if (wet && !last.wet && speed > 0.04) motor.play("mud_squelch");
  if (p.work > 0.2 && !last.working && (p.blade || p.i === 1 || p.i === 5))
    motor.play("blade_scrape");
  Object.assign(last, {
    load: p.load,
    kit: p.kit,
    blade: p.blade,
    won: p.won,
    wet,
    working: p.work > 0.2,
    winch: p.winch,
    shaking: p.vibrate,
  });
  if (last.beacon !== undefined && last.beacon !== p.beacon)
    one("shift", 0.26, "Tools", 1.6);
  if (last.park !== undefined && last.park !== p.park)
    motor.play("air_brake", 0.5);
  last.beacon = p.beacon;
  last.park = p.park;
  if (parked[3].clatter && now > (last.bed || 0)) {
    one(
      parked[3].clatter === 2 ? "clank" : "knock",
      0.34,
      "Tools",
      0.75 + Math.random() * 0.48,
    );
    last.bed = now + 0.21;
    parked[3].clatter = 0;
  }
  mix("shower", stats.rain * 0.19, 0.83);
  mix("drum", p.i === 4 && p.vibrate ? 0.4 : 0, 1);
  mix(
    "links",
    [1, 2].includes(p.i) ? 0.24 * (speed + Math.abs(p.steer)) : 0,
    0.62 + speed * 0.49,
  );
  if ([1, 2].includes(p.i) && speed > 0.03 && now > (last.chain || 0)) {
    motor.play("track_clank", 0.27);
    last.chain = now + 0.062 / (speed + 0.13);
  }
  telemetry.pull = [
    motor.loops.active.groupGain.gain.value,
    motor.loops.active.baseFreq * pitch * (1 + rpm * 1.85),
  ];
  telemetry.music = musicState();
  mix("brake", p.throttle < 0.15 ? speed * 0.39 : 0, 0.66 + speed * 0.78);
  mix("turbo", (p.i === 3 ? 0.18 : 0.072) * rpm * rpm, 0.49 + rpm * 0.64);
  mix("fan", 0.08 + 0.08 * rpm, 0.78 + rpm * 0.55);
  mix(
    "pump",
    (p.i === 2 ? 0.52 : 0.33) * p.hyd + 0.047 * press,
    0.7 + 0.4 * p.hyd + 0.17 * load,
  );
  mix("roll", speed * 0.23, 0.56 + 0.72 * speed);
  mix("gravel", speed * (gravel ? 0.54 : wet ? 0 : 0.105), 0.6 + 0.63 * speed);
  mix(
    "mud",
    wet
      ? speed * 0.53 + press * 0.32
      : surface(b.x, b.z).name === "Mud"
        ? press * 0.37
        : 0,
    0.65 + 0.62 * speed,
  );
  mix("splash", wet ? speed * 0.26 : 0, 0.8 + 0.31 * speed);
  mix(
    "scrape",
    drag * (p.blade ? 0.59 : 0.39) + speed * press * 0.16,
    0.72 + 0.41 * speed,
  );
  mix("pour", pour ? 0.56 : 0, 0.92);
  mix("wind", 0.16);
  mix(
    "swing",
    p.i === 2 ? Math.min(0.27, Math.abs(input.turn) * 0.3) : 0,
    0.51 + Math.abs(input.turn) * 0.16,
  );
  if (now > nextBird) {
    one("bird", 0.126, "Forest", 0.77 + Math.random() * 0.47);
    nextBird = now + 6 + Math.random() * 11;
  }
  if (p.impact && !last.impact)
    one("creak", 0.23, "Tools", 0.7 + Math.random() * 0.3);
  last.impact = p.impact;
  if (last.hyd > 0.35 && p.hyd < 0.1) motor.play("hydraulic_hiss", 0.62);
  if (p.hyd > 0.3 && !(last.hyd > 0.3))
    one("creak", 0.26, "Tools", 0.85 + Math.random() * 0.35);
  let gear = p.v < -0.1 ? -1 : p.v > 0.1 ? 1 : input.gear;
  if (prevGear !== gear) {
    one("shift", 0.53);
    vibrate(32);
    prevGear = gear;
  }
  if (
    now > hit &&
    (p.impact ||
      (p.pressure && !last.pressure) ||
      drag > 0.6 ||
      (gravel && speed > 0.21))
  ) {
    one(
      p.impact || (p.pressure && !last.pressure) ? "clank" : "knock",
      0.18 + 0.21 * drag,
      "Tools",
      0.7 + Math.random() * 0.66,
    );
    vibrate(p.impact ? 66 : drag > 0.6 ? 45 : 22);
    hit = now + 0.29 + Math.random() * 0.48;
  }
  last.hyd = p.hyd;
  last.pressure = p.pressure;
  telemetry.state = ac.state;
}

export function effect(key) {
  if (!ready || off) return;
  if (key === "strike") motor.play("hydraulic_breaker", 0.87);
  else if (key === "metal") motor.play("boulder_clang", 0.87);
  else if (key === "break") motor.play("crusher_crunch", 0.76);
  else if (key === "crack") motor.play("tree_fall", 0.75);
  else if (key === "wood") one("creak", 0.51, "Tools", 0.55);
  else one("knock", 0.32, "Tools", 0.67);
}
