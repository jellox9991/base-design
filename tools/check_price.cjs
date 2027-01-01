/* The price calculator in a browser: both languages, phone to desktop. Sending is intercepted, nothing leaves the machine.
     node tools/check_price.cjs [chromium|firefox|webkit]     (start a server in the repo root first)
   BASE_URL changes the address. SHOTS=folder keeps the two PDF files. */
const pw = require("playwright"), fs = require("fs"), path = require("path");
const name = process.argv[2] || "chromium", BASE = process.env.BASE_URL || "http://localhost:5173", root = path.join(__dirname, "..");
const fails = [];
let done = 0;
const ok = (yes, text) => { done++; if (!yes) { fails.push(text); console.log("FAIL", text); } };

async function open(browser, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options }), page = await context.newPage();
  page.setDefaultTimeout(10000); page.problems = [];
  await context.route(/formspree|wa\.me|googletagmanager|facebook/, (r) => { page.sent = r.request(); return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true}' }); });
  page.on("pageerror", (e) => page.problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") page.problems.push(m.text()); });
  return page;
}
const press = (page, ...values) => page.evaluate((v) => v.forEach((x) => document.querySelector('#priceForm [value="' + x + '"]').click()), values);
const total = async (page) => { await page.waitForTimeout(500); return page.textContent("#total"); };

async function language(browser, L) {
  const day = new Date(Date.now() + 108e5).toISOString().slice(2, 10).replaceAll("-", ""), page = await open(browser);
  const published = JSON.parse(fs.readFileSync(path.join(root, "assets/data/pricing-rules.json"), "utf8"));
  await page.goto(BASE + (L === "ar" ? "/ar" : "") + "/pricing/"); await page.waitForTimeout(400);
  ok(await page.isDisabled("#official"), L + " can send an empty request");
  for (const [b, sid, want] of [["", "boq_structural", "30.000"], ["1", "boq_structural", "35.000"], ["", "boq_complete", "70.000"], ["1", "boq_complete", "80.000"]]) {
    await page.click("#reset"); await page.fill("[name=area]", "١٬٠٠٠"); await page.fill("[name=floors]", "٣"); await page.fill("[name=basements]", b); await press(page, sid);
    const got = await total(page); ok(got === want, [L, sid, b, "shows", got].join(" "));
  }
  if (!published.boq.fixed.bbs) { await press(page, "bbs"); ok(await total(page) === "80.000" && (await page.$$("#lines .later")).length === 1, L + " an unpublished price is shown"); await press(page, "bbs"); }
  for (const [sids, want] of [[["arch"], "200.000"], [["arch", "struct"], "361.000"], [["mep"], "400.000"]]) {        // the approved BIM prices, LOD 300, 1,000 m²
    await press(page, "boq_complete", ...sids); const got = await total(page); ok(got === want, [L, sids, "shows", got].join(" ")); await press(page, "boq_complete", ...sids);
  }
  await press(page, "boq_structural"); ok(await total(page) === "80.000", L + " charged twice"); await press(page, "boq_structural");
  await page.fill("[name=area]", "abc"); ok(await page.getAttribute("[name=area]", "aria-invalid") === "true" && await page.isDisabled("#official"), L + " accepts letters as an area");
  await press(page, "detailed");
  const cells = await page.$$(".row [data-k=area]"); await cells[0].fill("400"); await cells[1].fill("350"); await cells[2].fill("350");
  await page.click(".row:last-child .tools button"); await page.click("[data-add=roof]"); await page.fill(".row:last-child [data-k=area]", "100");
  ok(await page.textContent("#rowSum") === "1,550", L + " floors add up to " + await page.textContent("#rowSum"));
  await page.click(".row:last-child .tools button:last-child"); ok(await page.textContent("#rowSum") === "1,450", L + " taking a floor out");
  await page.click(".lang"); await page.waitForTimeout(700); ok(await page.textContent("#rowSum") === "1,450" && await page.isChecked("[value=boq_complete]"), L + " answers are lost with the language");
  await page.click(".lang"); await page.waitForTimeout(700);

  await page.click("#official"); await page.click("#askSend"); ok(!page.sent, L + " sent without a name");
  await page.fill("#ask [name=name]", "Test"); await page.fill("#ask [name=phone]", "٩٩٨٨١١٢٢"); await page.click("#askSend"); await page.waitForSelector("#askNote.is-ok");
  const body = page.sent.postData(), from = body.indexOf('name="lead_json"'), lead = JSON.parse(body.slice(body.indexOf("{", from), body.indexOf("\r\n--", from)));
  ok(lead.contact.phone === "99881122" && lead.input.levels.length === 4 && lead.request_id.length === 32 && !("total" in lead), L + " request record");
  ok((await page.textContent("#askNote")).includes("BQ-" + day + "-"), L + " reference"); if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, "lead-" + L + ".json"), JSON.stringify({ lead, note: await page.textContent("#askNote") }));
  await page.click("#askClose"); await page.click("#official"); ok(await page.isVisible("#askSend") && await page.textContent("#askNote") === "", L + " no second request after one was sent"); await page.click("#askClose");
  const [pop] = await Promise.all([page.waitForEvent("popup"), page.click("#chat")]); await pop.waitForLoadState(); const text = new URL(pop.url()).searchParams.get("text"); await pop.close();
  ok(text.includes(L === "ar" ? "السعر التقديري: " : "Estimated price: ") && text.includes("1,450") && !text.includes("99881122") && !text.includes("undefined"), L + " WhatsApp text " + text);
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#pdf")]), pdf = fs.readFileSync(await file.path()); ok(pdf.subarray(0, 5).toString() === "%PDF-" && pdf.length > 60000, L + " PDF " + pdf.length);
  if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, "estimate-" + L + ".pdf"), pdf);
  ok(!page.problems.length, L + " " + page.problems.join(" | ").slice(0, 300)); await page.context().close();
}

