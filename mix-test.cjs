const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/tmp/chromium",
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
  });
  try {
    const page = await b.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.setContent(
      "<input type=checkbox id=musicToggle><input id=trackChoice><input type=range id=trackVolume>",
    );
    const src = require("esbuild").buildSync({
      stdin: {
        contents: `
 import {initMusic,controlsMusic,musicState,sceneMusic} from './music'
 import {DirtTownAudioEngine} from './engine'
 window.run=async()=>{
 let ac=new AudioContext();await ac.resume();controlsMusic();initMusic(ac)
 const wait=t=>new Promise(r=>setTimeout(r,t))
 let results=[]
 for(let j=0;j<3;j++){await sceneMusic(j,true);await wait(500);results.push(musicState())}
 trackChoice.value="1";trackChoice.oninput();await wait(1400);results.push(musicState())
 musicToggle.checked=false;musicToggle.oninput();await wait(800);results.push(musicState())
 let a=new DirtTownAudioEngine();a.init(ac)
 for(let i of [0,1,2,4]){
 a.startEngine("m","diesel",i)
 a.pitch=[1,.7,.82,.74,.92][i]
 let loop=a.loops.m
 let row=[]
 for(let rpm of [0,.9]){a.updateEngine("m",{rpm,load:rpm});await wait(420);row.push(loop.osc1.frequency.value)}
 results.push(row);a.stopEngine("m")
 }
 return results
 }`,
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
    }).outputFiles[0].text;
    await page.addScriptTag({ content: src });
    let r = await page.evaluate(() => run());
    console.log(r, errors);
    assert.deepEqual(
      r.slice(0, 4).map((x) => x[0]),
      [0, 1, 2, 1],
    );
    assert(r[4][1] < 0.001);
    assert(new Set(r.slice(5).map((x) => Math.round(x[0]))).size === 4);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
