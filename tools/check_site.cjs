/* Checks every page of the site in a browser. Start a server in the repo root, then:
     node tools/check_site.cjs pages  [chromium|firefox|webkit]    all pages in the sitemap: errors, links, titles, overflow
     node tools/check_site.cjs form   [browser]                    the quote form, with sending intercepted (nothing leaves the machine)
     node tools/check_site.cjs parts  [browser]                    language, filters, slider, tabs, menu, 3D pages
   BASE_URL changes the address (default http://localhost:5173). */
const pw = require("playwright"), fs = require("fs"), path = require("path");
const [what = "pages", name = "chromium"] = process.argv.slice(2), URL_ = process.env.BASE_URL || "http://localhost:5173";
const root = path.join(__dirname, ".."), fails = [];
let done = 0;
const ok = (yes, text) => { done++; if (!yes) { fails.push(text); console.log("FAIL", text); } };

async function open(browser, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options }), page = await context.newPage();
  page.setDefaultTimeout(process.env.CI ? 45000 : 12000); page.problems = [];
  await context.route(/formspree|wa\.me|googletagmanager|facebook/, (r) => { page.sent = r.request(); return r.fulfill({ status: page.answer || 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true}' }); });
  page.on("pageerror", (e) => page.problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") { const i = page.problems.push(m.text()) - 1, at = m.location(); if (/JSHandle/.test(m.text())) page.problems[i] += " from " + at.url + ":" + at.lineNumber; } });
  page.on("response", (r) => { if (r.status() >= 400) page.problems.push(r.status() + " " + r.url()); });
  return page;
}

const jobs = {
  async pages(browser) {
    const urls = [...fs.readFileSync(path.join(root, "sitemap.xml"), "utf8").matchAll(/<loc>https:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1]);
    const old = ["/boq/villa/", "/quote.html"];                       // two older Arabic pages with their own layout
    const titles = new Map(), links = new Set();
    const one = async (page, url) => {
      await page.goto("about:blank"); await page.waitForTimeout(50); page.problems = [];      // a model still loading on the page before must not count here
      await page.setViewportSize({ width: /viewer|walk/.test(url) ? 390 : 360, height: 800 });      // load as a phone, then widen
      await page.goto(URL_ + url, { waitUntil: "load" });
      const heavy = /viewer|walk/.test(url);
      const d = await page.evaluate(async (widths) => {
        const root = document.documentElement;
        return { title: document.title, h1: document.querySelectorAll("h1").length, lang: root.lang, dir: root.dir, text: document.body.innerText,
          about: document.querySelector('meta[name="description"]')?.content || "", canonical: document.querySelector('link[rel="canonical"]')?.href, alt: document.querySelectorAll('link[hreflang]').length,
          noAlt: document.querySelectorAll("img:not([alt])").length, ids: [...document.querySelectorAll("[id]")].map((x) => x.id), hrefs: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
          json: [...document.querySelectorAll('script[type="application/ld+json"]')].every((s) => { try { return !!JSON.parse(s.textContent); } catch (e) { return false; } }) };
      });
      const ar = url.startsWith("/ar/");
      ok(d.h1 === 1, `${url} has ${d.h1} h1`); ok(d.lang === (ar ? "ar" : "en") && (d.dir || "ltr") === (ar ? "rtl" : "ltr"), `${url} language ${d.lang} ${d.dir}`);
      ok(d.title && !titles.has(d.title), `${url} title repeats ${titles.get(d.title)}`); titles.set(d.title, url);
      ok(d.about.length > 50 && d.about.length < 180, `${url} description ${d.about.length}`); ok(d.canonical?.endsWith(url), `${url} canonical ${d.canonical}`); ok(d.alt === 3, `${url} hreflang ${d.alt}`);
      ok(!d.noAlt, `${url} ${d.noAlt} images without alt`); ok(new Set(d.ids).size === d.ids.length, `${url} repeated id`); ok(d.json, `${url} structured data`);
      ok(!/\{\{|undefined|NaN|\[object/.test(d.text), `${url} broken text`);
      if (!ar) ok(!/[\u0600-\u06FF]{3}/.test(d.text.replace(/عربي/g, "")), `${url} Arabic text on the English page`);
      d.hrefs.forEach((h) => { if (h.startsWith("/")) links.add(h.split(/[?#]/)[0]); else if (!/^(https?:|mailto:|tel:|#)/.test(h)) ok(false, `${url} relative link ${h}`); });
      for (const width of heavy ? [390, 1280] : [360, 390, 768, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        const wide = await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(document.documentElement.scrollWidth - innerWidth)))))); ok(wide <= 0, `${url} ${wide}px too wide at ${width}`);
      }
      ok(!page.problems.length, `${url} ${page.problems.join(" | ").slice(0, 300)}`);
    };
    await Promise.all([0, 1, 2].map(async (k) => {
      const page = await open(browser, { reducedMotion: "reduce" });
      for (let i = k; i < urls.length; i += 3) if (!old.includes(urls[i])) await one(page, urls[i]).catch((e) => ok(false, urls[i] + " " + e.message.slice(0, 200)));
    }));
    for (const l of links) { const f = path.join(root, decodeURIComponent(l)); ok(fs.existsSync(l.endsWith("/") ? f + "index.html" : f), "missing link target " + l); }
    console.log(urls.length, "pages,", links.size, "internal links");
  },

  async form(browser) {
    const page = await open(browser), next = () => page.click("#next"), step = () => page.locator(".step:visible").getAttribute("data-step"), note = () => page.textContent("#formNote");
    await page.goto(URL_ + "/contact/?utm_source=instagram&utm_campaign=test"); await next();
    ok((await step()) === "1" && /at least one/.test(await note()), "step 1 needs a service");
    await page.check('[name="services"][value="boq"]', { force: true }); await page.check('[name="services"][value="structural"]', { force: true }); await next();
    await page.selectOption('[name="type"]', "villa"); await page.fill('[name="area"]', "-5"); await next(); ok((await step()) === "2", "negative area refused");
    await page.fill('[name="area"]', "400"); await page.fill('[name="floors"]', "3"); await next(); ok((await step()) === "3", "step 3"); await next(); await next();
    ok((await step()) === "4" && /name/.test(await note()), "name is required");
    await page.fill('[name="name"]', "Test Person"); await page.fill('[name="phone"]', "123"); await next(); ok(/8 digits/.test(await note()), "short phone refused");
    await page.fill('[name="phone"]', "٩٦٥٠٠٠٠٠٠٠٠"); await page.fill('[name="email"]', "wrong"); await next(); ok(/email/.test(await note()), "wrong email refused");
    await page.fill('[name="email"]', "test@example.com"); await next(); ok((await step()) === "5", "summary step");
    const sum = await page.innerText("#summary"); ok(/Structural/.test(sum) && /400/.test(sum) && /Test Person/.test(sum), "summary shows the answers");
    const popup = page.context().waitForEvent("page"); await page.click("#byWhatsapp"); const wa = await popup, said = decodeURIComponent(page.sent?.url() || wa.url()).replace(/\+/g, " ");
    ok(/wa\.me\/96597116574/.test(said) && /Test Person/.test(said) && /WEB-/.test(said), "WhatsApp message " + said.slice(0, 120)); await wa.close();
    page.answer = 500; await page.click('#quoteForm [type="submit"]'); await page.waitForSelector(".is-err"); ok(/WhatsApp/.test(await note()), "a failed send offers WhatsApp");
    ok((await page.inputValue('[name="name"]')) === "Test Person", "answers kept after a failure");
    page.answer = 200; page.problems = []; await page.click('#quoteForm [type="submit"]'); await page.waitForSelector(".is-ok");
    const body = page.sent.postData() || ""; ok(/lead_json/.test(body) && /instagram/.test(body) && /_subject/.test(body), "request carries the record and campaign");
    ok(/was sent/.test(await note()), "sent message"); ok(await page.isDisabled('#quoteForm [type="submit"]'), "second send held back");

    const ar = await open(browser, { viewport: { width: 390, height: 844 } }); await ar.goto(URL_ + "/ar/contact/?for=boq&type=villa&ref=granada-villa");
    ok(await ar.isChecked('[value="boq"]'), "service preset"); await ar.click("#next"); ok((await ar.inputValue('[name="type"]')) === "villa", "type preset"); await ar.fill('[name="location"]', "حولي");
    await ar.click(".menu-btn").catch(() => {}); await ar.locator("a.lang:visible").first().click(); await ar.waitForURL(/\/contact\//); ok((await ar.inputValue('[name="location"]')) === "حولي", "draft survives a language switch");
    ok(!ar.problems.length, "arabic form " + ar.problems.join("|"));
    const bot = await open(browser); await bot.goto(URL_ + "/contact/?for=monthly"); ok(await bot.isChecked('[value="monthly"]'), "monthly preset");
  },

  async parts(browser) {
    const list = [
      async () => {
        const p = await open(browser); await p.goto(URL_ + "/projects/"); const count = () => p.locator("#grid > :visible").count(), all = await count();
        await p.click('.filters button:nth-child(2)'); const some = await count(); ok(some > 0 && some < all, `filter ${all} to ${some}`);
        await p.selectOption("#sort", { index: 1 }); ok((await count()) === some, "sort keeps the filter"); ok(!p.problems.length, "projects " + p.problems);
        await p.goto(URL_ + "/projects/granada-villa/"); const href = await p.locator('a[href*="ref="]').first().getAttribute("href"); ok(/type=villa/.test(href) && /ref=granada-villa/.test(href), "similar project link " + href);
        await p.waitForSelector(".case-view.live", { timeout: process.env.CI ? 60000 : 25000 }).catch(() => ok(false, "project 3D view")); ok(!p.problems.length, "project page " + p.problems);
      },
      async () => {
        const p = await open(browser); await p.goto(URL_ + "/cad-to-revit/"); const r = p.locator(".versus-box input").first(); await r.scrollIntoViewIfNeeded(); await r.focus(); const at = () => p.locator(".versus-box").evaluate((x) => getComputedStyle(x).getPropertyValue("--at"));
        const a = await at(); await p.keyboard.press("ArrowRight"); await p.keyboard.press("ArrowRight"); ok(a !== (await at()), "slider moves with the keyboard");
        await p.click(".versus .chips button:nth-child(3)"); ok((await p.locator(".versus .chips button:nth-child(3)").getAttribute("aria-pressed")) === "true", "comparison picture changes");
        await p.goto(URL_ + "/ar/cad-to-revit/"); await r.scrollIntoViewIfNeeded(); await p.waitForTimeout(400); const b = await p.locator(".versus-box").boundingBox(); await p.mouse.click(b.x + b.width * .8, b.y + b.height / 2);
        ok(Math.abs(parseFloat(await at()) - 80) < 3, "Arabic slider follows the pointer, divider at " + await at());
        await p.goto(URL_ + "/deliverables/"); await p.click('.lod-tabs button:nth-child(4)'); ok(await p.locator('.lod [role="tabpanel"]:visible h3').count() === 1, "one LOD panel shows"); ok(!p.problems.length, "deliverables " + p.problems);
      },
      async () => {
        const p = await open(browser, { viewport: { width: 390, height: 844 } }); await p.goto(URL_ + "/"); const btn = p.locator(".menu-btn"); await btn.click(); await p.waitForTimeout(400); ok((await btn.getAttribute("aria-expanded")) === "true" && await p.isVisible(".nav-links a"), "phone menu opens"); await p.keyboard.press("Escape"); await p.locator(".nav-links a").first().waitFor({ state: "hidden", timeout: 5000 }).catch(() => {}); ok((await btn.getAttribute("aria-expanded")) === "false" && !(await p.isVisible(".nav-links a")), "Escape closes the menu");
        await p.locator("a.lang:visible").first().click(); await p.waitForURL(/\/ar\//); ok((await p.getAttribute("html", "dir")) === "rtl", "language switch");
        await p.goto(URL_ + "/services/boq.html").catch(() => {}); await p.waitForURL(/quantity-takeoff/); ok(true, "old address redirects");
      },
      async () => {
        const p = await open(browser); await p.goto(URL_ + "/viewer/"); await p.waitForFunction(() => document.querySelectorAll("#floors button").length > 5, null, { timeout: process.env.CI ? 60000 : 25000 }).catch(() => ok(false, "viewer loads"));
        ok(!(await p.isVisible("#tab-clash")), "issue tab stays hidden"); await p.click('[data-only="black"]'); ok(!(await p.isChecked('[value="concrete"]')), "isolate a layer");
        await p.click('[data-clear="walls"]'); ok(await p.isVisible("#clearBy"), "transparency"); await p.click("#reset"); ok(await p.isChecked('[value="concrete"]'), "reset"); ok(!p.problems.length, "viewer " + p.problems);
      },
    ];
    // the shared machines draw 3D without a graphics card: there one part at a time, and its pages are closed after it
    if (process.env.CI) for (const part of list) { await part(); for (const c of browser.contexts()) await c.close(); }
    else await Promise.all(list.map((part) => part()));
  },
};

(async () => {
  // the page round needs no 3D; without it the round takes a minute less
  const gl = name === "firefox" ? { headless: !process.env.DISPLAY, firefoxUserPrefs: { "webgl.force-enabled": true } } : name !== "chromium" ? {} : what === "pages" ? { args: ["--disable-3d-apis"] } : { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] };
  const browser = await pw[name].launch(gl);
  try { await jobs[what](browser); } catch (e) { ok(false, e.message); }
  await browser.close();
  console.log(`${name} ${what}: ${done - fails.length} of ${done} checks passed`);
  process.exit(fails.length ? 1 : 0);
})();
