/* Renders assets/img/compare/<view>-drawing.webp and -model.webp from the public villa model.
   Serve the repository (python -m http.server 5173), then: node tools/compare/render.cjs   Needs Playwright, and Pillow for the webp step. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const OUT = path.join(__dirname, "../../assets/img/compare"), base = process.argv[2] || "http://localhost:5173";
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage();
  p.on("pageerror", (e) => console.log(e.message)); p.on("console", (m) => m.type() === "error" && console.log(m.text()));
  await p.goto(base + "/tools/compare/render.html"); await p.waitForFunction(() => document.title === "ready", null, { timeout: 40000 });
  for (const v of await p.evaluate(() => window.VIEWS)) for (const kind of ["drawing", "model"]) {
    const png = path.join(OUT, `${v}-${kind}.png`);
    fs.writeFileSync(png, Buffer.from((await p.evaluate(([v, d]) => window.shot(v, d), [v, kind === "drawing"])).split(",")[1], "base64"));
    execFileSync("python3", ["-c", "import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert('RGB').resize((1600,1000),Image.LANCZOS);i.save(sys.argv[1][:-3]+'webp',quality=78,method=6)", png]);
    fs.unlinkSync(png);
  }
  await b.close();
})();
