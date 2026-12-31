const { chromium } = require("playwright"),
  fs = require("fs"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/tmp/chromium",
    args: [
      "--no-sandbox",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  try {
    let page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      hasTouch: true,
      isMobile: true,
    });
    let errors = [];
    page.on("pageerror", (e) => {
      console.log(e);
      errors.push(String(e));
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    // Test build uses real pointer events and fixed physics, skips GPU draws.
    let code = require("esbuild").buildSync({
      stdin: {
        contents:
          fs.readFileSync("main.js", "utf8") +
          `
import {telemetry} from "./sound";import {mass,density,pour} from "./soil";import {tip} from "./excavator";window.test={mass,density,pour,tip,telemetry,get p(){return p},input,keys,save,restore,restart,tool,step(n){for(let i=0;i<n;i++)stepSim(1/60,obstacles);draw(.016)},get zoom(){return zoom}}`,
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
    }).outputFiles[0].text;
    fs.writeFileSync(
      "touch-test.html",
      fs.readFileSync("index.html", "utf8").replace("/*GAME*/", () => code),
    );
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => 0;
      for (let k of [
        "drawArrays",
        "drawElements",
        "clear",
        "drawElementsInstanced",
      ])
        WebGL2RenderingContext.prototype[k] = () => {};
    });
    await page.goto("file://" + process.cwd() + "/touch-test.html", {
      timeout: 100000,
    });
    let client = await page.context().newCDPSession(page);
    let touch = (type, touchPoints) =>
      client.send("Input.dispatchTouchEvent", { type, touchPoints });
    let end = () => touch("touchEnd", []);
    let step = (n) =>
      page.evaluate((n) => {
        test.step(n);
        return test.p;
      }, n);
    let pos = async (id, u = 0, v = 0, i = 1) => {
      let b = await page.locator("#" + id).boundingBox();
      return {
        x: b.x + b.width * (0.5 + u),
        y: b.y + b.height * (0.5 + v),
        id: i,
      };
    };
    let tap = async (id) => {
      let point = await pos(id);
      await touch("touchStart", [point]);
      await end();
      await page.waitForTimeout(80);
    };
    await page.waitForFunction(
      () => document.getElementById("boot").hidden,
      null,
      { polling: 100, timeout: 90000 },
    );
    await tap("play");
    await step(1);
    for (let [width, height] of [
      [1280, 720],
      [1600, 720],
      [1920, 1080],
      [2400, 1080],
      [844, 390],
      [640, 360],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(120);
      let problems = await page.evaluate(() => {
        let b = [...document.querySelectorAll("#ui button,.stick,#job,#data")]
          .filter((e) => e.offsetWidth)
          .map((e) => [e.id, e.getBoundingClientRect()]);
        let issues = [];
        for (let [name, a] of b) {
          if (
            a.left < 0 ||
            a.right > innerWidth ||
            a.top < 0 ||
            a.bottom > innerHeight
          )
            issues.push(name);
          for (let [n, c] of b)
            if (
              n !== name &&
              c.left < a.right &&
              c.right > a.left &&
              c.top < a.bottom &&
              c.bottom > a.top
            )
              issues.push([name, n]);
        }
        return issues;
      });
      console.log(width, height, problems);
      assert.deepEqual(problems, []);
      let pts = [
        await pos("drive", -0.34, 0, 1),
        await pos("gas", 0, 0, 2),
        await pos("hyd", -0.2, -0.31, 3),
      ];
      await touch("touchStart", pts);
      let p = await step(30);
      console.log("turn speed lift curl", p.steer, p.v, p.lift, p.tilt);
      assert(p.steer > 0 && p.v > 0 && p.lift > 0.18 && p.tilt > 0);
      await end();
      await page.evaluate(() => test.restart());
    }
    await page.waitForFunction(() => test.telemetry.ready, null, {
      polling: 150,
      timeout: 60000,
    });
    let audio = await page.evaluate(() => {
      const state = () => JSON.parse(JSON.stringify(test.telemetry));
      test.restart();
      test.step(2);
      let idle = state();
      test.keys.add("w");
      test.step(115);
      let fast = state();
      test.keys.clear();
      test.input.lift = 1;
      test.step(5);
      let lift = state();
      test.restart();
      test.p.x = 4;
      test.p.z = 4;
      test.keys.add("w");
      test.step(45);
      let mud = state(),
        mv = test.p.v;
      test.restart();
      test.p.x = 9;
      test.p.z = 4;
      test.keys.add("w");
      test.step(45);
      let gravel = state(),
        gv = test.p.v;
      test.restart();
      test.step(1);
      return {
        idle: idle.pull,
        fast: fast.pull,
        hyd: lift.pump,
        mud: mud.mud,
        gravel: gravel.gravel,
        mv,
        gv,
        state: fast.state,
        memory: performance.memory?.usedJSHeapSize,
      };
    });
    console.log("sound", audio);
    assert(
      audio.fast[1] > audio.idle[1] &&
        audio.hyd[0] > 0.1 &&
        audio.mud[0] > 0 &&
        audio.gravel[0] > 0 &&
        audio.mv < audio.gv &&
        audio.state === "running",
    );
    await tap("press");
    await step(120);
    assert((await step(1)).flat);
    await page.evaluate(() => test.restart());
    await tap("cut");
    await step(70);
    async function drive(n) {
      await touch("touchStart", [await pos("gas")]);
      let p = await step(n);
      await end();
      return p;
    }
    let p = await drive(400);
    assert(p.load > 3.59);
    await step(80);
    await page.evaluate(() => {
      test.save();
      test.restart();
      test.restore();
    });
    p = await step(5);
    assert(p.load > 3.59);
    p = await drive(510);
    console.log("dock", p.z, p.stop);
    assert(p.stop);
    await step(5);
    await tap("dump");
    p = await step(275);
    assert(p.won);
    await tap("pause");
    assert(await page.locator("#sheet").isVisible());
    await tap("again");
    await tap("swap");
    assert((await step(1)).blade);
    await tap("reset");
    await tap("cam");
    await step(10);
    await touch("touchStart", [
      { x: 300, y: 150, id: 1 },
      { x: 400, y: 150, id: 2 },
    ]);
    await touch("touchMove", [
      { x: 280, y: 150, id: 1 },
      { x: 420, y: 150, id: 2 },
    ]);
    await end();
    assert((await page.evaluate(() => test.zoom)) < 1);
    console.log("mission, persistence, blade swap and pinch passed", errors);
    await tap("fleet");
    await page.evaluate(() => document.querySelectorAll(".unit")[2].click());
    const old = await step(2);
    await tap("data");
    assert(await page.locator("#wheel").isVisible());
    await page.evaluate(() => document.querySelector("#wheel .hot").click());
    assert.equal(old.i, 2);
    assert(!(await page.locator("#gas").isVisible()));
    await touch("touchStart", [
      await pos("drive", -0.25, -0.24, 1),
      await pos("hyd", -0.25, -0.24, 2),
    ]);
    let next = await step(15);
    await end();
    console.log(
      "extend swing lower curl",
      next.arm - old.arm,
      next.slew - old.slew,
      next.lift - old.lift,
      next.tilt - old.tilt,
    );
    assert(
      next.arm > old.arm &&
        next.slew > old.slew &&
        next.lift < old.lift &&
        next.tilt > old.tilt,
    );
    await page.evaluate(() => {
      Object.assign(test.p, {
        tilt: 0,
        arm: 0.6,
        slew: 0,
        lift: 0.18,
        mode: "",
      });
      let q = test.tip(test.p, 0, [0.3, -1.13]);
      test.pour({ x: q.x, z: q.z + 0.85, a: 0 }, 0.54, 0.837);
      window.pre = test.density.slice();
    });
    await touch("touchStart", [await pos("hyd", 0, -0.45, 1)]);
    let pressed = await step(120);
    await end();
    let gain = await page.evaluate(() =>
      test.density.reduce((m, v, i) => Math.max(m, v - pre[i]), 0),
    );
    console.log(
      "downward touch pressure, density gain, load",
      pressed.pressure,
      gain,
      pressed.load,
    );
    assert(pressed.pressure > 0 && gain > 0.01 && pressed.load === 0);
    await tap("swap");
    let start = await step(1);
    assert(start.travel);
    await touch("touchStart", [
      await pos("drive", 0, -0.31, 1),
      await pos("hyd", 0, 0.31, 2),
    ]);
    let pivot = await step(60);
    await end();
    console.log("pivot", pivot.a - start.a, pivot.v);
    assert(Math.abs(pivot.a - start.a) > 0.1 && Math.abs(pivot.v) < 0.05);
    await tap("press");
    let brake = await step(2);
    assert(brake.park);
    await touch("touchStart", [await pos("drive", 0, -0.31, 1)]);
    let locked = await step(60);
    await end();
    assert.equal(locked.a, brake.a);
    console.log("excavator work travel park passed", errors);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    fs.rmSync("touch-test.html", { force: true });
  }
})();
