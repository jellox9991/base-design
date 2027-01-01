/* Checks every page of the site in a browser. Start a server in the repo root, then:
     node tools/check_site.cjs pages  [chromium|firefox|webkit]    all pages in the sitemap: errors, links, titles, overflow
     node tools/check_site.cjs form   [browser]                    the quote form, with sending intercepted (nothing leaves the machine)
     node tools/check_site.cjs parts  [browser]                    language, filters, slider, tabs, menu, 3D pages
     node tools/check_site.cjs rebar  [browser]                    the reinforcement viewer: counts, filters, isolation, section, floors, tour, widths, quote links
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
  async rebar(browser) {
    const M = JSON.parse(fs.readFileSync(path.join(root, "assets/rebar/villa-032/project.json"), "utf8")), n = (v) => +v.replace(/[^\d.]/g, "");
    ok(!/revit|OST_|\.rvt|users|\d{6,}/i.test(JSON.stringify([M.types, M.kinds, M.floors, M.name, M.files])), "no Revit ids, files or paths in the public data");
    ok(M.sets.reduce((a, s) => a + s[2], 0) === 18836, "18,836 bars in the data");
    const visit = async (lang, width, job) => {
      const page = await open(browser, { viewport: { width, height: width < 800 ? 780 : 900 }, reducedMotion: "reduce", ...(width < 800 ? { hasTouch: true, isMobile: true } : {}) });
      await page.goto(URL_ + lang + "/rebar-viewer/"); await page.waitForSelector(".app.done", { timeout: process.env.CI ? 90000 : 40000 });
      page.cell = (r) => page.evaluate((r) => document.querySelectorAll("#totals tr")[r].lastChild.innerText || document.querySelectorAll("#totals tr")[r].lastChild.textContent, r);
      ok(n(await page.cell(3)) === 18836 && n(await page.cell(6)) === 427, `${lang} ${width} totals`);
      ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${lang} ${width} too wide`);
      if (job) await job(page); ok(!page.problems.length, `${lang} ${width} ${page.problems.join(" | ").slice(0, 300)}`); await page.context().close();
    };
    const desktop = async (page) => {
      let bars = 0; for (const d of M.diameters) { for (const e of M.diameters) await page.locator(`input[data-dia="${e}"]`).setChecked(e === d); bars += n(await page.cell(3)); } ok(bars === 18836, "diameters add up to " + bars); await page.click('[data-all="dia"]');
      bars = 0; for (const [i] of M.floors.entries()) { await page.click(`#floors [data-solo="floor:${i}"]`); bars += n(await page.cell(3)); } ok(bars === 18836, "floors add up to " + bars); await page.click('[data-all="floor"]');
      const seen = () => page.evaluate(() => { const c = document.getElementById("canvas"), r = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      const [x, y] = await seen(); await page.mouse.click(x, y); ok(await page.isVisible("#element"), "a click selects an element"); const one = await page.cell(3);
      await page.click('[data-act="isolate"]'); ok((await page.cell(6)).trim() === "1" && (await page.cell(3)) === one, "isolate"); await page.click('[data-act="restore"]'); ok(n(await page.cell(6)) === 427, "restore");
      await page.mouse.click(x, y); for (const [i] of M.floors.entries()) await page.locator(`input[data-floor="${i}"]`).setChecked(false); ok(!await page.isVisible("#element") && n(await page.cell(3)) === 0, "hiding the floor of a selected element clears the selection"); await page.click('[data-all="floor"]'); ok(n(await page.cell(3)) === 18836, "all floors again");
      await page.click('[data-pop="cut"]'); await page.click('[data-cut="plan"]'); ok(/6\.9/.test(await page.textContent("#cutOut1")), "horizontal cut"); await page.click('[data-cut=""]');
      await page.click('[data-pop="explode"]'); await page.fill("#explode", "100"); ok((await page.textContent("#explodeOut")) === "100%", "explode"); await page.click("#reset"); ok((await page.textContent("#explodeOut")) === "0%", "reset");
      await page.click("#tourStart"); for (let i = 0; i < 10; i++) await page.click("#tourNext"); ok(/11 \/ 11/.test(await page.textContent("#tourAt")), "tour"); await page.click("#tourExit"); ok(n(await page.cell(6)) === 427, "after the tour");
      await page.click("#ask summary"); const wa = decodeURIComponent(await page.getAttribute("#ask .btn-line", "href")); ok(/reinforcement model|نموذج التسليح/.test(wa), "WhatsApp message"); await page.click("#ask .btn-red"); await page.waitForSelector("#quoteForm");
      ok((await page.evaluate(() => [...document.querySelectorAll('[name="services"]:checked')].map((c) => c.value).join())) === "structural,rebar", "services chosen in the quote form");
    };
    await visit("", 1440, desktop); await visit("/ar", 1440, desktop);
    for (const width of [360, 390, 768, 1920]) for (const lang of ["", "/ar"]) await visit(lang, width);
  },

  async pages(browser) {
    const urls = [...fs.readFileSync(path.join(root, "sitemap.xml"), "utf8").matchAll(/<loc>https:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1]);
    const old = ["/boq/villa/", "/quote.html"];                       // two older Arabic pages with their own layout
    const titles = new Map(), links = new Set();
    const one = async (page, url) => {
      page.at = "leaving the page before"; await page.goto("about:blank"); await page.waitForTimeout(50); page.problems = []; page.at = "opening";      // a model still loading on the page before must not count here
      await page.setViewportSize({ width: /viewer|walk/.test(url) ? 390 : 360, height: 800 });      // load as a phone, then widen
      await page.goto(URL_ + url, { waitUntil: "load" });
      const heavy = /viewer|walk/.test(url); page.at = "reading";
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
        page.at = "width " + width; await page.setViewportSize({ width, height: 800 }); page.at = "measuring at " + width;
        const wide = await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(document.documentElement.scrollWidth - innerWidth)))))); ok(wide <= 0, `${url} ${wide}px too wide at ${width}`);
      }
      ok(!page.problems.length, `${url} ${page.problems.join(" | ").slice(0, 300)}`);
    };
    await Promise.all([0, 1, 2].map(async (k) => {
      let page = await open(browser, { reducedMotion: "reduce" });
      const late = () => new Promise((_, no) => setTimeout(() => no(new Error("no answer for 90 s after: " + page.at)), 90000).unref());      // a browser that stops answering must be named, not waited for
      for (let i = k; i < urls.length; i += 3) if (!old.includes(urls[i])) await Promise.race([one(page, urls[i]), late()]).catch(async (e) => { ok(false, urls[i] + " " + e.message.slice(0, 200)); if (/no answer/.test(e.message)) console.log("  ", await Promise.race([page.evaluate(async () => { let n = 0, f = 0; const go = () => { n++; requestAnimationFrame(go); }; go(); document.fonts.ready.then(() => { f = 1; }); await new Promise((r) => setTimeout(r, 4000)); return JSON.stringify({ frames: n, fonts: f, hidden: document.hidden, size: innerWidth, page: document.querySelector("main")?.className }); }), new Promise((r) => setTimeout(r, 15000, "the page itself does not answer"))]).catch((x) => x.message)); if (/no answer/.test(e.message)) page = await open(browser, { reducedMotion: "reduce" }); });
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

    /* BASE Interior: its own questions, files checked by their content, one structured brief, and files sent in parts after the request */
    for (const lang of ["", "/ar"]) {
      const p = await open(browser, { viewport: { width: lang ? 390 : 1280, height: 860 } }), go = () => p.click("#next"), at = () => p.locator(".step:visible").getAttribute("data-step"); let lead = null; const parts = [];
      await p.context().route(/base-signals/, (r) => { const q = r.request(), h = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" }; if (q.method() === "POST" && /\/api\/lead/.test(q.url())) lead = JSON.parse(q.postData()); if (q.method() === "POST" && /\/api\/file/.test(q.url())) { const b = q.postDataBuffer(), n = b.readUInt32BE(0); parts.push([JSON.parse(b.subarray(4, 4 + n)), b.length - 4 - n]); } return r.fulfill({ status: q.method() === "OPTIONS" ? 204 : 202, headers: h, contentType: "application/json", body: q.method() === "OPTIONS" ? "" : '{"ok":true}' }); });
      await p.goto(URL_ + lang + "/contact/?for=interior&package=complete&style=japandi"); await p.waitForURL(/contact\/interior/); ok(await p.isChecked('[name="package"][value="complete"]') && await p.isChecked('[name="style"][value="japandi"]'), lang + " interior presets");
      await go(); ok((await at()) === "1", lang + " interior needs the property type"); await p.selectOption('[name="type"]', "villa"); await p.fill('[name="area"]', "600"); await p.fill('[name="floors"]', "3"); await go(); ok((await at()) === "1", lang + " interior needs a room");
      await p.check('[name="rooms"][value="diwaniya"]', { force: true }); await p.check('[name="rooms"][value="living"]', { force: true });
      for (let i = 0; i < 5 && !(await p.isVisible('[data-drop="plan"]')); i++) { for (const [n, v] of [["budget", "15-40"], ["timeline", "6m"]]) if (await p.isVisible(`[name="${n}"]`)) await p.selectOption(`[name="${n}"]`, v); if (await p.isVisible('[name="name"]')) { await p.fill('[name="name"]', "Test Person"); await p.fill('[name="phone"]', "50000000"); } await go(); }
      const pdf = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(1600000, 1)]);
      await p.setInputFiles('[data-drop="plan"] input', [{ name: "plan.pdf", mimeType: "application/pdf", buffer: pdf }, { name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("MZ not a plan at all") }]); await p.waitForSelector('[data-drop="plan"] li.bad'); ok((await p.locator('[data-drop="plan"] li:not(.bad)').count()) === 1, lang + " a file that only pretends to be a plan is refused");
      await p.setInputFiles('[data-drop="reference"] input', { name: "room.webp", mimeType: "image/webp", buffer: fs.readFileSync(path.join(root, "assets/interior/living-800.webp")) }); await p.waitForFunction(() => document.querySelectorAll('[data-drop="reference"] li:not(.bad)').length === 1);
      for (let i = 0; i < 6 && !(await p.isVisible("#summary")); i++) { for (const [n, v] of [["budget", "15-40"], ["timeline", "6m"]]) if (await p.isVisible(`[name="${n}"]`)) await p.selectOption(`[name="${n}"]`, v); if (await p.isVisible('[name="name"]')) { await p.fill('[name="name"]', "Test Person"); await p.fill('[name="phone"]', "50000000"); if (await p.isVisible('[name="location"]')) await p.fill('[name="location"]', "Salwa"); } await go(); }
      ok(/plan\.pdf/.test(await p.innerText("#summary")), lang + " summary names the files"); ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, lang + " interior form too wide");
      await p.click('#quoteForm [type="submit"]'); await p.waitForSelector(".is-ok", { timeout: 20000 });
      ok(lead && lead.division === "interior" && lead.services.join() === "interior" && lead.rooms.length === 2 && lead.package === "complete" && lead.style === "japandi" && lead.area === 600 && lead.floors === 3 && lead.budget === "15-40" && lead.timeline === "6m" && lead.files.length === 2, lang + " brief " + JSON.stringify(lead).slice(0, 400));
      ok(parts.length === 3 && parts[0][0].parts === 2 && parts[0][1] + parts[1][1] === pdf.length && parts[2][0].type === "jpg" && parts.every((x) => x[0].lead_id === lead.lead_id), lang + " files in parts " + JSON.stringify(parts).slice(0, 300));
      ok(!p.problems.length, lang + " interior form " + p.problems.join("|")); await p.context().close();
    }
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
    for (const [lang, width] of [["", 1280], ["/ar", 390]]) list.push(async () => {
      const wait = { timeout: process.env.CI ? 60000 : 25000 }, p = await open(browser, { viewport: { width, height: 800 }, reducedMotion: "reduce", ...(width < 800 ? { hasTouch: true, isMobile: name !== "firefox" } : {}) }), say = "gallery " + lang + " " + width + " ";
      await p.goto(URL_ + lang + "/villa-gallery/#al-mutlaa-villa"); ok(await p.isVisible('[data-panel="006"]') && (await p.locator("[data-panel]:visible").count()) === 1, say + "opens the villa in the address");
      if (width < 800) await p.click(".case-open");
      await p.waitForSelector("#vgTools:not([hidden])", wait).catch(() => ok(false, say + "3D view")); const steps = await p.locator("#vgLevels button").count(); ok(steps >= 2, say + steps + " storeys");
      await p.locator("#vgLevels button").first().click(); ok((await p.locator("#vgLevels button").first().getAttribute("aria-pressed")) === "true", say + "storey");
      await p.click('[data-mark="1"]'); ok((await p.getAttribute('[data-mark="1"]', "aria-pressed")) === "true", say + "highlight");
      let go; await p.route("**/boq/models/012.js*", async (r) => { await new Promise((f) => (go = f)); await r.continue(); });
      await p.click('[data-villa="012"]'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.getElementById("vgTools").inert), say + "controls wait for the next model"); while (!go) await p.waitForTimeout(20); go(); await p.waitForFunction(() => !document.getElementById("vgTools").inert, null, wait).catch(() => ok(false, say + "controls come back")); ok(await p.isVisible('[data-panel="012"]') && /#kasra-plot-villa-012$/.test(p.url()), say + "changes villa");
      await p.waitForFunction((n) => document.querySelector('#vgLevels button:last-child').getAttribute("aria-pressed") === "true" && document.querySelector(".vg-view.live"), null, wait).catch(() => ok(false, say + "second villa")); ok(!p.problems.length, say + p.problems);
    });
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
