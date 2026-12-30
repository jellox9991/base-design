/* Pictures of the villa gallery, taken from the live view (js/project.js) at 2040 x 1360. Start a server in the repo root, then:
     node tools/render_gallery.cjs <folder> 017 020 ...
   It writes <folder>/NNN.png; convert each to assets/img/gallery/NNN.webp and run tools/small_images.py. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), [out, ...numbers] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 1020, height: 680 }, deviceScaleFactor: 2 });
  await page.route("**/js/case.js*", (r) => r.abort());                 // only our own view draws
  for (const no of numbers) {
    await page.goto((process.env.BASE_URL || "http://localhost:5173") + "/projects/granada-villa/");
    const url = await page.evaluate(async (no) => {
      const { ProjectView } = await import("/js/project.js"), canvas = document.createElement("canvas");
      canvas.style.cssText = "position:fixed;inset:0;width:1020px;height:680px;z-index:999"; document.body.append(canvas);
      const model = await new Promise((done) => window.BASE.getModel(no, done)), view = new ProjectView(canvas, { still: true, close: true });
      view.load(model, { grow: false }); await new Promise((done) => setTimeout(done, 100));
      while (view.tick(performance.now()));                             // no pause: the finished frame is still in the canvas
      return canvas.toDataURL("image/png");
    }, no);
    fs.writeFileSync(path.join(out, no + ".png"), Buffer.from(url.split(",")[1], "base64")); console.log(no);
  }
  await browser.close();
})();
