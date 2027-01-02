/* Checks what protects the site and what it downloads. Start a server in the repo root, then:
     node tools/check_security.cjs [chromium|firefox|webkit]
   Nothing leaves the machine: every outside address is answered here. BASE_URL changes the address (default http://localhost:5173). */
const pw = require("playwright"), fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const name = process.argv[2] || "chromium", URL_ = process.env.BASE_URL || "http://localhost:5173", root = path.join(__dirname, ".."), fails = [];
let done = 0;
const ok = (yes, text) => { done++; if (!yes) { fails.push(text); console.log("FAIL", text); } };
const rel = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => e.name.startsWith(".") || ["node_modules", "tools", "site-src"].includes(e.name) ? [] : e.isDirectory() ? rel(path.join(d, e.name)) : e.name.endsWith(".html") ? [path.join(d, e.name)] : []);

async function open(browser, o = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...o }), page = await context.newPage();
  page.setDefaultTimeout(20000); page.problems = []; page.outside = []; page.sent = []; page.files = [];
  await context.route((u) => !u.href.startsWith(URL_) && /^https?:/.test(u.protocol), (r) => {
    const u = r.request().url(); page.outside.push(u);
    if (/formspree/.test(u)) page.sent.push(r.request().postData() || "");
    if (/turnstile/.test(u)) return r.fulfill({ contentType: "text/javascript", body: 'window.turnstile={ready:f=>f(),render:(b,o)=>{window.__o=o;b.innerHTML="<input type=hidden name=cf-turnstile-response value=x>check";return 7},getResponse:()=>window.__token||"",reset(){window.__reset=1}}' });
    return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true}' });
  });
  page.on("pageerror", (e) => page.problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") page.problems.push(m.text()); });
  page.on("request", (r) => page.files.push(r.url().replace(URL_, "")));
  return page;
}
async function fill(page, url = URL_ + "/contact/") {
  const next = () => page.click("#next");
  await page.goto(url); await page.check('[name="services"][value="boq"]', { force: true }); await next();
  await page.selectOption('[name="type"]', "villa"); await next(); await next();
  await page.fill('[name="name"]', "Test \u202ePerson"); await page.fill('[name="phone"]', "+965 0000 0000"); await next();
}
const send = (page) => page.click('#quoteForm [type="submit"]');

