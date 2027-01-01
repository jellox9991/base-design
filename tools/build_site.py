"""Builds every page of the site, English at the root and Arabic under /ar/.

    python tools/build_site.py            write the pages
    python tools/build_site.py --check    fail if the written pages are out of date

Edit the text in site-src/, never the generated html. Projects live in site-src/projects.json; the totals,
the project pages, the filters and the totals all follow that file.
"""
import base64
import glob
import hashlib
import html
import json
import os
import re
import sys
import urllib.parse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SRC = os.path.join(ROOT, "site-src")
sys.path.insert(0, SRC)
sys.dont_write_bytecode = True
from landing import LANDING            # noqa: E402
from services import SERVICES          # noqa: E402
import shared as S                     # noqa: E402
import lod_art                         # noqa: E402
import pricing                         # noqa: E402

SITE = "https://basebimkw.com"
E, OUT, UPDATED = html.escape, {}, "2026-12-28"


def read(*p):
    return open(os.path.join(ROOT, *p), encoding="utf-8").read()


# ---------------------------------------------------------------- settings from js/config.js
CONFIG = read("js", "config.js")


def setting(key):
    m = re.search(rf'^\s*{key}:\s*"([^"]*)"', CONFIG, re.M)
    return m.group(1) if m else ""


WHATSAPP, PHONE, EMAIL, INSTAGRAM, HANDLE = map(setting, ("whatsapp", "phoneDisplay", "email", "instagram", "instagramHandle"))
FORM, LEADS, EVENTS, PRICES = setting("formEndpoint"), setting("leadEndpoint"), setting("eventEndpoint"), setting("pricingEndpoint")
GA, PIXEL, VERIFY = setting("ga4"), setting("metaPixel"), setting("searchConsole")
TURNSTILE = setting("turnstileSiteKey")

# ---------------------------------------------------------------- version of css, js and models
digest = hashlib.sha256()
for f in ["css/*.css", "js/*.js", "assets/data/*.json", "boq/*.css", "boq/boq.js", "boq/models/*.js", "viewer/*.css", "viewer/*.js", "villa-gallery/*.css", "villa-gallery/*.js", "walk/*.css", "walk/*.js", "assets/models/villa-01/*", "rebar-viewer/*.css", "rebar-viewer/*.js", "assets/rebar/*/*.json", "assets/rebar/*/*.bin"]:
    for path in sorted(glob.glob(os.path.join(ROOT, f))):
        digest.update(open(path, "rb").read())
V = "?v=" + digest.hexdigest()[:8]
# the 3D files change far less often than the pages: with their own version, a text or style change never makes a visitor download them again
digest = hashlib.sha256()
for path in sorted(p for f in ("boq/models/*.js", "assets/models/villa-01/*", "boq/villa/model.bin") for p in glob.glob(os.path.join(ROOT, f))):
    digest.update(os.path.relpath(path, ROOT).replace(os.sep, "/").encode() + open(path, "rb").read())
MODELS = "?v=" + digest.hexdigest()[:8]


# ---------------------------------------------------------------- projects: checked, then counted once
def load_projects():
    projects, seen, errors = json.loads(read("site-src", "projects.json")), {}, []
    for p in projects:
        for key in ("no", "slug"):
            if (key, p[key]) in seen:
                errors.append(f"{p['no']}: {key} {p[key]} is used twice")
            seen[key, p[key]] = 1
        figures = tuple(p[k] for k in ("concrete", "steel"))
        if None not in figures and figures in seen:
            errors.append(f"{p['no']}: same concrete and steel as {seen[figures]}, is it a revision of the same project?")
        seen[figures] = p["no"]
        if p["concrete"] and p["steel"] and not 40 <= p["steel"] * 1000 / p["concrete"] <= 260:
            errors.append(f"{p['no']}: {p['steel'] * 1000 / p['concrete']:.0f} kg/m3 is outside 40 to 260, check the units (m3 and tonnes)")
        if not p["verified"] and (p["concrete"] or p["steel"]):
            errors.append(f"{p['no']}: has figures but is not verified")
        if p["kind"] not in S.KIND or not set(p["scopes"]) <= set(S.SCOPE):
            errors.append(f"{p['no']}: unknown kind or scope")
        model = json.loads(re.search(r"BOQ_MODEL\((\{.*\})\)", read("boq", "models", p["no"] + ".js"), re.S).group(1))
        p["elements"] = len(model["e"])
    if errors:
        sys.exit("projects.json\n  " + "\n  ".join(errors))
    return projects


PROJECTS = load_projects()
BY_NO = {p["no"]: p for p in PROJECTS}
VERIFIED = [p for p in PROJECTS if p["verified"]]
TOTALS = {"concrete": round(sum(p["concrete"] or 0 for p in VERIFIED)), "steel": round(sum(p["steel"] or 0 for p in VERIFIED)),
          "measured": len(VERIFIED), "elements": sum(p["elements"] for p in PROJECTS)}


# ---------------------------------------------------------------- language helpers
def fmt(n, dp=0):
    return f"{n:,.{dp}f}"


def t(pair, L):
    s = E(pair[L == "ar"], quote=False)
    return re.sub(r"(?<![\w\d])([+−][\d][\d.,]*)", "\u2066\\1\u2069", s) if L == "ar" else s


BILINGUAL = set()       # filled with every address that exists in both languages


def link(path, L):
    base = re.split(r"[?#]", path)[0]
    return "/ar" + path if L == "ar" and base in BILINGUAL else path


def localize(text, L):
    """Handwritten pages carry both languages (data-en, data-ar). Keep one."""
    if L == "ar":
        text = re.sub(r'(<(\w+)[^>]*? data-en="[^"]*" data-ar="([^"]*)"[^>]*>)[^<]*(</\2>)', lambda m: m.group(1) + m.group(3) + m.group(4), text)
        text = re.sub(r'(<[^>]*?) alt="[^"]*" data-ar-alt="([^"]*)"', r'\1 alt="\2"', text)
        text = re.sub(r'data-en-label="[^"]*" data-ar-label="([^"]*)"(?: aria-label="[^"]*")?', r'aria-label="\1"', text)
        text = re.sub(r'aria-label="[^"]*" (?=aria-label=)', "", text)
    else:
        text = re.sub(r'(?: aria-label="[^"]*")? data-en-label="([^"]*)" data-ar-label="[^"]*"(?: aria-label="[^"]*")?', r' aria-label="\1"', text)
    text = re.sub(r' data-(?:en|ar)(?:-alt)?="[^"]*"', "", text)
    return re.sub(r'href="(/[^"]*)"', lambda m: f'href="{link(m.group(1), L)}"', text)


def wa(L, pair=None):
    hello = pair or ("Hello BASE, I would like to discuss a BIM project.", "السلام عليكم، عندي مشروع وأرغب بالاستفسار عن خدمات BIM لديكم.")
    return f"https://wa.me/{WHATSAPP}?text=" + urllib.parse.quote(hello[L == "ar"])


# ---------------------------------------------------------------- parts
UI = {
    "skip": ("Skip to content", "انتقل إلى المحتوى"), "menu": ("Menu", "القائمة"), "quote": ("Request a quote", "اطلب عرض سعر"), "price": ("Calculate Your Price", "احسب تكلفة مشروعك"), "wa": ("WhatsApp", "واتساب"),
    "home": ("Home", "الرئيسية"), "main": ("Main", "القائمة الرئيسية"), "footer": ("Footer", "روابط أسفل الصفحة"),
}
STROKE = 'fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"'
ARROW = f'<svg viewBox="0 0 28 28" {STROKE}><path d="M4 14h19M15 6l8 8-8 8"/></svg>'


def u(key, L):
    return t(UI[key], L)


def picture(src, alt="", cls="", focus="", eager=False, sizes="100vw"):
    """An image with its smaller copy, when tools/small_images.py has made one."""
    path, _, query = src.partition("?")
    small = path.replace(".webp", "-800.webp")
    from PIL import Image
    w, h = Image.open(os.path.join(ROOT, path.lstrip("/"))).size
    srcset = f' srcset="{small} 800w, {src} {w}w" sizes="{sizes}"' if os.path.exists(os.path.join(ROOT, small.lstrip("/"))) else ""
    return (f'<img src="{src}"{srcset} width="{w}" height="{h}" alt="{E(alt)}"' + (f' class="{cls}"' if cls else "") + (f' style="--focus:{focus}"' if focus else "")
            + (' fetchpriority="high"' if eager else ' loading="lazy"') + ">")


def header(L, path, current):
    links = "".join(f'\n    <a href="{link(h, L)}"{" aria-current=" + chr(34) + ("page" if h == path else "true") + chr(34) if h == current else ""}>{t(n, L)}</a>' for h, n in S.NAV)
    links += (f'\n    <details class="nav-more"><summary>{t(S.EXPLORE_NAME, L)}</summary><div>' + "".join(f'<a href="{link(h, L)}">{t(n, L)}</a>' for h, n in S.EXPLORE) + "</div></details>")
    return f"""<header class="nav" id="nav">
  <a class="nav-brand" href="{link('/', L)}"><img src="/assets/img/brand/logo.png" alt="BASE Design" width="112" height="28"></a>
  <nav class="nav-links" id="menu" aria-label="{u('main', L)}">{links}
    <a class="nav-price" href="{link('/pricing/', L)}"{' aria-current="page"' if path == '/pricing/' else ''} data-track="price_click">{u('price', L)}</a>
    <a class="nav-quote" href="{link('/contact/', L)}"{' aria-current="page"' if path == '/contact/' else ''} data-track="quote_click">{u('quote', L)}</a>
  </nav>
  {switch(L, path)}
  <button class="menu-btn" id="menuBtn" type="button" aria-controls="menu" aria-expanded="false">{u('menu', L)}</button>
</header>"""


