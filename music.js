import assets from "./assets.json";
const tracks = ["38.4.mp3", "40.mp3", "48.mp3"];
let context,
  output,
  playing,
  requested = 0,
  selection = "Auto",
  volume = 0.32,
  enabled = true,
  generation = 0;
const get = (k) => document.getElementById(k);
export function controlsMusic() {
  try {
    [selection, volume, enabled] = JSON.parse(localStorage.thMusic);
  } catch {}
  get("trackChoice").value = selection;
  get("trackVolume").value = volume * 100;
  get("musicToggle").checked = enabled;
  for (let k of ["trackChoice", "musicToggle", "trackVolume"])
    get(k).oninput = () => {
      selection = get("trackChoice").value;
      enabled = get("musicToggle").checked;
      volume = get("trackVolume").value / 100;
      try {
        localStorage.thMusic = JSON.stringify([selection, volume, enabled]);
      } catch {}
      sceneMusic(requested, true);
    };
  document.addEventListener("visibilitychange", () =>
    sceneMusic(requested, true),
  );
}
export function initMusic(ac) {
  context = ac;
  output = ac.createGain();
  output.gain.value = 0;
  output.connect(ac.destination);
  sceneMusic(requested, true);
}
export async function sceneMusic(index, force = false) {
  if (!force && requested === index) return;
  requested = index;
  if (!context) return;
  let id = ++generation,
    choice = selection === "Auto" ? index : +selection;
  const on = enabled && !document.hidden;
  output.gain.setTargetAtTime(
    on ? volume * (index === 2 ? 0.27 : 0.66) : 0,
    context.currentTime,
    0.11,
  );
  if (!on || playing?.choice === choice) return;
  const raw = atob(assets[tracks[choice]]),
    bytes = new Uint8Array(raw.length);
  for (let j = 0; j < bytes.length; j++) bytes[j] = raw.charCodeAt(j);
  const buf = await context.decodeAudioData(bytes.buffer);
  if (id !== generation) return;
  const src = context.createBufferSource(),
    gain = context.createGain(),
    t = context.currentTime;
  src.buffer = buf;
  src.loop = true;
  src.connect(gain).connect(output);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(1, t + 1.2);
  src.start();
  if (playing) {
    playing.gain.gain.cancelScheduledValues(t);
    playing.gain.gain.setTargetAtTime(0, t, 0.24);
    playing.src.stop(t + 1.4);
  }
  playing = { choice, src, gain };
}
export function musicState() {
  return [playing?.choice, output?.gain.value, enabled];
}