(async () => {
  /* ---- every page: a content policy, nothing from other companies, no inline handlers ---- */
  for (const f of rel(".")) {
    const text = fs.readFileSync(path.join(root, f), "utf8"); if (/http-equiv="refresh"/.test(text)) continue;
    const rules = (/http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(text) || [])[1] || "";
    ok(/default-src '(self|none)'/.test(rules) && /object-src 'none'/.test(rules) && /base-uri '(self|none)'/.test(rules), f + " has no content policy");
    ok(!/script-src[^;]*('unsafe-inline'|'unsafe-eval'|\*|http:)/.test(rules), f + " allows loose scripts");
    ok(!/<(script|link|img|iframe)[^>]+(src|href)="(https?:)?\/\/(?!basebimkw\.com)/.test(text.replace(/<link rel="(canonical|alternate)"[^>]*>/g, "")), f + " loads from another company");
    ok(!/<[a-z][^>]*\son(click|load|error|submit|change|input)=/i.test(text), f + " has an inline handler");
    ok(!/target="_blank"(?![^>]*rel="noopener)/.test(text), f + " opens a window without noopener");
  }
  const gl = name !== "chromium" ? {} : { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] };
  const browser = await pw[name].launch(gl);
  try {
    /* ---- the form ---- */
    let p = await open(browser); await fill(p); await send(p); await p.waitForSelector(".is-ok");
    ok(p.sent.length === 1 && !/\u202e/.test(p.sent[0]) && /WEB-\d{6}-[A-Z0-9]{6}/.test(p.sent[0]), "one clean request with its number");
    ok(!p.outside.some((u) => /turnstile/.test(u)), "no Cloudflare check while no key is set");
    await fill(p); await send(p); await p.waitForSelector(".is-ok"); ok(p.sent.length === 1 && /already sent/.test(await p.textContent("#formNote")), "the same answers are not sent twice");
    ok((await p.getAttribute("#formNote a", "href")).includes(/WEB-\d{6}-[A-Z0-9]{6}/.exec(p.sent[0])[0]), "a repeat still names the request that was sent");
    p = await open(browser); await fill(p); await p.evaluate(() => { document.querySelector('[name="_gotcha"]').value = "http://spam"; }); await send(p); await p.waitForSelector(".is-ok"); ok(!p.sent.length, "a robot that fills the hidden field sends nothing");
    p = await open(browser); await p.goto(URL_ + "/contact/"); await p.check('[name="services"][value="boq"]', { force: true }); await p.click("#next"); await p.fill('[name="floors"]', "3"); await p.fill('[name="typical"]', "9"); await p.click("#next"); ok(/Repeated floors/.test(await p.textContent("#formNote")), "impossible floors refused");

    /* ---- the private payment page: closed without a service, and the link never leaves the browser ---- */
    const tok = "A".repeat(43); p = await open(browser); await p.goto(URL_ + "/pay/#" + tok); await p.waitForSelector(".pay-one h1");
    ok(!p.outside.length && !p.files.some((f) => f.includes(tok)), "the payment page asks nobody and sends the link nowhere"); ok(!p.problems.length, "the payment page has no errors: " + p.problems);
    ok(!(await p.content()).match(/<input[^>]+(card|cvv|cvc)/i), "the payment page has no card field"); ok(!fs.readFileSync(path.join(root, "sitemap.xml"), "utf8").includes("/pay/") && /noindex/.test(await p.getAttribute('meta[name="robots"]', "content")), "the payment page is not for search engines");

    /* ---- with a Turnstile key, in a temporary copy ---- */
    const copy = fs.mkdtempSync(path.join(require("os").tmpdir(), "base-check-")), port = 5190;
    execFileSync("cp", ["-r", ...["css", "js", "boq", "viewer", "walk", "assets", "tools", "site-src", "quote.html"].map((x) => path.join(root, x)), copy]);
    const cfg = path.join(copy, "js/config.js"); fs.writeFileSync(cfg, fs.readFileSync(cfg, "utf8").replace('turnstileSiteKey: ""', 'turnstileSiteKey: "1x00000000000000000000AA"'));
    execFileSync("python3", [path.join(copy, "tools/build_site.py")]);
    const srv = require("child_process").spawn("python3", ["-m", "http.server", String(port), "-d", copy], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 900));
    p = await open(browser); await p.context().route("http://localhost:" + port + "/**", (r) => r.continue()); await fill(p, `http://localhost:${port}/contact/`);
    await p.waitForSelector(".check"); await p.waitForFunction(() => window.__o); ok(!p.problems.length, "the check loads inside the content policy: " + p.problems);
    await send(p); ok(/not a robot/.test(await p.textContent("#formNote")) && !p.sent.length, "no token, nothing sent");
    await p.evaluate(() => { window.__token = "tok-1"; }); await send(p); await p.waitForSelector(".is-ok"); ok(p.sent.length === 1 && /cf-turnstile-response[\s\S]*tok-1/.test(p.sent[0]), "the token travels with the request");
    ok(/frame-src 'none'/.test(fs.readFileSync(path.join(copy, "index.html"), "utf8")), "other pages stay closed for frames");
    srv.kill(); fs.rmSync(copy, { recursive: true });

    /* ---- 3D: loaded late, once, and quiet off the screen ---- */
    const heavy = (p) => p.files.filter((f) => /\/(assets\/models|boq\/models)\/|model\.bin/.test(f));
    p = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: name !== "firefox" }); await p.goto(URL_ + "/projects/"); await p.waitForTimeout(800); ok(!heavy(p).length, "project list loads no model");
    const first = await p.getAttribute("#grid a.work", "href"); await p.goto(URL_ + first); await p.waitForTimeout(1200); ok(!heavy(p).length, "a phone loads the project model only when asked");
    p = await open(browser); await p.goto(URL_ + "/"); await p.waitForTimeout(500);
    for (let i = 0; i < 40; i++) { await p.mouse.wheel(0, 700); await p.waitForTimeout(60); }
    await p.waitForSelector("#story.live"); await p.waitForTimeout(2500);
    const got = heavy(p); ok(got.length && new Set(got).size === got.length, "each model file is asked for once: " + got.length); ok(got.every((f) => /\?v=[0-9a-f]{8}$/.test(f)), "every model file has its version");
    await p.evaluate(() => { window.__n = 0; const real = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { window.__n++; return real(f); }; document.documentElement.style.scrollBehavior = "auto"; scrollTo(0, document.body.scrollHeight); });
    await p.waitForTimeout(1500); await p.evaluate(() => { window.__n = 0; }); await p.waitForTimeout(1000); ok(await p.evaluate(() => window.__n) < 3, "nothing is drawn at the foot of the homepage: " + await p.evaluate(() => window.__n)); ok(!p.problems.length, "homepage " + p.problems);
    p = await open(browser); await p.goto(URL_ + "/boq/villa/"); await p.waitForFunction(() => !document.getElementById("loading"), null, { timeout: 30000 }).catch(() => ok(false, "villa page loads")); ok(!p.problems.length && !p.outside.length, "villa page " + p.problems + p.outside);
    ok(await p.locator("#stage canvas").count() === 1, "villa model drawn"); await p.click("#b-full"); ok(!p.problems.length, "villa views " + p.problems);
    p = await open(browser); await p.goto(URL_ + "/quote.html"); ok(!p.problems.length && !p.outside.length, "quick quote page " + p.problems);
  } catch (e) { ok(false, e.message); }
  await browser.close();
  console.log(`${name} security: ${done - fails.length} of ${done} checks passed`);
  process.exit(fails.length ? 1 : 0);
})();