def switch(L, path):
    other = "en" if L == "ar" else "ar"
    return f'<a class="lang" href="{link(path, other)}" hreflang="{other}" lang="{other}">{"عربي" if other == "ar" else "English"}</a>'


def footer(L):
    ar = L == "ar"
    cols = []
    for g, name in S.GROUPS[:3]:
        cols.append((name, [(f"/{s['slug']}/", s["name"]) for s in SERVICES if s["group"] == g]))
    cols.append((S.GROUPS[3][1], [(f"/{s['slug']}/", s["name"]) for s in SERVICES if s["group"] == "partner"] + [(f"/{x['slug']}/", x["name"]) for x in LANDING]))
    cols.append((("BASE", "BASE"), [("/about/", ("About", "من نحن")), ("/projects/", ("Projects", "المشاريع")), ("/deliverables/", ("Deliverables and LOD", "الملفات ومستوى التفاصيل (LOD)")),
                                    ("/boq/villa/", ("Villa BOQ sample", "نموذج جدول كميات فيلا")), ("/quote.html", ("Villa quote (Arabic)", "عرض سعر فيلا")), ("/privacy/", ("Privacy", "سياسة الخصوصية"))]))
    nav = "".join(f'<div><h2>{t(n, L)}</h2><ul>' + "".join(f'<li><a href="{link(h, L)}">{t(x, L)}</a></li>' for h, x in items) + "</ul></div>" for n, items in cols)
    return f"""<footer class="foot">
  <nav class="wrap foot-cols" aria-label="{u('footer', L)}">{nav}</nav>
  <div class="wrap foot-end">
    <span>© 2026 BASE Design, {'الكويت' if ar else 'Kuwait'}</span>
    <a href="tel:+{WHATSAPP}" class="num">{PHONE}</a>
    <a href="mailto:{EMAIL}">{EMAIL}</a>
    <a href="{INSTAGRAM}" target="_blank" rel="noopener" dir="ltr">{HANDLE}</a>
  </div>
</footer>"""


def quickbar(L, hello=None, href="/contact/"):
    return f'<div class="quickbar"><a class="btn btn-red" href="{E(link(href, L))}" data-track="quote_click">{u("quote", L)}</a><a class="btn" href="{wa(L, hello)}" target="_blank" rel="noopener">{u("wa", L)}</a></div>'


def cta(L, *items):
    """items: (href, pair, 'red'|'line', attributes)"""
    out = ""
    for href, pair, kind, *extra in items:
        ext = ' target="_blank" rel="noopener"' if href.startswith("http") else ""
        out += f'<a class="btn btn-{kind}" href="{E(link(href, L))}"{ext}{" " + extra[0] if extra else ""}>{t(pair, L)}</a>'
    return f'<div class="cta">{out}</div>'


def price_link(L, slug):
    """The second way to a price, on the pages of services the calculator knows."""
    return f'<a class="price-link" href="{link("/pricing/", L)}?for={pricing.FOR[slug]}" data-track="price_click" data-label="{slug}">{u("price", L)}</a>' if slug in pricing.FOR else ""


def facts(L, *cols):
    body = "".join(f'<div class="facts"><h2>{t(h, L)}</h2><ul>' + "".join(f"<li>{t(x, L)}</li>" for x in items) + "</ul></div>" for h, items in cols)
    return f'<div class="light"><div class="wrap">{body}</div></div>'


def crumbs(L, trail):
    if len(trail) < 2:
        return ""
    return f'<nav class="crumbs" aria-label="{"مسار الصفحة" if L == "ar" else "Breadcrumb"}">' + "".join(
        f'<a href="{link(h, L)}">{t(n, L)}</a>' if i < len(trail) - 1 else f'<span aria-current="page">{t(n, L)}</span>' for i, (h, n) in enumerate(trail)) + "</nav>"


def lead(L, img, h1, lede, buttons, focus="", alt="", trail=()):
    if "villa/hero" in img:
        pic = f'<picture><source media="(max-aspect-ratio:4/5)" srcset="/assets/img/villa/hero-phone.webp?v=4">{picture(img, alt, focus=focus, eager=True)}</picture>'
    else:
        pic = picture(img, alt, focus=focus, eager=True)
    return f'<section class="lead">{pic}<div>{crumbs(L, trail)}<h1>{t(h1, L)}</h1><p class="lede">{t(lede, L)}</p>{buttons}</div></section>'


def head_of(L, title, text=None, level=2):
    return f'<div class="head wrap"><h{level} class="title">{t(title, L)}</h{level}>' + (f'<p class="lede">{t(text, L)}</p>' if text else "") + "</div>"


def packages(L, level=2):
    boxes = ""
    for p in S.PACKAGES:
        boxes += (f'<article><h{level + 1}>{t(p["name"], L)}</h{level + 1}><p>{t(p["who"], L)}</p><ul>' + "".join(f"<li>{t(i, L)}</li>" for i in p["items"])
                  + f'</ul><a class="btn btn-{"red" if p["id"] == "monthly" else "line"}" href="{E(link("/contact/?for=" + p["for"], L))}" data-track="package_click" data-label="{p["id"]}">{t(p["cta"], L)}</a></article>')
    return f"""<section class="light offer" id="outsourcing">
  <div class="wrap">
    <div class="offer-head"><h{level} class="title">{t(("Expand your technical office", "وسّع طاقة مكتبك الفني"), L)}</h{level}>
    <p class="lede">{t(("Get additional BIM production capacity without recruiting and managing another full-time team.", "أنجز مشاريع BIM أكثر مع فريق إضافي جاهز، دون أعباء توظيف فريق جديد وإدارته."), L)}</p></div>
    <div class="packages">{boxes}</div>
    <p class="fine">{t(("Each option is priced on its scope after we see the drawings. The workload and the number of revision rounds are written in the quotation.", "نحدد سعر كل خيار حسب نطاق العمل بعد الاطلاع على المخططات، ونذكر حجم العمل وعدد جولات التعديل في عرض السعر."), L)}</p>
  </div>
</section>"""


def tile(p, L, level=3):
    tall = p.get("tall")
    img = picture(f'/assets/img/work/{p["no"]}.webp', sizes="(max-width:640px) 100vw, 50vw")
    return (f'<a class="work{" tall" if tall else ""}" href="{link("/projects/" + p["slug"] + "/", L)}" data-kind="{p["kind"]}" data-scopes="{" ".join(p["scopes"])}" '
            f'data-no="{p["no"]}" data-concrete="{p["concrete"] or 0}" data-steel="{p["steel"] or 0}" data-levels="{p["levels"]}">{img}'
            f'<div><h{level}>{t(p["name"], L)}</h{level}><p>{t(S.KIND[p["kind"]], L)} · {t(p["place"], L)} · {t(p["floors"], L)}</p></div></a>')


def totals(L):
    rows = [("concrete", ("m³ of concrete modelled", "م³ من الخرسانة المنمذجة")), ("steel", ("tonnes of reinforcement modelled", "طن من حديد التسليح المنمذج")),
            ("measured", ("projects measured", "مشروعاً تم حصر كمياته")), ("elements", ("structural elements in these 3D models", "عنصراً إنشائياً في النماذج المعروضة"))]
    return ('<dl class="totals">' + "".join(f'<div><dt>{t(n, L)}</dt><dd class="count num" data-to="{TOTALS[k]}">{fmt(TOTALS[k])}</dd></div>' for k, n in rows) + "</dl>"
            f'<p class="fine">{t(("Sums of the figures on the project pages. Each building is counted once, at its last revision, and projects without checked figures are left out.", "إجمالي الأرقام المعروضة في صفحات المشاريع. نحسب كل مبنى مرة واحدة حسب آخر إصدار، ونستثني المشاريع التي لم تُدقَّق أرقامها."), L)}</p>')


