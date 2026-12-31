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
      viewport: { width: 1280, height: 720 },
      hasTouch: true,
      isMobile: true,
    });
    page.on("pageerror", (e) => console.log(String(e)));
    page.on("console", (m) => console.log(m.text().slice(0, 200)));
    await page.addInitScript(() => {
      localStorage.quality = 1;
      localStorage.th4 = JSON.stringify({ resolution: 0.88, adaptive: false });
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
    await page.evaluate(() => {
      document.getElementById("cam").click();
      window.go((window.time += 500));
    });
    await page.screenshot({
      path: "TerraHaul-11.1-Loader.png",
      timeout: 120000,
    });
    for (let label of ["Dunes", "Alpine woods", "Township", "Pine Cut"]) {
      let result = await page.evaluate((label) => {
        const click = (text) =>
          [...document.querySelectorAll("button")]
            .find((el) => el.textContent === text)
            .click();
        if (label === "Dunes") click("Mini map");
        click("Atlas");
        click(label);
        window.go((window.time += 400));
        return [
          document.getElementById("title").textContent,
          document.getElementById("panel").hidden,
          document.querySelector("canvas").getContext("webgl2").getError(),
        ];
      }, label);
      console.log(label, result);
      assert(result[1] && result[2] === 0);
      await page.screenshot({
        path: label.replace(" ", "-") + ".png",
        timeout: 120000,
      });
    }
  } finally {
    await browser.close();
  }
})();
