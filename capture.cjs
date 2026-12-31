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
      localStorage.th4 = JSON.stringify({ resolution: 1, adaptive: false });
      window.requestAnimationFrame = (fn) => {
        window.go = fn;
        return 1;
      };
    });
    await page.goto(
      "file://" +
        process.cwd() +
        (process.argv[2] === "before"
          ? "/../world/TerraHaul-6.2.html"
          : "/TerraHaul-11.1.html"),
      {
        timeout: 150000,
      },
    );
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
      document.getElementById("fleet").click();
      document.querySelectorAll(".unit")[2].click();
      window.go((window.time += 500));
    });
    const tag = process.argv[2] || "after";
    if (tag === "Breaker")
      await page.evaluate(() => {
        document.getElementById("quick").click();
        [...document.querySelectorAll("#quickMenu button")]
          .find((e) => e.textContent === "Site tools")
          .click();
        [...document.querySelectorAll("#fields button")]
          .find((e) => e.textContent === "Breaker")
          .click();
        window.go((window.time += 500));
      });
    await page.screenshot({ path: tag + ".png", timeout: 120000 });
    if (tag !== "before") {
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => {
          document.getElementById("cam").click();
          window.go((window.time += 500));
        });
        await page.screenshot({
          path: tag + "-" + i + ".png",
          timeout: 120000,
        });
      }
    }
  } finally {
    await browser.close();
  }
})();