def compare(L, level=2, buttons=True):
    ar = L == "ar"
    tabs = "".join(f'<button type="button" data-view="{k}" aria-pressed="{"true" if i == 0 else "false"}">{t(n, L)}</button>' for i, (k, n) in enumerate(S.COMPARE))
    act = cta(L, ("/contact/?for=cad", ("Send your CAD drawings", "أرسل مخططات CAD"), "red", 'data-track="quote_click"'), ("/viewer/", ("See the coordinated model in 3D", "شاهد النموذج المنسّق بالأبعاد الثلاثية"), "line")) if buttons else ""
    return f"""<section class="light versus" id="compare">
  <div class="wrap versus-head"><div><h{level} class="title">{t(("From drawing to model", "من المخطط إلى النموذج"), L)}</h{level}>
    <p class="lede">{t(("Drag the line. Both sides show the same villa from the same position.", "حرّك الخط للمقارنة. الجهتان للفيلا نفسها ومن زاوية النظر نفسها."), L)}</p></div>
    <div class="chips" role="group" aria-label="{"طريقة العرض" if ar else "View"}">{tabs}</div></div>
  <div class="versus-box" data-compare style="--at:50%">
    <img data-side="drawing" src="/assets/img/compare/floor-drawing.webp" width="1600" height="1000" loading="lazy" alt="{"رسم خطي للفيلا" if ar else "Line drawing of the villa"}">
    <img data-side="model" src="/assets/img/compare/floor-model.webp" width="1600" height="1000" loading="lazy" alt="{"نموذج الفيلا من زاوية النظر نفسها" if ar else "The villa model from the same position"}">
    <span class="tag tag-a">{"المخطط" if ar else "Drawing"}</span><span class="tag tag-b">{"النموذج" if ar else "Model"}</span>
    <input type="range" min="0" max="100" value="50" aria-label="{"موقع خط المقارنة" if ar else "Position of the comparison line"}"><i aria-hidden="true"></i>
  </div>
  <div class="wrap versus-end"><p class="fine">{t(("The line views were drawn from the model, because client drawings are not published. In a real conversion we start from your DWG, PDF or scan: scale the sheets, set levels and grids, rebuild each element, then lay the model over your drawing to check it.", "استخرجنا الرسومات الخطية هنا من النموذج، لأننا لا ننشر مخططات العملاء. أما في مشروعك فنبدأ من ملف DWG أو PDF أو المخطط الممسوح ضوئياً: نضبط المقياس، ونحدد المناسيب والمحاور، ونعيد بناء كل عنصر، ثم نطابق النموذج مع مخططك."), L)}</p>{act}</div>
</section>"""


def quality(L, level=2):
    steps = "".join(f"<li><h{level + 1}>{t(h, L)}</h{level + 1}><p>{t(p, L)}</p></li>" for h, p in S.QUALITY)
    asks = "".join(f"<details><summary>{t(h, L)}</summary><p>{t(p, L)}</p></details>" for h, p in S.HANDLE)
    return f"""<section class="light quality" id="steps">
  <div class="wrap"><div class="head"><h{level} class="title">{t(("How we check the work", "كيف ندقّق العمل"), L)}</h{level}></div>
  <ol class="steps eight">{steps}</ol>
  <div class="handle"><h{level + 1}>{t(("When the drawings are not perfect", "إذا كانت المخططات ناقصة أو متعارضة"), L)}</h{level + 1}><div class="faq">{asks}</div></div></div>
</section>"""


def deliverables(L, level=2):
    rows = "".join(f'<li><b dir="ltr">{k}</b><div><h{level + 1}>{t(n, L)}</h{level + 1}><p>{t(p, L)}</p></div></li>' for k, n, p in S.DELIVERABLES)
    more = cta(L, ("/deliverables/", ("See the levels of development", "تعرّف على مستويات التفاصيل (LOD)"), "line")) if level == 2 else ""
    return f"""<section class="files" id="deliverables"><div class="wrap">
  <div class="files-head"><h{level} class="title">{t(("Know exactly what you receive", "اعرف بالتحديد ما ستستلمه"), L)}</h{level}>
  <p class="lede">{t(("The file list is written in the quotation, so nothing is assumed at handover.", "نذكر قائمة الملفات في عرض السعر، ليكون كل شيء واضحاً عند التسليم."), L)}</p>{more}</div>
  <ul class="formats">{rows}</ul></div></section>"""


def lod(L):
    ar = L == "ar"
    tabs = "".join(f'<button type="button" role="tab" id="lod-t{k}" aria-controls="lod-{k}" aria-selected="{"true" if i == 0 else "false"}"{"" if i == 0 else " tabindex=" + chr(34) + "-1" + chr(34)}>LOD {k}</button>' for i, (k, *_ ) in enumerate(S.LOD))
    panes = "".join(f'<div role="tabpanel" id="lod-{k}" aria-labelledby="lod-t{k}"{"" if i == 0 else " hidden"}><div class="lod-art">{lod_art.column(k, ar)}</div><div class="lod-text"><h3>{t(n, L)}</h3><p>{t(p, L)}</p><ul>'
                    + "".join(f"<li>{t(x, L)}</li>" for x in items) + "</ul></div></div>" for i, (k, n, p, items) in enumerate(S.LOD))
    return f"""<section class="light lod" id="lod"><div class="wrap">
  <div class="head"><h2 class="title">{t(("One column at four levels", "عمود واحد بأربعة مستويات تفاصيل"), L)}</h2>
  <p class="lede">{t(("Level of development says how much you can rely on an element, not how detailed it looks. It is agreed for each element and each project scope.", "مستوى التفاصيل (LOD) يوضح إلى أي حد يمكنك الاعتماد على معلومات العنصر، وليس مجرد دقة شكله. ونتفق عليه لكل عنصر وفق نطاق المشروع."), L)}</p></div>
  <div class="lod-box" data-tabs><div class="lod-tabs" role="tablist" aria-label="{"مستوى التفاصيل (LOD)" if ar else "Level of development"}">{tabs}</div>{panes}</div>
  <p class="fine">{t(("Illustration, not a project element. Based on the BIMForum Level of Development Specification.", "رسم توضيحي وليس عنصراً من مشروع فعلي، بالاستناد إلى مواصفة BIMForum لمستويات LOD."), L)} <a href="https://bimforum.org/resource/lod-level-of-development-lod-specification/" target="_blank" rel="noopener">bimforum.org</a></p>
</div></section>"""


def testimonials(L):
    """Stays out of the page until site-src/testimonials.json holds a quote the client has agreed to publish."""
    quotes = [q for q in json.loads(read("site-src", "testimonials.json")) if q.get("client_approved") is True]
    if not quotes:
        return ""
    return f'<section class="light voices"><div class="wrap"><h2 class="title">{t(("What clients say", "آراء عملائنا"), L)}</h2>' + "".join(
        f'<figure><blockquote><p>{t(q["quote"], L)}</p></blockquote><figcaption>{t(q["by"], L)}</figcaption></figure>' for q in quotes) + "</div></section>"


def process(L, steps, title=("How it runs", "مراحل العمل")):
    return (f'<section class="light run"><div class="wrap"><h2 class="title">{t(title, L)}</h2><ol class="steps four">'
            + "".join(f"<li><h3>{t(h, L)}</h3><p>{t(p, L)}</p></li>" for h, p in steps) + "</ol></div></section>")


def examples(L, nos, title=("Related projects", "مشاريع ذات صلة")):
    if not nos:
        return ""
    return f'<section>{head_of(L, title)}<div class="works three">' + "".join(tile(BY_NO[n], L) for n in nos) + "</div></section>"


def faq(L, items):
    return (f'<section class="wrap asks"><h2 class="title">{t(("Questions", "أسئلة شائعة"), L)}</h2><div class="faq">'
            + "".join(f"<details><summary>{t(q, L)}</summary><p>{t(a, L)}</p></details>" for q, a in items) + "</div></section>")


def offers(L, slugs):
    rows = {s["slug"]: s for s in SERVICES}
    return '<section class="wrap"><div class="offers">' + "".join(
        f'<a href="{link("/" + s + "/", L)}"><h2>{t(rows[s]["name"], L)}</h2><p>{t(rows[s]["short"], L)}</p>{ARROW}</a>' for s in slugs) + "</div></section>"


def closing(L, title, text, *buttons):
    return f'<section class="wrap closing"><h2 class="title">{t(title, L)}</h2>' + (f'<p class="lede">{t(text, L)}</p>' if text else "") + cta(L, *buttons) + "</section>"


def boq_panel(L):
    return f"""<section class="split"><a class="split-pic" href="{link('/viewer/', L)}">{picture('/assets/img/story/blocks.webp', '', sizes='(max-width:860px) 100vw, 50vw')}</a>
  <div><h2 class="title">{t(("Check a sample bill", "اطّلع على نموذج جدول كميات"), L)}</h2>
  <p>{t(("Rows from an issued villa BOQ, with prices removed. Open the 3D model, choose a row, and the elements it counts turn red.", "بنود من جدول كميات فعلي لفيلا، بدون أسعار. افتح النموذج ثلاثي الأبعاد واختر أي بند، لتظهر العناصر المحسوبة فيه باللون الأحمر."), L)}</p>
  {cta(L, ("/viewer/", ("Open the 3D model", "افتح النموذج ثلاثي الأبعاد"), "red"), ("/assets/samples/base-boq-sample.xlsx", ("Sample Excel", "عينة بصيغة Excel"), "line", "download"), ("/assets/samples/base-boq-sample.pdf", ("Sample PDF", "عينة بصيغة PDF"), "line"))}</div></section>"""


REBAR = json.loads(read("site-src", "rebar.json"))
for r in REBAR:
    data = json.loads(read("assets", "rebar", r["id"], "project.json"))
    if r["visibility"] != "public" or data["visibility"] != "public" or data["id"] != r["id"]:
        sys.exit(f"rebar.json: {r['id']} is not a public project, its files must not be in this repository")
    r["totals"] = data["totals"]
REBAR_FORM = "/contact/?for=structural,rebar&ref=rebar-viewer"
REBAR_HELLO = ("Hello BASE Design, I explored your interactive reinforcement model and would like to receive a quotation for a similar BIM model for my project.",
               "السلام عليكم، اطلعت على نموذج حديد التسليح التفاعلي في موقع BASE Design، وأرغب بعرض سعر لنمذجة مشابهة لمشروعي.")


