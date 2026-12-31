const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  let browser = await chromium.launch({
    executablePath: process.env.CHROME || "/tmp/chromium",
    args: [
      "--no-sandbox",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  try {
    let page = await browser.newPage({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
    });
    page.on("pageerror", (e) => console.log(String(e)));
    page.on("console", (m) => console.log(m.text().slice(0, 200)));
    await page.addInitScript(() => {
      localStorage.quality = 0;
      localStorage.th4 = JSON.stringify({ resolution: 0.65, adaptive: false });
      localStorage["TerraHaul.PineCut.3"] = JSON.stringify({
        state: { load: 3.6, cargo: 5.58, lift: 0.4, tilt: 0.46 },
        changes: [],
        loose: [],
      });
      window.requestAnimationFrame = (fn) => {
        window.go = fn;
        return 1;
      };
    });
    await page.goto("file://" + process.cwd() + "/TerraHaul-11.1.html", {
      timeout: 150000,
    });
    await page.waitForFunction(
      () => document.getElementById("boot").hidden,
      null,
      { timeout: 120000, polling: 100 },
    );
    await page.evaluate(() => {
      document.getElementById("play").click();
      window.time = performance.now();
    });
    for (let i = 0; i < 12; i++) {
      if (i === 5 || i === 9)
        await page.setViewportSize({
          width: i === 5 ? 960 : 844,
          height: i === 5 ? 480 : 390,
        });
      const frameStart=performance.now()
      let out = await page.evaluate((i) => {
        if (i > 0 && i < 8) document.getElementById("cam").click();
        if (i === 8 || i === 10) {
          document.getElementById("fleet").click();
          document.querySelectorAll(".unit")[i === 8 ? 2 : 3].click();
        }
        if (i === 9 || i === 11) {
          let s = document.getElementById("preset");
          s.selectedIndex = i === 9 ? 1 : 0;
          s.onchange();
        }
        window.go((window.time += 500));
        let c = document.querySelector("canvas"),
          gl = c.getContext("webgl2"),
          data = new Uint8Array(c.width * c.height * 4);
        gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
        let sum = 0;
        for (let j = 0; j < data.length; j += 64)
          sum += data[j] + data[j + 1] + data[j + 2];
        return [
          c.width,
          c.height,
          (sum * 64) / data.length / 3,
          gl.getError(),
          window.frameEvents.slice(-2),
        ];
      }, i);
      console.log(i, JSON.stringify(out),"render and readback ms",Math.round(performance.now()-frameStart));
      assert(out[2] > 5 && out[3] === 0);
      if ([1, 3, 4, 5, 8, 10].includes(i))
        await page.screenshot({ path: "view-" + i + ".png", timeout: 120000 });
    }
  } finally {
    await browser.close();
  }
})();
