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
import {telemetry} from "./sound";import {seedObject,object,snapshot} from "./environment";window.test={seedObject,object,snapshot,ground,telemetry,p,input,keys,save,restore,restart,tool,step(n){for(let i=0;i<n;i++)stepSim(1/60,obstacles);draw(.016)},get zoom(){return zoom}}`,
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
    }).outputFiles[0].text;
    fs.writeFileSync(
      "breaker-test.html",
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
    await page.goto("file://" + process.cwd() + "/breaker-test.html", {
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
    await tap("fleet");
    await page.evaluate(() => document.querySelectorAll(".unit")[2].click());
    await tap("quick");
    await page.evaluate(() => {
      let clicked = (label) =>
        [...document.querySelectorAll("button")]
          .find((b) => b.textContent === label)
          .click();
      clicked("Site tools");
      clicked("Breaker");
      let p = test.p;
      p.arm = 0.63;
      p.lift = 0.64;
      test.step(2);
      let b = test.tool(),
        r = (b.y - test.ground(b.x, b.z) + 0.035) / 2;
      test.seedObject("fixture", "rock", b.x, b.y - r + 0.035, b.z, r, 0, true);
    });
    await tap("press");
    console.log(
      await page.evaluate(() => {
        test.step(65);
        return [
          test.p.head,
          test.p.firing,
          test.object("fixture"),
          test.save(),
        ];
      }),
    );
    assert(await page.evaluate(() => test.object("fixture").gone));
    await page.waitForTimeout(650);
    await page.evaluate(() => {
      localStorage.removeItem("TerraHaul.PineCut.6");
    });
    await page.reload({ timeout: 150000 });
    await page.waitForFunction(
      () => document.getElementById("boot").hidden,
      null,
      { polling: 100, timeout: 120000 },
    );
    await tap("play");
    await step(1);
    let actual = await page.evaluate(() => [
      test.p.head,
      test.object("fixture")?.gone,
      test.snapshot().objects.filter((o) => !o.gone && o.key.startsWith("part"))
        .length,
    ]);
    console.log("Reloaded from IndexedDB", actual);
    assert(actual[0] === "Breaker" && actual[1] && actual[2] >= 8);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    fs.rmSync("breaker-test.html", { force: true });
  }
})();