def rebar_show(L):
    """Homepage: a short film made from the real model. The film loads when the section is near, the bars only in the viewer."""
    return f"""<section class="steel" id="reinforcement">
  <div class="steel-film" data-film="/assets/rebar/villa-032/film"><img src="/assets/rebar/villa-032/poster.webp" srcset="/assets/rebar/villa-032/poster-800.webp 800w, /assets/rebar/villa-032/poster.webp 2560w" sizes="100vw" width="2560" height="1440" loading="lazy" alt="{t(("Reinforcement of a villa, coloured by bar diameter", "حديد تسليح فيلا بألوان تميّز كل قطر"), L)}"></div>
  <div class="wrap steel-text"><h2 class="title">{t(("18,836 Reinforcement Bars.", "18,836 سيخ حديد"), L)}<br>{t(("One Coordinated Model.", "في نموذج واحد منسّق"), L)}</h2>
    <div><p class="lede">{t(("Explore a real reinforcement model developed in Autodesk Revit. Isolate structural elements, inspect reinforcement arrangements and filter bars by level or diameter.", "استعرض نموذج تسليح حقيقياً أُعد على Autodesk Revit. اعزل العناصر الإنشائية، وشاهد توزيع الحديد حسب الدور أو العنصر أو القطر."), L)}</p>
    {cta(L, ("/rebar-viewer/", ("Explore Reinforcement in 3D", "استعرض حديد التسليح بالأبعاد الثلاثية"), "red", 'data-track="model_open" data-label="rebar"'), (REBAR_FORM, ("Request Reinforcement Modelling", "اطلب نمذجة حديد التسليح"), "line", 'data-track="quote_click"'))}</div></div>
</section>"""


def rebar_panel(L):
    """The same model as a half-width panel, for the service, projects and landing pages."""
    n = REBAR[0]["totals"]
    return f"""<section class="split"><a class="split-pic" href="{link('/rebar-viewer/', L)}">{picture('/assets/rebar/villa-032/poster.webp', '', sizes='(max-width:860px) 100vw, 50vw')}</a>
  <div><h2 class="title">{t(("See every bar in 3D", "شاهد كل سيخ بالأبعاد الثلاثية"), L)}</h2>
  <p>{t((f"The reinforcement of a Kuwait villa as it was modelled in Revit: {fmt(n['bars'])} bars in {n['elements']} concrete elements. Filter by floor, element or diameter, and open any column to see its steel.", f"حديد تسليح فيلا في الكويت كما نُمذج على Revit: {fmt(n['bars'])} سيخاً في {n['elements']} عنصراً خرسانياً. اختر الدور أو العنصر أو القطر، وافتح أي عمود لمشاهدة حديده."), L)}</p>
  {cta(L, ("/rebar-viewer/", ("Explore Reinforcement in 3D", "استعرض حديد التسليح بالأبعاد الثلاثية"), "red", 'data-track="model_open" data-label="rebar"'), (REBAR_FORM, ("Request Reinforcement Modelling", "اطلب نمذجة حديد التسليح"), "line", 'data-track="quote_click"'))}</div></section>"""


# ---------------------------------------------------------------- the page itself
ORG = {
    "@type": "Organization", "@id": SITE + "/#organization", "name": "BASE Design", "alternateName": ["BASE Design Kuwait", "BASE Kuwait", "BASE BIM Kuwait", "BASE Architecture & Interior Design", "بيس ديزاين الكويت"], "url": SITE + "/", "logo": SITE + "/assets/img/brand/logo-mark.png",
    "email": EMAIL, "telephone": "+" + WHATSAPP, "address": {"@type": "PostalAddress", "addressCountry": "KW"}, "sameAs": [INSTAGRAM],
    "contactPoint": {"@type": "ContactPoint", "contactType": "sales", "telephone": "+" + WHATSAPP, "email": EMAIL, "availableLanguage": ["ar", "en"]},
    "areaServed": ["Kuwait", "Saudi Arabia", "Qatar", "United Arab Emirates", "Bahrain", "Oman"],
}
MAP = {"imports": {"three": "/assets/vendor/three/three.module.min.js", "/js/bim.js": "/js/bim.js" + V, "/js/walk.js": "/js/walk.js" + V, "/js/project.js": "/js/project.js" + V, "/rebar-viewer/scene.js": "/rebar-viewer/scene.js" + V}}


def csp(inline, extra=(), turnstile=False):
    """extra: more addresses this one page may talk to. turnstile: this page may show the Cloudflare check, once a key is set."""
    hashes = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() + "'" for s in inline)
    script, connect, img, frame = [], ["https://formspree.io", *extra], [], []
    if TURNSTILE and turnstile:
        script.append("https://challenges.cloudflare.com")
        frame.append("https://challenges.cloudflare.com")
    connect += sorted({re.match(r"https://[^/]+", x).group(0) for x in (LEADS, EVENTS) if x})
    if GA:
        script.append("https://www.googletagmanager.com")
        connect += ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://www.googletagmanager.com"]
        img += ["https://*.google-analytics.com", "https://www.googletagmanager.com"]
    if PIXEL:
        script.append("https://connect.facebook.net")
        connect.append("https://www.facebook.com")
        img.append("https://www.facebook.com")
    line = lambda *p: " ".join(x for x in p if x)   # noqa: E731
    return "; ".join([line("default-src 'self'"), line("script-src 'self' 'wasm-unsafe-eval'", hashes, *script), "style-src 'self' 'unsafe-inline'", line("img-src 'self' data: blob:", *img), "font-src 'self'",
                      line("connect-src 'self' blob: data:", *connect), "worker-src 'self' blob:", "object-src 'none'", line("frame-src", *(frame or ["'none'"])), "base-uri 'self'", "form-action 'self' https://formspree.io"])


