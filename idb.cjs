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
import {telemetry} from "./sound";window.test={telemetry,p,input,keys,save,restore,restart,tool,step(n){for(let i=0;i<n;i++)stepSim(1/60,obstacles);draw(.016)},get zoom(){return zoom}}`,
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
    }).outputFiles[0].text;
    fs.writeFileSync(
      "idb-test.html",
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
    await page.goto("file://" + process.cwd() + "/idb-test.html", {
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
    const outcome=await page.evaluate(async()=>{
 const clicked=label=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent===label).click()
 clicked('Buckets');document.getElementById("fields").children[1].click()
 clicked("Atlas");clicked("Highlands");test.step(2)
 const q=await new Promise((resolve,reject)=>{
 const request=indexedDB.open("TerraHaul.Survey",1)
 request.onsuccess=()=>{
 const db=request.result
 const read=db.transaction("saves").objectStore("saves").getAll()
 read.onsuccess=()=>resolve(read.result.sort((a,b)=>b.stamp-a.stamp)[0])
 read.onerror=reject
 }
 request.onerror=reject
 })
 return [q.origin,q.state.kit,q.state.cap,document.getElementById("title").textContent]
 })
 console.log("IndexedDB",outcome);assert(outcome[1]===1&&outcome[2]===2.6&&outcome[3].includes("HIGHLANDS"))
 await page.evaluate(()=>{localStorage.removeItem('TerraHaul.PineCut.6')})
 await page.reload({timeout:150000})
 await page.waitForFunction(()=>document.getElementById('boot').hidden,null,{polling:100,timeout:120000})
 await tap("play");await step(1)
 let actual=await page.evaluate(()=>[test.p.kit,test.p.cap,document.getElementById('title').textContent])
 console.log('Recovered from IndexedDB',actual);assert(actual[0]===1&&actual[1]===2.6&&actual[2].includes('HIGHLANDS'))
 assert.deepEqual(errors,[])
 }finally{await browser.close();fs.rmSync("idb-test.html",{force:true})}
})()
