const fs = require("fs");
fs.writeFileSync("assets.json",JSON.stringify(Object.fromEntries(fs.readdirSync("assets").map(k=>[k,fs.readFileSync("assets/"+k).toString("base64")]))))
fs.writeFileSync(
  "bank.json",
  JSON.stringify(
    Object.fromEntries(
      fs
        .readdirSync("bank")
        .filter((x) => x.endsWith(".wav"))
        .map((x) => [
          x.slice(0, -4),
          fs.readFileSync("bank/" + x).toString("base64"),
        ]),
    ),
  ),
);
const code = require("esbuild").buildSync({
  entryPoints: ["main.js"],
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text;
fs.writeFileSync(
  "TerraHaul-11.1.html",
  fs
    .readFileSync("index.html", "utf8")
    .replace(
      "/*GAME*/",
      () => "/*" + fs.readFileSync("THREE-LICENSE.txt", "utf8") + "*/\n" + code,
    ),
);