def page(path, title, desc, body, name=None, current="", css=(), scripts=(), modules=(), three=False, chrome=True, graph=None, trail=(), image=None, hello=None, bar="/contact/", index=True, only=None, preload="", connect=(), turnstile=False):
    """body(L) returns the page between header and footer. trail: [(address, name)] for the breadcrumb."""
    for L in ([only] if only else ["en", "ar"]):
        address = SITE + link(path, L)
        items = [ORG] if path in ("/", "/about/", "/contact/") else []
        if len(trail) > 1:
            items.append({"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n[L == "ar"], "item": SITE + link(h, L)} for i, (h, n) in enumerate(trail)]})
        if graph:
            items += graph(L, address)
        importmap = json.dumps(MAP, separators=(",", ":")) if three else ""
        shot = SITE + (image or f"/assets/img/og/base-{L}.jpg")
        alternates = "" if only or not index else "".join(f'\n<link rel="alternate" hreflang="{h}" href="{SITE}{link(path, x)}">' for h, x in (("en", "en"), ("ar", "ar"), ("x-default", "en")))
        faces = ["readex-pro-200-600-arabic", "ibm-plex-sans-arabic-400-arabic"] if L == "ar" else ["readex-pro-200-600-latin", "ibm-plex-sans-arabic-400-latin"]
        head = f"""<!DOCTYPE html>
<html lang="{L}" dir="{'rtl' if L == 'ar' else 'ltr'}" data-models="{MODELS}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="{csp([importmap] if importmap else [], connect, turnstile)}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{t(title, L)}</title>
<meta name="description" content="{E(desc[L == 'ar'])}">
<meta name="theme-color" content="#0a0a0b">
<meta name="referrer" content="strict-origin-when-cross-origin">{'' if index else chr(10) + '<meta name="robots" content="noindex">'}{chr(10) + f'<meta name="google-site-verification" content="{VERIFY}">' if VERIFY else ''}
<link rel="canonical" href="{address}">{alternates}
<meta property="og:type" content="website">
<meta property="og:site_name" content="BASE Design">
<meta property="og:title" content="{E(title[L == 'ar'])}">
<meta property="og:description" content="{E(desc[L == 'ar'])}">
<meta property="og:url" content="{address}">
<meta property="og:image" content="{shot}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="{'ar_KW' if L == 'ar' else 'en_US'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/img/brand/favicon.svg" type="image/svg+xml">
{"".join(f'<link rel="preload" href="/assets/fonts/{f}.woff2" as="font" type="font/woff2" crossorigin>' + chr(10) for f in faces)}{preload}<link rel="stylesheet" href="/css/site.css{V}">
{"".join(f'<link rel="stylesheet" href="{c}{V}">' + chr(10) for c in css)}{f'<script type="importmap">{importmap}</script>' + chr(10) if importmap else ''}{f'<script type="application/ld+json">{json.dumps({"@context": "https://schema.org", "@graph": items}, ensure_ascii=False)}</script>' + chr(10) if items else ''}</head>
"""
        content = body(L)
        tail = "".join(f'<script src="{s}{V}" defer></script>\n' for s in ("/js/config.js", "/js/site.js", "/js/track.js", *scripts)) + "".join(f'<script type="module" src="{m}{V}"></script>\n' for m in modules)
        if chrome:
            content = f"""<body>
<a class="skip" href="#main">{u('skip', L)}</a>
{header(L, path, current)}
<main id="main">
{content}
</main>
{footer(L)}
{quickbar(L, hello, bar) if bar else ''}
"""
        write(link(path, L), head + content + tail + "</body>\n</html>\n")
    if index:
        SITEMAP.append((path, only))


SITEMAP = []


def write(path, text):
    OUT[(path.lstrip("/") + "index.html") if path.endswith("/") else path.lstrip("/")] = text


def source(name):
    return read("site-src", "pages", name + ".html")


def trail_of(*items):
    return [("/", UI["home"]), *items]


# ---------------------------------------------------------------- pages
def home():
    base = source("home")
    pick = ["021", "004", "009", "019", "017", "024"]      # towers take two places in the grid

    def body(L):
        text = localize(base, L)
        services = "".join(f'<a href="{link("/" + s["slug"] + "/", L)}">{picture(s["img"], sizes="(max-width:760px) 100vw, 50vw", focus=s.get("focus", ""))}<div><h3>{t(s["name"], L)}</h3><p>{t(s["short"], L)}</p></div></a>'
                           for s in SERVICES if s["slug"] in ("bim-modelling", "bim-coordination", "quantity-takeoff", "monthly-bim-support"))
        others = "".join(f'<a href="{link("/" + s["slug"] + "/", L)}">{t(s["name"], L)}</a>' for s in SERVICES if s["slug"] not in ("bim-modelling", "bim-coordination", "quantity-takeoff", "monthly-bim-support"))
        parts = {"wa_monthly": wa(L, ("Hello BASE, I would like to discuss monthly BIM support for our office.", "السلام عليكم، نرغب بالاستفسار عن دعم BIM الشهري لمكتبنا.")), "wa": wa(L),
                 "packages": packages(L), "projects": "".join(tile(BY_NO[n], L) for n in pick), "count": str(len(PROJECTS)), "totals": totals(L), "compare": compare(L),
                 "services": services, "others": others, "deliverables": deliverables(L), "quality": quality(L), "testimonials": testimonials(L), "rebar": rebar_show(L)}
        return re.sub(r"\{\{(\w+)\}\}", lambda m: parts[m.group(1)], text)

    page("/", ("BASE Design Kuwait | BIM services, Revit modelling and BOQ", "BASE Design الكويت | خدمات BIM ونمذجة Revit وحصر الكميات"),
         ("BASE is a BIM practice in Kuwait. Revit modelling, coordination and quantity takeoffs for contractors, consultants and developers, by project or by month.",
          "بيس (BASE) متخصصون في خدمات BIM في الكويت: نمذجة المباني على Revit (ريفيت) وتنسيق التخصصات وحصر الكميات للمقاولين والمكاتب الهندسية والمطورين، بالمشروع أو باتفاق شهري."),
         body, css=["/boq/boq.css"], scripts=["/js/pages.js", "/js/film.js", "/js/models.js", "/boq/boq.js"], modules=["/js/story.js"], three=True,
         preload='<link rel="preload" as="image" href="/assets/img/villa/hero.webp?v=3" media="(min-aspect-ratio:4/5)" fetchpriority="high">\n<link rel="preload" as="image" href="/assets/img/villa/hero-phone.webp?v=4" media="(max-aspect-ratio:4/5)" fetchpriority="high">\n',
         graph=lambda L, a: [{"@type": "WebSite", "@id": SITE + "/#website", "url": SITE + "/", "name": "BASE Design", "alternateName": ["BASE Design Kuwait", "BASE BIM Kuwait", "basebimkw.com"], "inLanguage": ["en", "ar"], "publisher": {"@id": SITE + "/#organization"}}])


def about():
    def body(L):
        return localize(source("about"), L).replace("{{concrete}}", fmt(TOTALS["concrete"])).replace("{{steel}}", fmt(TOTALS["steel"])).replace("{{measured}}", str(TOTALS["measured"]))
    page("/about/", ("About BASE Design Kuwait | BIM modelling and coordination", "من نحن | خدمات BIM وحصر الكميات في الكويت | BASE Design"),
         ("BASE is a Kuwait BIM practice. We model, coordinate and measure buildings for contractors, engineering offices and developers.", "بيس (BASE) متخصصون في BIM في الكويت. ننمذج المباني وننسّق تخصصاتها ونحصر كمياتها للمقاولين والمكاتب الهندسية والمطورين."),
         body, current="/about/", trail=trail_of(("/about/", ("About", "من نحن"))))


def service_pages():
    def hub(L):
        out = f'<section><div class="wrap tiles-top"><h1 class="title">{t(("BIM services", "خدمات BIM"), L)}</h1><p class="lede">{t(("Each page lists what we need, what we do and what you receive.", "في صفحة كل خدمة: المطلوب منك، وخطوات عملنا، وما ستستلمه."), L)}</p></div>'
        for i, (g, name) in enumerate(S.GROUPS):
            rows = [s for s in SERVICES if s["group"] == g]
            out += f'<h2 class="wrap tiles-name">{t(name, L)}</h2><div class="tiles n{len(rows)}">' + "".join(
                f'<a href="{link("/" + s["slug"] + "/", L)}">{picture(s["img"], sizes="(max-width:760px) 100vw, 50vw", focus=s.get("focus", ""), eager=i == 0 and n == 0)}<div><h3>{t(s["name"], L)}</h3><p>{t(s["short"], L)}</p></div></a>' for n, s in enumerate(rows)) + "</div>"
        links = "".join(f'<a href="{link("/" + x["slug"] + "/", L)}">{t(x["name"], L)}</a>' for x in LANDING)
        return out + f'</section><div class="wrap also">{links}</div>' + closing(L, ("Not sure which one you need?", "لست متأكداً من الخدمة المناسبة؟"), ("Send the drawings and say what you want to do with the model.", "أرسل مخططاتك ووضّح لنا الغرض من النموذج، ونرشّح لك الخدمة المناسبة."),
                                         ("/contact/", UI["quote"], "red", 'data-track="quote_click"'), (wa(L), UI["wa"], "line"))
    page("/services/", ("BIM services in Kuwait | Modelling, coordination, quantities", "خدمات BIM في الكويت | نمذجة وتنسيق وحصر كميات"),
         ("All BASE services: structural, architectural and MEP modelling, coordination, clash detection, reinforcement, quantity takeoff, CAD to Revit, shop drawings and monthly support.",
          "خدمات BASE: النمذجة الإنشائية والمعمارية وأعمال MEP، والتنسيق وكشف التعارضات، وحديد التسليح، وحصر الكميات، وتحويل CAD إلى Revit، والمخططات التنفيذية، والدعم الشهري."),
         hub, current="/services/", trail=trail_of(("/services/", ("Services", "الخدمات"))))

    for s in SERVICES:
        path, form = f"/{s['slug']}/", "/contact/?for=" + s["form"]
        hello = (f"Hello BASE, I would like to ask about {s['name'][0]}.", f"السلام عليكم، أرغب بالاستفسار عن خدمة {s['name'][1]}.")
        trail = trail_of(("/services/", ("Services", "الخدمات")), (path, s["name"]))

        def body(L, s=s, form=form, hello=hello, trail=trail):
            extra = {"boq": boq_panel, "compare": compare, "packages": packages}.get(s.get("extra"))
            formats = f'<p class="wrap chipline"><span>{t(("Software and file formats", "البرامج وصيغ الملفات"), L)}</span><b dir="ltr">Autodesk Revit</b>' + "".join(f'<b dir="ltr">{f}</b>' for f in s["formats"]) + "</p>"
            note = f'<p class="wrap note"><span>{t(s["note"], L)}</span></p>' if s.get("note") else ""
            return (lead(L, s["img"], s["h1"], s["lede"], cta(L, (form, UI["quote"], "red", 'data-track="quote_click"'), (wa(L, hello), UI["wa"], "line")).replace("</div>", price_link(L, s["slug"]) + "</div>"), focus=s.get("focus", ""), trail=trail)
                    + formats + facts(L, (("Problems it solves", "مشاكل نساعدك على حلّها"), s["problems"]), (("What we need from you", "المطلوب منك"), s["inputs"]), (("What you receive", "ما ستستلمه"), s["outputs"]))
                    + (rebar_panel(L) if s["slug"] in ("structural-bim", "reinforcement-modelling", "bim-outsourcing") else "") + (extra(L) if extra else "") + process(L, s["process"]) + note + examples(L, s["examples"]) + faq(L, s["faq"])
                    + closing(L, ("Send the drawings, get a scope and a price.", "أرسل مخططاتك، ونجهّز لك نطاق العمل وعرض السعر."), None, (form, UI["quote"], "red", 'data-track="quote_click"'), (wa(L, hello), UI["wa"], "line")) + offers(L, s["related"]))
        page(path, s["title"], s["desc"], body, current="/bim-outsourcing/" if s["slug"] == "bim-outsourcing" else "/services/", trail=trail, hello=hello, bar=form, scripts=["/js/pages.js"],
             graph=lambda L, a, s=s: [{"@type": "Service", "name": s["name"][L == "ar"], "serviceType": s["name"][0], "description": s["desc"][L == "ar"], "url": a, "provider": {"@id": SITE + "/#organization", "@type": "Organization", "name": "BASE Design", "url": SITE + "/"}, "areaServed": ORG["areaServed"]}])


def landing_pages():
    for x in LANDING:
        path, form = f"/{x['slug']}/", "/contact/?for=" + x["form"]
        hello = (f"Hello BASE, I am writing from the {x['name'][0]} page.", f"السلام عليكم، أتواصل معكم من صفحة {x['name'][1]}.")
        trail = trail_of((path, x["name"]))

        def body(L, x=x, form=form, hello=hello, trail=trail):
            rows = "".join(f"<li><h2>{t(h, L)}</h2><p>{t(p, L)}</p></li>" for h, p in x["rows"])
            two = "".join(f'<div class="facts"><h2>{t(h, L)}</h2><ul>' + "".join(f"<li>{t(i, L)}</li>" for i in items) + "</ul></div>" for h, items in ((("You send", "ترسل لنا"), x["give"]), (("You receive", "تستلم منا"), x["get"])))
            act = ((form, x["cta"], "red", 'data-track="quote_click"'), (wa(L, hello), ("Ask on WhatsApp", "استفسر عبر واتساب"), "line"))
            return (lead(L, x["img"], x["h1"], x["lede"], cta(L, *act).replace("</div>", price_link(L, x["slug"]) + "</div>"), focus=x.get("focus", ""), trail=trail) + f'<section class="wrap"><ul class="cases">{rows}</ul></section>'
                    + (boq_panel(L) + rebar_panel(L) if x.get("extra") == "boq" else "") + f'<div class="light two"><div class="wrap">{two}</div></div>' + examples(L, x["examples"], ("From our projects", "من أعمالنا"))
                    + closing(L, ("Start with one building.", "ابدأ بمبنى واحد"), ("You see how we work on a defined scope before agreeing anything longer.", "جرّب طريقة عملنا على نطاق محدد قبل أي اتفاق طويل الأمد."), *act) + offers(L, x["services"]))
        page(path, x["title"], x["desc"], body, trail=trail, hello=hello, bar=form)


def in_short(p):
    """search description of a project: only what its data says"""
    out = []
    for i, (made, dot, conc, steel) in enumerate(((", modelled in Revit from ", ", ", "m³ of concrete", "t of steel"), ("، نموذج Revit من ", "، ", "م³ خرسانة", "طن حديد"))):
        text = f"{p['name'][i]}{dot}{p['floors'][i]}{made}{S.SOURCE[p['source']][i]}"
        work = dot.join(S.SCOPE[k][i].replace("Structural BIM", "structure").replace("B", "b", 1).replace("R", "r", 1).replace("Q", "q", 1) for k in p["scopes"])
        figures = "" if not p["concrete"] else f" {fmt(p['concrete'])} {conc}" + (f"{(' and ', ' و')[i]}{fmt(p['steel'])} {steel}" if p["steel"] else "") + "."
        out.append(text + (f": {work}." if len(text + work + figures) < 168 else ".") + figures)
    return tuple(out)


def project_pages():
    kinds = [k for k in S.KINDS if any(p["kind"] == k for p in PROJECTS)]

    def index(L):
        ar = L == "ar"
        button = lambda name, k, label: f'<button type="button" data-{name}="{k}" aria-pressed="{"true" if not k else "false"}">{t(label, L)}</button>'   # noqa: E731
        ask = f'<a class="work ask" href="{link("/contact/", L)}"><div><h2>{t(("Your project next", "المشروع القادم مشروعك"), L)}</h2><p>{t(("Send your drawings", "أرسل مخططاتك"), L)}</p></div></a>'
        return f"""<section class="projects" id="projects">
  <div class="wrap projects-top"><h1 class="title">{t(("Projects", "المشاريع"), L)}</h1><p class="lede">{t(("Buildings in Kuwait modelled in Revit, with figures from each model. Client names stay private.", "مبانٍ في الكويت نمذجناها على Revit، مع كميات مستخرجة من كل نموذج. نحافظ على خصوصية أسماء العملاء."), L)}</p>
    <div class="toolbar"><div class="filters" role="group" aria-label="{"نوع المبنى" if ar else "Building type"}">{button("kind", "", ("All", "الكل"))}{"".join(button("kind", k, S.KINDS[k]) for k in kinds)}</div>
    <div class="filters" role="group" aria-label="{"نطاق العمل" if ar else "Scope"}">{button("scope", "", ("Any scope", "جميع الأعمال"))}{"".join(button("scope", k, n) for k, n in S.SCOPE.items() if k != "structure")}</div>
    <label class="sort"><span>{"الترتيب حسب" if ar else "Sort"}</span><select id="sort"><option value="concrete">{"الخرسانة" if ar else "Concrete"}</option><option value="steel">{"الحديد" if ar else "Steel"}</option><option value="levels">{"الأدوار" if ar else "Storeys"}</option><option value="no">{"رقم المشروع" if ar else "Project no."}</option></select></label></div>
    <p class="found" id="found" role="status" data-one="{"مشروع واحد" if ar else "1 project"}" data-many="{"عدد المشاريع: #" if ar else "# projects"}" data-none="{"لا توجد مشاريع مطابقة لهذه الخيارات." if ar else "No project matches both filters"}"></p></div>
  <div class="works" id="grid">{"".join(tile(p, L, 2) for p in sorted(PROJECTS, key=lambda p: -(p["concrete"] or 0)))}{ask}</div>
  <div class="wrap">{totals(L)}</div></section>""" + rebar_panel(L) + closing(L, ("Have a similar building?", "عندك مبنى مشابه؟"), None, ("/contact/", UI["quote"], "red", 'data-track="quote_click"'), (wa(L), UI["wa"], "line"))
    page("/projects/", ("BIM projects in Kuwait | Towers, villas, chalets | BASE Design", "مشاريع BIM في الكويت | أبراج وفلل وشاليهات | BASE Design"),
         (f"{len(PROJECTS)} Revit models of towers, buildings, villas and chalets in Kuwait, with concrete and steel quantities and a live 3D view of each.", f"{len(PROJECTS)} نموذج Revit لأبراج وعمارات وفلل وشاليهات في الكويت، مع كميات الخرسانة والحديد وعرض ثلاثي الأبعاد لكل مشروع."),
         index, current="/projects/", scripts=["/js/pages.js"], trail=trail_of(("/projects/", ("Projects", "المشاريع"))))

    for i, p in enumerate(PROJECTS):
        path = f"/projects/{p['slug']}/"
        services = [s for s, need in (("structural-bim", "structure"), ("architectural-bim", "architecture"), ("reinforcement-modelling", "rebar"), ("quantity-takeoff", "quantities")) if need in p["scopes"]]
        kinds_form = {"commercial": "commercial", "building": "building", "tower": "tower", "villa": "villa", "chalet": "chalet"}
        form = f"/contact/?type={kinds_form[p['kind']]}&ref={p['slug']}"
        hello = (f"Hello BASE, I have a project similar to {p['name'][0]}.", f"السلام عليكم، عندي مشروع مشابه لمشروع {p['name'][1]}.")
        trail = trail_of(("/projects/", ("Projects", "المشاريع")), (path, p["name"]))
        before, after = PROJECTS[i - 1], PROJECTS[(i + 1) % len(PROJECTS)]

        def body(L, p=p, services=services, form=form, hello=hello, trail=trail, before=before, after=after):
            ar, m3, ton = L == "ar", "م³" if L == "ar" else "m³", "طن" if L == "ar" else "t"
            n = lambda v, dp, unit: f'<span class="num">{fmt(v, dp)}</span> {unit}'   # noqa: E731
            big = [(("Concrete", "الخرسانة"), p["concrete"], m3), (("Reinforcement", "حديد التسليح"), p["steel"], ton), (("Structural elements in this 3D view", "عنصراً إنشائياً في هذا العرض"), p["elements"], "")]
            tally = "".join(f'<div><b><span class="num">{fmt(v, 1 if v % 1 else 0)}</span> {unit}</b><span>{t(k, L)}</span></div>' for k, v, unit in big if v)
            rows = [(("Building type", "نوع المبنى"), t(S.KIND[p["kind"]], L)), (("Location", "الموقع"), t(p["place"], L)), (("Floors", "الأدوار"), t(p["floors"], L)), (("Modelled from", "مصدر النمذجة"), t(S.SOURCE[p["source"]], L)), (("Software", "البرنامج"), '<span dir="ltr">Autodesk Revit</span>')]
            for key, label, unit in (("bua", ("Built-up area", "إجمالي مسطحات البناء"), "م²" if ar else "m²"), ("block", ("Blockwork", "الطابوق"), "م²" if ar else "m²"), ("excavation", ("Excavation", "كمية الحفر"), m3), ("sheets", ("Bar bending sheets", "جداول التفريد"), "")):
                if p.get(key):
                    rows.append((label, n(p[key], 1 if p[key] % 1 else 0, unit)))
            if p["concrete"] and p["steel"]:
                rows.append((("Steel per m³ of concrete", "كمية الحديد لكل م³ خرسانة"), n(p["steel"] * 1000 / p["concrete"], 0, "كجم" if ar else "kg")))
            table = "".join(f"<div><dt>{t(k, L)}</dt><dd>{v}</dd></div>" for k, v in rows)
            scope = "".join(f"<li>{t(S.SCOPE[k], L)}</li>" for k in p["scopes"])
            turn = f'<div class="m-rot"><button type="button" data-turn="-1" aria-label="{"تدوير إلى اليسار" if ar else "Rotate left"}">&#10226;</button><button type="button" data-turn="1" aria-label="{"تدوير إلى اليمين" if ar else "Rotate right"}">&#10227;</button></div>'
            return f"""<section class="case" data-project="{p['no']}">
  <div class="case-view">{picture(f"/assets/img/work/{p['no']}.webp", ("النموذج " if ar else "Model of ") + p["name"][ar], eager=True)}<canvas aria-label="{"نموذج ثلاثي الأبعاد، اسحب لتدويره" if ar else "3D model, drag to turn it"}"></canvas>{turn}<button type="button" class="btn btn-line case-open" hidden>{"دوّر النموذج" if ar else "Turn it in 3D"}</button></div>
  <div class="case-text">{crumbs(L, trail)}<h1>{t(p['name'], L)}</h1><p class="lede">{t(p['scope'], L)}</p>
  {cta(L, (form, ("Request a similar project", "اطلب مشروعاً مشابهاً"), "red", 'data-track="quote_click"'), (wa(L, hello), UI["wa"], "line"))}</div>
</section>
{f'<section class="wrap tally n{tally.count("<div>")}" aria-label="{"كميات المشروع" if ar else "Project quantities"}">{tally}</section>' if tally else ""}
<div class="light case-info"><div class="wrap">
  <div class="facts"><h2>{t(("Project", "المشروع"), L)}</h2><dl class="qty">{table}</dl></div>
  <div class="facts"><h2>{t(("Work done", "الأعمال المنجزة"), L)}</h2><ul>{scope}</ul></div>
  <div class="facts"><h2>{t(("About the model", "عن النموذج"), L)}</h2><p>{t(p['note'], L)}</p><p class="fine">{t(("The 3D view shows the concrete structure. Client and project names are withheld.", "يعرض النموذج الهيكل الخرساني فقط. نحتفظ بأسماء العملاء والمشاريع حفاظاً على الخصوصية."), L)}</p></div>
</div></div>
<section><div class="works three">{tile(before, L, 2)}{tile(after, L, 2)}<a class="work ask" href="{link('/projects/', L)}"><div><h2>{t(("All projects", "جميع المشاريع"), L)}</h2><p>{len(PROJECTS)} {"مشروعاً" if ar else "models"}</p></div></a></div></section>
{offers(L, services)}"""
        page(path, (f"{p['name'][0]} | BIM project | BASE Design", f"{p['name'][1]} | مشروع BIM | BASE Design"),
             in_short(p),
             body, current="/projects/", scripts=["/js/models.js"], modules=["/js/case.js"], three=True, trail=trail, image=f"/assets/img/og/{p['no']}.jpg", hello=hello, bar=form)


def deliverables_page():
    trail = trail_of(("/deliverables/", ("Deliverables", "التسليمات")))
    page("/deliverables/", ("BIM deliverables and LOD 200, 300, 350, 400 explained | BASE Design", "تسليمات BIM ومستويات التفاصيل LOD 200 و300 و350 و400 | BASE Design"),
         ("The files you receive from a BIM project, and what LOD 200, 300, 350 and 400 mean, shown on one reinforced concrete column.", "تعرّف على الملفات التي تستلمها من مشروع BIM، وعلى معنى مستويات التفاصيل LOD 200 و300 و350 و400 من خلال عمود خرساني واحد."),
         lambda L: f'<div class="under-nav wrap">{crumbs(L, trail)}</div>' + deliverables(L, 1) + lod(L) + boq_panel(L) + closing(L, ("Tell us which files you need.", "ما الملفات التي تحتاجها؟"), ("If you are not sure about the level of development, say what the model is for and we will suggest one.", "إذا لم تكن متأكداً من مستوى التفاصيل المناسب، وضّح لنا الغرض من النموذج ونقترح عليك المستوى الملائم."), ("/contact/", UI["quote"], "red", 'data-track="quote_click"'), (wa(L), UI["wa"], "line")),
         current="/services/", scripts=["/js/pages.js"], trail=trail)


def contact_page():
    import quote_form
    page("/contact/", ("Request a BIM quote | BASE Design Kuwait", "اطلب عرض سعر BIM | BASE Design الكويت"),
         ("Describe your building and the files you have. We review the scope and reply with a price, by form, WhatsApp, phone or email.", "صف لنا مشروعك والملفات المتوفرة لديك. نراجع نطاق العمل ونرسل لك عرض السعر، عبر النموذج أو واتساب أو الهاتف أو البريد الإلكتروني."),
         lambda L: quote_form.render(L, t, link, wa(L), FORM, PHONE, EMAIL, WHATSAPP, picture), current="/contact/", scripts=["/js/quote.js"], bar="", turnstile=True, trail=trail_of(("/contact/", UI["quote"])))


def pricing_page():
    hello = ("Hello BASE, I would like a price for a project.", "السلام عليكم، أرغب بعرض سعر لمشروعي.")
    page("/pricing/", ("BOQ and BIM price calculator | BASE Design Kuwait", "حاسبة أسعار حصر الكميات وBIM | BASE Design الكويت"),
         ("Calculate a preliminary price for a villa BOQ or BIM model in Kuwait, then send the project for an official quotation.", "احسب السعر التقديري لحصر كميات فيلتك أو لنموذج BIM في الكويت، ثم أرسل بيانات المشروع للحصول على عرض سعر رسمي."),
         lambda L: pricing.render(L, t, link, wa(L, hello)), css=["/css/pricing.css"], scripts=["/js/pricing-engine.js", "/js/pricing-pdf.js", "/js/pricing.js"], bar="",
         connect=(re.match(r"https://[^/]+", PRICES).group(0),) if PRICES else (), turnstile=True, trail=trail_of(("/pricing/", UI["price"])))


def tools_pages():
    three = dict(three=True, chrome=False, trail=trail_of())
    page("/viewer/", ("Interactive BIM model of a Kuwait villa | BASE Design", "نموذج BIM تفاعلي لفيلا في الكويت | BASE Design"),
         ("Isolate disciplines, cut sections and take apart a real Revit model of a Kuwait villa, with the BOQ row behind each element.", "اعزل التخصصات واعمل قطاعات وفكّك عناصر نموذج Revit حقيقي لفيلا في الكويت، مع بند جدول الكميات لكل عنصر."),
         lambda L: localize(source("viewer"), L).replace("{{switch}}", switch(L, "/viewer/")), css=["/viewer/viewer.css"], modules=["/viewer/viewer.js"], **three)
    page("/walk/", ("Walk through a villa model | BASE Design Kuwait", "جولة افتراضية داخل فيلا | BASE Design الكويت"),
         ("Walk from the street to the roof of a Kuwait villa, in the browser, inside its Revit model.", "تجوّل من الشارع حتى سطح فيلا في الكويت داخل نموذج Revit، مباشرة من المتصفح."),
         lambda L: localize(source("walk"), L).replace("{{switch}}", switch(L, "/walk/")), css=["/walk/walk.css"], modules=["/walk/walk.js"], **three)


def rebar_pages():
    """/rebar-viewer/ opens the featured project. Every public project in site-src/rebar.json also gets /rebar-viewer/<id>/."""
    for r in REBAR:
        for path in (["/rebar-viewer/"] if r.get("featured") else []) + [f"/rebar-viewer/{r['id']}/"]:
            main = path == "/rebar-viewer/"
            title = ("3D reinforcement viewer | Real Revit rebar model | BASE Design", "نموذج حديد التسليح ثلاثي الأبعاد | نموذج Revit حقيقي | BASE Design") if main else (f"{r['name'][0]} | 3D reinforcement | BASE Design", f"{r['name'][1]} | حديد التسليح | BASE Design")

            def body(L, r=r, path=path):
                fill = {"title": t(r["name"], L), "switch": switch(L, path), "quote": E(link(REBAR_FORM, L)), "wa": E(wa(L, REBAR_HELLO)), "base": f"/assets/rebar/{r['id']}/", "poster": f"/assets/rebar/{r['id']}/poster-800.webp"}
                return re.sub(r"\{\{(\w+)\}\}", lambda m: fill[m.group(1)], localize(source("rebar"), L))
            page(path, title, r["desc"], body, css=["/rebar-viewer/viewer.css"], modules=["/rebar-viewer/viewer.js"], three=True, chrome=False, index=main, image="/assets/img/og/rebar.jpg", trail=trail_of(("/rebar-viewer/", ("Reinforcement viewer", "نموذج حديد التسليح"))))


def gallery_page():
    """/villa-gallery/: every villa with checked figures, one at a time in the live 3D view. Without scripts the pictures lead to the project pages."""
    villas = [p for p in PROJECTS if p["kind"] == "villa" and p["verified"]]
    name, trail = ("Villa gallery", "معرض الفلل"), trail_of(("/villa-gallery/", ("Villa gallery", "معرض الفلل")))
    count, r = len(villas), REBAR[0]

    def body(L):
        ar = L == "ar"
        m3, ton = ("م³", "طن") if ar else ("m³", "t")
        num = lambda v, unit: f'<span class="num">{fmt(v, 1 if v % 1 else 0)}</span> {unit}'   # noqa: E731
        strip = panels = ""
        for i, p in enumerate(villas):
            on = i == 0
            href = link(f"/projects/{p['slug']}/", L)
            strip += (f'<li><a href="{href}" data-villa="{p["no"]}" data-slug="{p["slug"]}"{" aria-current=" + chr(34) + "true" + chr(34) if on else ""}>{picture(f"/assets/img/gallery/{p['no']}.webp", sizes="240px")}<span>{t(p["name"], L)}</span></a></li>')
            rows = [(("Floors", "الأدوار"), t(p["floors"], L)), (("Concrete", "الخرسانة"), p["concrete"] and num(p["concrete"], m3)), (("Reinforcement", "حديد التسليح"), p["steel"] and num(p["steel"], ton)),
                    (("Elements in the 3D model", "عدد عناصر النموذج"), num(p["elements"], "")), (("Modelled from", "مصدر النمذجة"), t(S.SOURCE[p["source"]], L))]
            table = "".join(f"<div><dt>{t(k, L)}</dt><dd>{v}</dd></div>" for k, v in rows if v)
            panels += (f'<article data-panel="{p["no"]}"{"" if on else " hidden"}><h2>{t(p["name"], L)}</h2><p>{t(p["place"], L)}</p><dl class="qty">{table}</dl>'
                       + cta(L, (f"/contact/?type=villa&ref={p['slug']}", ("Request a similar project", "اطلب مشروعاً مشابهاً"), "red", 'data-track="quote_click"'), (f"/projects/{p['slug']}/", ("Project details", "تفاصيل المشروع"), "line")) + "</article>")
        strip += f'<li><a href="{link("/rebar-viewer/", L)}" class="vg-rebar">{picture(f"/assets/rebar/{r['id']}/poster.webp", sizes="240px")}<span>{t(r["name"], L)}<small>{t(("Reinforcement in 3D", "حديد التسليح بالأبعاد الثلاثية"), L)}</small></span></a></li>'
        kinds = "".join(f'<button type="button" data-mark="{k}" aria-pressed="false">{t(n, L)}</button>' for k, n in ((1, ("Columns", "الأعمدة")), (2, ("Beams", "الجسور")), (0, ("Slabs", "البلاطات")), (4, ("Concrete walls", "الجدران الخرسانية"))))
        turn = f'<div class="m-rot"><button type="button" data-turn="-1" aria-label="{"تدوير إلى اليسار" if ar else "Rotate left"}">&#10226;</button><button type="button" data-turn="1" aria-label="{"تدوير إلى اليمين" if ar else "Rotate right"}">&#10227;</button></div>'
        first = villas[0]
        return f"""<section class="vg" id="gallery">
  <div class="wrap vg-top">{crumbs(L, trail)}<h1 class="title">{t(name, L)}</h1><p class="lede">{t((f"The concrete structure of {count} Kuwait villas, taken from their Revit models. Choose a villa, turn it, and build it up storey by storey.", f"الهيكل الخرساني لـ {count} فلل في الكويت من نماذج Revit. اختر فيلا ودوّرها وتابع بناءها دوراً بعد دور."), L)}</p></div>
  <div class="vg-main">
    <div class="case-view vg-view" id="vgView">{picture(f"/assets/img/gallery/{first['no']}.webp", ("النموذج " if ar else "Model of ") + first["name"][ar], eager=True, sizes="(max-width:1000px) 100vw, 72vw")}<canvas tabindex="0" aria-label="{"نموذج ثلاثي الأبعاد، اسحب لتدويره أو استخدم مفاتيح الأسهم" if ar else "3D model, drag to turn it or use the arrow keys"}"></canvas>{turn}<button type="button" class="btn btn-line case-open" hidden>{"دوّر النموذج" if ar else "Turn it in 3D"}</button></div>
    <div class="vg-side">
      <div aria-live="polite">{panels}</div>
      <div class="vg-tools" id="vgTools" hidden>
        <h3 id="vgUp">{t(("Storeys built", "الأدوار الظاهرة"), L)}</h3><div class="chips" id="vgLevels" role="group" aria-labelledby="vgUp" data-all="{"الكل" if ar else "All"}"></div>
        <h3 id="vgMark">{t(("Highlight", "تمييز العناصر"), L)}</h3><div class="chips" role="group" aria-labelledby="vgMark">{kinds}</div>
      </div>
    </div>
  </div>
  <ul class="vg-strip" id="vgStrip" aria-label="{"الفلل" if ar else "Villas"}">{strip}</ul>
  <p class="wrap fine vg-fine">{t(("The view shows the concrete structure, without stairs, blockwork or finishes. Client names stay private.", "يعرض النموذج الهيكل الخرساني دون الأدراج والطابوق والتشطيبات. نحافظ على خصوصية أسماء العملاء."), L)}</p>
</section>""" + closing(L, ("Have a villa to model?", "عندك فيلا وتحتاج نموذج BIM لها؟"), ("Send the drawings you have, PDF, CAD or scans.", "أرسل المخططات المتوفرة لديك، سواء PDF أو CAD أو نسخاً ممسوحة ضوئياً."), ("/contact/?type=villa", UI["quote"], "red", 'data-track="quote_click"'), (wa(L), UI["wa"], "line"))
    page("/villa-gallery/", ("Villa gallery in 3D | Kuwait villa structures | BASE Design", "معرض الفلل ثلاثي الأبعاد | هياكل فلل في الكويت | BASE Design"),
         (f"Turn {count} Kuwait villa structures in 3D, taken from their Revit models, and build each one up storey by storey with its concrete and steel quantities.", f"استعرض الهياكل الخرسانية لـ {count} فلل في الكويت بالأبعاد الثلاثية من نماذج Revit، وتابع بناء كل فيلا دوراً بعد دور مع كميات الخرسانة والحديد."),
         body, css=["/villa-gallery/gallery.css"], scripts=["/js/models.js"], modules=["/villa-gallery/gallery.js"], three=True, trail=trail, image=f"/assets/img/og/{villas[0]['no']}.jpg", bar="/contact/?type=villa")


def small_pages():
    page("/privacy/", ("Privacy | BASE Design Kuwait", "سياسة الخصوصية | BASE Design الكويت"), ("What happens to the details and drawings you send to BASE Design.", "كيف نتعامل مع البيانات والمخططات التي ترسلها إلى BASE Design."),
         lambda L: localize(source("privacy"), L), trail=trail_of(("/privacy/", ("Privacy", "سياسة الخصوصية"))))
    page("/404.html", ("Page not found | BASE Design", "الصفحة غير موجودة | BASE Design"), ("This page does not exist.", "لم نعثر على هذه الصفحة."),
         lambda L: f'<section class="wrap lost"><h1 class="title">This page is not here.</h1><p class="lede" lang="ar" dir="rtl">لم نعثر على هذه الصفحة.</p>' + cta(L, ("/", ("Home", ""), "red"), ("/projects/", ("Projects", ""), "line"), ("/ar/", ("العربية", ""), "line")) + "</section>",
         index=False, only="en")
    moved = {"services/bim.html": "/bim-modelling/", "services/coordination.html": "/bim-coordination/", "services/boq.html": "/quantity-takeoff/", "services/partner.html": "/bim-outsourcing/", "boq/index.html": "/quantity-takeoff/"}
    for old, new in moved.items():
        OUT[old] = f'<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Moved</title>\n<meta name="robots" content="noindex">\n<link rel="canonical" href="{SITE}{new}">\n<meta http-equiv="refresh" content="0; url={new}">\n</head>\n<body><p>This page moved to <a href="{new}">{new}</a>.</p></body>\n</html>\n'


def data_files():
    rows = []
    for path, only in SITEMAP:
        for L in ([only] if only else ["en", "ar"]):
            alt = "" if only else "".join(f'<xhtml:link rel="alternate" hreflang="{h}" href="{SITE}{link(path, x)}"/>' for h, x in (("en", "en"), ("ar", "ar"), ("x-default", "en")))
            rows.append(f"  <url><loc>{SITE}{link(path, L)}</loc><lastmod>{UPDATED}</lastmod>{alt}</url>")
    rows.append(f"  <url><loc>{SITE}/boq/villa/</loc></url>")
    rows.append(f"  <url><loc>{SITE}/quote.html</loc></url>")
    OUT["sitemap.xml"] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + "\n".join(rows) + "\n</urlset>\n"
    OUT["robots.txt"] = f"User-agent: *\nAllow: /\nDisallow: /site-src/\nDisallow: /tools/\n\nSitemap: {SITE}/sitemap.xml\n"


BILINGUAL |= {"/", "/about/", "/services/", "/projects/", "/deliverables/", "/contact/", "/viewer/", "/walk/", "/privacy/", "/rebar-viewer/", "/villa-gallery/", "/pricing/"}
BILINGUAL |= {f"/{s['slug']}/" for s in SERVICES + LANDING} | {f"/projects/{p['slug']}/" for p in PROJECTS} | {f"/rebar-viewer/{r['id']}/" for r in REBAR}
for build in (home, about, service_pages, landing_pages, project_pages, deliverables_page, contact_page, pricing_page, tools_pages, rebar_pages, gallery_page, small_pages, data_files):
    build()

def older_pages():
    """The two older Arabic pages keep their own layout; the builder writes their content rules and file versions."""
    for f in ("quote.html", "boq/villa/index.html"):
        text = re.sub(r'\n<meta http-equiv="Content-Security-Policy"[^>]*>', "", read(f))
        text = re.sub(r'((?:src|href)="/(?:js/(?:config|site|track)\.js|css/older\.css))(?:\?v=\w+)?"', rf'\1{V}"', text)
        text = re.sub(r'<html lang="ar" dir="rtl"(?: data-models="[^"]*")?>', f'<html lang="ar" dir="rtl" data-models="{MODELS}">', text, count=1)
        rules = csp(re.findall(r"<script>(.*?)</script>", text, re.S))
        OUT[f] = text.replace('<meta charset="utf-8">', f'<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="{rules}">', 1)


older_pages()
stale = [f for f, text in OUT.items() if not os.path.exists(os.path.join(ROOT, f)) or read(f) != text]
if "--check" in sys.argv:
    sys.exit("out of date: " + ", ".join(stale[:8]) if stale else 0)
for f in stale:
    os.makedirs(os.path.dirname(os.path.join(ROOT, f)) or ROOT, exist_ok=True)
    open(os.path.join(ROOT, f), "w", encoding="utf-8").write(OUT[f])
print(f"{len(OUT)} files, {len(stale)} written, version {V[3:]}, totals {TOTALS}")