async function width(browser, w) {
  const page = await open(browser, { viewport: { width: w, height: 860 }, hasTouch: w < 1000 }); await page.goto(BASE + "/ar/pricing/?for=boq_structural");
  ok(await page.isChecked("[value=boq_structural]"), "?for= is ignored"); await page.fill("[name=area]", "900"); await page.fill("[name=floors]", "3");
  if (w < 1040) { ok(!await page.isVisible("#official"), w + " sheet open at the start"); await page.click("#barOpen"); await page.waitForTimeout(400); }
  ok(await page.isVisible("#official") && await total(page) === "30.000", w + " price"); ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + " too wide");
  if (w < 1040) { await page.keyboard.press("Escape"); await page.waitForTimeout(400); ok(!await page.isVisible("#official"), w + " Escape"); }
  await page.context().close();
}

async function offline(browser) {
  const page = await open(browser); await page.context().route("**/pricing-rules.json", (r) => r.abort()); await page.goto(BASE + "/pricing/"); await page.waitForTimeout(500);
  ok((await page.textContent("#total")).includes("cannot be loaded") && !await page.isDisabled("#chat"), "no prices: no way to ask"); await page.context().close();
}

(async () => {
  const words = fs.readFileSync(path.join(root, "assets/data/pricing-rules.json"), "utf8");
  ok(!["internal", "hour", "margin", "cost", "profit"].some((w) => words.includes(w)), "internal words in the public price file");
  const browser = await pw[name].launch();
  await Promise.all([language(browser, "en"), language(browser, "ar"), ...[360, 412, 800, 1280].map((w) => width(browser, w)), offline(browser)].map((p) => p.catch((e) => ok(false, e.message.slice(0, 300)))));
  await browser.close(); console.log(name + ": " + (done - fails.length) + " of " + done + " checks passed"); process.exit(fails.length ? 1 : 0);
})();
