const fs=require("fs"),{chromium}=require("playwright")
;(async()=>{
let label=process.argv[2]||'after'
fs.mkdirSync(label,{recursive:true})
const src=fs.readFileSync('main.js','utf8')+`
window.take=(i,v,t)=>{
 if(i!==p.i)switchTo(i)
 if(t==="road"){input.drive=1;for(let k=0;k<154;k++)stepSim(1/60);input.drive=0}
 snap=true;draw(.016)
 v[0]-=origin.x;v[2]-=origin.z;v[3]-=origin.x;v[5]-=origin.z;camera.position.set(...v.slice(0,3));camera.lookAt(...v.slice(3))
 r.render(scene,camera)
 return r.domElement.toDataURL("image/jpeg",.95).split(",")[1]
}`
const code=require("esbuild").buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
fs.writeFileSync('shots.html',fs.readFileSync('index.html','utf8').replace('/*GAME*/',()=>code))
let browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:960,height:540}})
page.on('pageerror',e=>console.log(String(e)));page.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(-500))})
await page.addInitScript(()=>{localStorage.quality=1;localStorage.th4=JSON.stringify({adaptive:false,resolution:1});window.requestAnimationFrame=fn=>{window.go=fn;return 1}})
await page.goto("file://"+process.cwd()+"/shots.html",{timeout:160000})
await page.waitForFunction(()=>document.querySelector('#boot').hidden,null,{polling:200,timeout:120000})
await page.evaluate(()=>document.querySelector('#play').click())
for(let [name,i,...v] of [
['excavator',2,-1,3.3,12,5,1.8,8],['bucket',2,2.5,2.4,5,5,1.6,4],['hydraulics',2,1,4.3,6,5,3.3,6],['soil',2,2,1.5,3,0,.6,5],['gravel',2,7,1.75,-1,9,0,-4],['forest',2,0,4,-10,7,2,-32],['scene',2,-5,6,10,5,1.5,6],['loader',0,-6,3,18,0,1.6,14],['dozer',1,-11,3,8,-6,1.6,13],['truck',3,5,3.7,2,10,2,8],['grader',5,-16,3,15,-11,1.6,21],['pickup',6,9,2,15,6,1,19],['skid',7,14,2,12,11,1.2,16],['roller',4,0,3,16,-5,1.4,21],['road',4,-4,2,23,-5,0,20]]){
 const d=await page.evaluate(args=>take(...args),[i,v,name])
 fs.writeFileSync(label+'/'+name+'.jpg',Buffer.from(d,'base64'));console.log(name)
}
}finally{await browser.close();fs.unlinkSync('shots.html')}
})()
