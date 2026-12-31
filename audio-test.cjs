const fs = require("fs"),
  { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/tmp/chromium",
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
  });
  try {
    const page = await b.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const src = fs.readFileSync("engine.js", "utf8"),
      names = Array.from(
        fs
          .readFileSync("supplied/dirt_town_soundboard(1).html", "utf8")
          .matchAll(/sfx.play\('([^']+)'/g),
        (m) => m[1],
      );
    const all = [
      ...new Set([
        ...names,
        ...Array.from(src.matchAll(/case [\x27\x22]([^\x27\x22]+)[\x27\x22]/g), (m) => m[1]),
      ]),
    ];
    await page.addScriptTag({
      content: src.replace("export class", "window.Engine=class"),
    });
    let result = await page.evaluate(async (all) => {
      let a = new Engine();
      a.init();
      await a.ctx.resume();
      a.startEngine("a");
      a.updateEngine("a", { rpm: 0.75, load: 0.7, reversing: true });
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      let peak = 0;
      for (const name of all) {
        a.play(name);
        await wait(145);
        peak = Math.max(peak, a.voices.size);
      }
      a.silence();
      await wait(450);
      return [
        peak,
        a.timers.size,
        a.voices.size,
        Object.keys(a.loops).length,
        a.ctx.state,
      ];
    }, all);
    console.log({ names: names.length, all, result, errors });
    assert.equal(all.length, 26);
    assert.deepEqual(errors, []);
    assert(result[0] > 0 && result[0] <= 16);
    assert.deepEqual(result.slice(1), [0, 0, 0, "running"]);
  } finally {
    await b.close();
  }
})();
