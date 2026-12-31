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
    const fs=require("fs")
    const code=require('esbuild').buildSync({stdin:{contents:fs.readFileSync("main.js","utf8")+"\nwindow.tick=n=>{while(n-->0)stepSim(1/60,obstacles);snap=true;draw(.016);return p.load}",resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
    fs.writeFileSync("shot-test.html",fs.readFileSync("index.html","utf8").replace("/*GAME*/",()=>code))
    await page.goto("file://"+process.cwd()+"/shot-test.html",{timeout:150000})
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
    let volume=await page.evaluate(()=>{document.getElementById("press").click();return tick(180)})
    console.log("after digging",volume)
    assert(volume>1.19)
    await page.screenshot({path:"dig.png",timeout:120000})
    await page.evaluate(()=>{document.getElementById("cut").click();document.getElementById("cam").click();tick(210)})
    await page.screenshot({path:"loaded.png",timeout:120000})
  } finally {await browser.close();require("fs").rmSync("shot-test.html",{force:true})}
})()
