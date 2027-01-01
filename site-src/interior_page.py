"""The pages of BASE Interior. tools/build_site.py passes itself in as h, so every helper of the site is shared."""
import interior as I

P = I.PIC
AT = [0, 5.4, 11, 15.5, 22, 26.5, 31]        # seconds at which each room starts in tour.mp4; written by the film script


def pic(h, L, key, alt="", sizes="100vw", eager=False, cls=""):
    return h.picture(f"{P}{key}.webp", alt, cls=cls, eager=eager, sizes=sizes)


def tag(h, L):
    return f'<p class="in-tag">{h.t(I.CONCEPT, L)}</p>'


def hero(h, L):
    t = lambda p: h.t(p, L)   # noqa: E731
    return f"""<section class="in-hero" id="top">
  <div class="in-hero-film steel-film" data-film="{P}film">{pic(h, L, "living", ("صالة معيشة بارتفاع دورين، تصوّر تصميمي" if L == "ar" else "Double-height living room, concept visualisation"), eager=True)}</div>
  <div class="in-hero-text wrap"><p class="in-mark">{t(I.NAME)}</p><h1>{t(I.H1)}</h1>
    <div><p class="lede">{t(I.LEDE)}</p>
    {h.cta(L, (I.FORM, I.ASK, "red", 'data-track="interior_quote_click"'), ("#walk", I.EXPLORE, "line"))}</div>{tag(h, L)}</div>
</section>"""


def chain(h, L):
    return f'<section class="light in-chain"><div class="wrap"><h2 class="title">{h.t(I.CHAIN_H, L)}</h2><ol>' + "".join(f"<li>{h.t(x, L)}</li>" for x in I.CHAIN) + "</ol></div></section>"


def tour(h, L):
    t = lambda p: h.t(p, L)   # noqa: E731
    stills = "".join(f'<figure data-at="{AT[i]}"{"" if i else " class=on"}>{pic(h, L, img, n[L == "ar"])}<figcaption><b>{t(n)}</b><span>{t(p)}</span></figcaption></figure>' for i, (k, n, img, p) in enumerate(I.TOUR))
    rooms = "".join(f'<button type="button" data-room="{i}" aria-pressed="{"false" if i else "true"}">{t(n)}</button>' for i, (k, n, *_ ) in enumerate(I.TOUR))
    return f"""<section class="in-tour" id="walk" data-tour="{P}tour">
  <div class="head wrap"><h2 class="title">{t(I.TOUR_H)}</h2><p class="lede">{t(I.TOUR_P)}</p></div>
  <div class="in-track"><div class="in-screen">{stills}
    <div class="in-bar wrap"><div class="chips" role="group" aria-label="{"الغرف" if L == "ar" else "Rooms"}">{rooms}</div><button type="button" class="in-play" data-play="{"تشغيل الجولة" if L == "ar" else "Play the walk"}" data-pause="{"إيقاف" if L == "ar" else "Pause"}" hidden></button></div>
  </div></div>
</section>"""


def rooms(h, L):
    out = ""
    for key, n, p, shape in I.ROOMS:
        out += f'<figure class="in-{shape}" data-in>{pic(h, L, key, n[L == "ar"], "100vw" if shape == "full" else "(max-width:860px) 100vw, 60vw")}<figcaption><h3>{h.t(n, L)}</h3><p>{h.t(p, L)}</p></figcaption></figure>'
    return f'<section class="light in-rooms" id="services"><div class="head wrap"><h2 class="title">{h.t(I.ROOMS_H, L)}</h2></div><div class="in-flow">{out}</div></section>'


def styles(h, L):
    t = lambda p: h.t(p, L)   # noqa: E731
    ar = L == "ar"
    tabs = "".join(f'<button type="button" role="tab" id="st-{k}" aria-controls="sp-{k}" aria-selected="{"false" if i else "true"}"{" tabindex=-1" if i else ""}>{t(n)}</button>' for i, (k, n, *_ ) in enumerate(I.STYLES))
    panes = "".join(f'<div role="tabpanel" id="sp-{k}" aria-labelledby="st-{k}"{" hidden" if i else ""}>{pic(h, L, "style-" + k, n[ar])}<div class="in-cap wrap"><p>{t(p)}</p><span class="in-dots" aria-hidden="true">' + "".join(f'<i style="background:{c}"></i>' for c in pal.split()) + "</span></div></div>" for i, (k, n, p, pal) in enumerate(I.STYLES))
    return f"""<section class="in-styles" id="styles"><div class="head wrap"><h2 class="title">{t(I.STYLES_H)}</h2><p class="lede">{t(I.STYLES_P)}</p></div>
  <div class="in-tabs" data-tabs data-event="interior_style"><div class="wrap chips" role="tablist" aria-label="{"الأسلوب" if ar else "Style"}">{tabs}</div>{panes}</div>{tag(h, L).replace("in-tag", "in-tag wrap")}</section>"""


def change(h, L):
    t = lambda p: h.t(p, L)   # noqa: E731
    ar = L == "ar"
    imgs = "".join(pic(h, L, k if k == "living" else "stage-" + k, n[ar], cls="" if i else "on") for i, (k, n, p) in enumerate(I.CHANGE))
    steps = "".join(f'<li{"" if i else " class=on"}><button type="button"><b>{t(n)}</b><span>{t(p)}</span></button></li>' for i, (k, n, p) in enumerate(I.CHANGE))
    chips = "".join(f'<button type="button" data-stage="{P}stage-{k}.webp" aria-pressed="{"false" if i else "true"}">{t(n)}</button>' for i, (k, n, p) in enumerate(I.CHANGE[:-1]))
    return f"""<section class="in-change" id="transformation"><div class="head wrap"><h2 class="title">{t(I.CHANGE_H)}</h2><p class="lede">{t(I.CHANGE_P)}</p></div>
  <div class="in-track" data-change><div class="in-screen"><div class="in-stack">{imgs}</div><ol class="in-steps wrap">{steps}</ol></div></div>
  <div class="in-wipe wrap"><div class="versus-head"><h3>{t(I.WIPE_H)}</h3><div class="chips" role="group" aria-label="{"المرحلة" if ar else "Stage"}">{chips}</div></div>
  <div class="versus-box" data-wipe style="--at:50%">{pic(h, L, "stage-concrete", I.CHANGE[0][1][ar]).replace("<img ", '<img data-side="drawing" ')}{pic(h, L, "living", I.CHANGE[-1][1][ar]).replace("<img ", '<img data-side="model" ')}
    <input type="range" min="0" max="100" value="50" aria-label="{"موقع خط المقارنة" if ar else "Position of the comparison line"}"><i aria-hidden="true"></i></div></div></section>"""


def villa(h, L):
    t = lambda p: h.t(p, L)   # noqa: E731
    ar = L == "ar"
    return f"""<section class="in-villa" id="villa" data-villa="{P}villa/"><div class="in-villa-box">{pic(h, L, "gallery", "الفيلا من الممر العلوي" if ar else "The villa from the upper gallery")}
  <div class="in-villa-start wrap"><h2 class="title">{t(I.VIEW_H)}</h2><p class="lede">{t(I.VIEW_P)}</p><button type="button" class="btn btn-red" data-enter data-wait="{"جارٍ تجهيز الفيلا" if ar else "Preparing the villa"}" data-fail="{"تعذّر فتح العرض على هذا الجهاز" if ar else "This device could not open the 3D view"}">{"ابدأ التجوّل" if ar else "Start walking"}</button></div></div></section>"""


def furniture(h, L):
    t = lambda p: h.t(p, L)   # noqa: E731
    ar = L == "ar"
    items = "".join(f'<figure data-in>{pic(h, L, k, n[ar], "(max-width:860px) 84vw, 40vw")}<figcaption>{t(n)}</figcaption></figure>' for k, n in I.MAKE)
    care = "".join(f"<li><h3>{t(a)}</h3><p>{t(b)}</p></li>" for a, b in I.CARE)
    return f"""<section class="light in-make" id="furniture"><div class="head wrap"><h2 class="title">{t(I.MAKE_H)}</h2><p class="lede">{t(I.MAKE_P)}</p></div>
  <div class="in-reel" tabindex="0" role="group" aria-label="{"قطع الأثاث" if ar else "Furniture pieces"}">{items}</div>
  <div class="wrap"><ul class="steps four in-care">{care}</ul></div>
  <div class="wrap in-piece" data-piece="{P}villa/"><div class="in-piece-text"><h2 class="title">{t(I.PIECE_H)}</h2><p class="lede">{t(I.PIECE_P)}</p><div class="in-piece-ui"></div></div><div class="in-piece-view">{pic(h, L, "robe", I.MAKE[3][1][ar], "(max-width:860px) 100vw, 60vw")}</div></div></section>"""


def real(h, L):
    t = lambda p: h.t(p, L)   # noqa: E731
    name = lambda k: "stage-" + k if k in ("placed", "top") else k   # noqa: E731
    return f'<section class="in-real" id="process"><div class="head wrap"><h2 class="title">{t(I.REAL_H)}</h2></div><ol class="wrap">' + "".join(
        f'<li data-in>{pic(h, L, name(k), n[L == "ar"], "(max-width:860px) 100vw, 62vw")}<div><h3>{t(n)}</h3><p>{t(p)}</p></div></li>' for k, n, p in I.REAL) + "</ol></section>"


def packs(h, L):
    t = lambda p: h.t(p, L)   # noqa: E731
    boxes = "".join(f'<article><h3>{t(n)}</h3><p>{t(w)}</p><ul>' + "".join(f"<li>{t(i)}</li>" for i in items) + f'</ul><a class="btn btn-{"red" if k == "complete" else "line"}" href="{h.E(h.link(I.FORM + "?package=" + k, L))}" data-track="interior_package_click" data-label="{k}">{t(I.PACK_CTA)}</a></article>' for k, n, w, items in I.PACKAGES)
    return f'<section class="light offer" id="packages"><div class="wrap"><div class="offer-head"><h2 class="title">{t(I.PACK_H)}</h2><p class="lede">{t(I.PACK_P)}</p></div><div class="packages">{boxes}</div></div></section>'


def gallery(h, L, level=2, skip=None):
    out = "".join(f'<a class="in-work" href="{h.link(I.WORKS + c["slug"] + "/", L)}" data-in>{pic(h, L, c["pic"], c["name"][L == "ar"])}<div class="wrap"><h{level + 1}>{h.t(c["name"], L)}</h{level + 1}><p>{h.t(c["kind"], L)} · {h.t(("Concept", "تصوّر تصميمي"), L)}</p></div></a>' for c in I.CONCEPTS if c["slug"] != skip)
    return out


def service_data(h, L, a):
    return [{"@type": "Service", "name": I.NAME[L == "ar"], "serviceType": "Interior design", "description": I.DESC[L == "ar"], "url": a, "areaServed": {"@type": "Country", "name": "Kuwait"},
             "provider": {"@id": h.SITE + "/#organization", "@type": "Organization", "name": "BASE Design", "url": h.SITE + "/"},
             "hasOfferCatalog": {"@type": "OfferCatalog", "name": h_(I.PACK_H, L), "itemListElement": [{"@type": "Offer", "itemOffered": {"@type": "Service", "name": h_(n, L), "description": ("، " if L == "ar" else ", ").join(h_(i, L) for i in items)}} for k, n, w, items in I.PACKAGES]}},
            {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": h_(q, L), "acceptedAnswer": {"@type": "Answer", "text": h_(x, L)}} for q, x in I.FAQ]}]


def h_(pair, L):
    return pair[L == "ar"]


def build(h):
    """h is tools/build_site.py."""
    here = h.trail_of((I.PATH, I.MENU))
    buttons = lambda L, **k: ((I.FORM, I.ASK, "red", 'data-track="interior_quote_click"'), (h.wa(L, I.HELLO), h.UI["wa"], "line"))   # noqa: E731

    def main(L):
        more = f'<section class="in-works"><div class="head wrap"><h2 class="title">{h.t(("Concepts", "تصاميمنا"), L)}</h2></div>{gallery(h, L)}</section>'
        return (hero(h, L) + chain(h, L) + tour(h, L) + rooms(h, L) + styles(h, L) + change(h, L) + villa(h, L) + furniture(h, L) + real(h, L) + packs(h, L) + more
                + h.faq(L, I.FAQ) + h.closing(L, I.END_H, I.END_P, *buttons(L)))
    look = dict(css=["/css/interior.css"], hello=I.HELLO, bar=I.FORM, current=I.PATH)
    for path in (I.PATH,):
        h.page(path, I.TITLE, I.DESC, main, scripts=["/js/pages.js", "/js/film.js", "/js/interior.js"], three=True, trail=here, image="/assets/img/og/interior.jpg", graph=lambda L, a: service_data(h, L, a),
               preload=f'<link rel="preload" as="image" href="{P}living.webp" imagesrcset="{P}living-800.webp 800w, {P}living.webp 1600w" imagesizes="100vw" fetchpriority="high">\n', **look)

    trail = h.trail_of((I.PATH, I.MENU), (I.WORKS, ("Concepts", "التصاميم")))

    def works(L):
        top = f'<section class="in-works"><div class="head wrap in-first">{h.crumbs(L, trail)}<h1 class="title">{h.t(("Interior concepts", "تصاميم داخلية"), L)}</h1><p class="lede">{h.t(("Designed and visualised by BASE. None of them is presented as a completed project.", "من تصميم وتصوير بيس. لا نعرض أياً منها كمشروع منفذ."), L)}</p></div>'
        return top + gallery(h, L, 1) + "</section>" + h.closing(L, I.END_H, I.END_P, *buttons(L))
    h.page(I.WORKS, ("Interior design concepts in Kuwait | BASE Interior", "أفكار تصميم داخلي في الكويت | بيس للتصميم الداخلي"),
           ("Interior concepts by BASE: a villa with diwaniya, a city apartment, a café lounge and one reception room in six styles.", "تصورات تصميم داخلي من بيس: فيلا بديوانية وشقة ومقهى وصالة استقبال بستة أساليب مختلفة."),
           works, scripts=["/js/interior.js"], trail=trail, image="/assets/img/og/interior.jpg", **look)

    for c in I.CONCEPTS:
        path = f"{I.WORKS}{c['slug']}/"
        way = [*trail, (path, c["name"])]
        form = f"{I.FORM}?ref={c['slug']}"

        def body(L, c=c, way=way, form=form):
            dl = "".join(f"<div><dt>{h.t(k, L)}</dt><dd>{h.t(v, L)}</dd></div>" for k, v in c["facts"])
            flow = "".join(f'<figure class="in-{s}" data-in>{pic(h, L, k, n[L == "ar"], "100vw" if s == "full" else "(max-width:860px) 100vw, 60vw")}<figcaption><p>{h.t(n, L)}</p></figcaption></figure>' for k, n, s in c["pics"])
            act = h.cta(L, (form, ("Ask for something similar", "اطلب تصميماً مشابهاً"), "red", 'data-track="interior_quote_click"'), *([(I.PATH + "#villa", ("Walk inside in 3D", "تجوّل داخلها"), "line")] if c.get("walk") else []))
            return (h.lead(L, f"{P}{c['pic']}.webp", c["name"], c["text"], act, alt=c["name"][L == "ar"], trail=way) + f'<div class="light in-facts"><div class="wrap"><dl class="qty">{dl}</dl><p>{h.t(I.CONCEPT, L)}.</p></div></div>'
                    + f'<section class="light in-rooms"><div class="in-flow">{flow}</div></section><section class="in-works">{gallery(h, L, 1, c["slug"])}</section>' + h.closing(L, I.END_H, I.END_P, (form, I.ASK, "red", 'data-track="interior_quote_click"'), (h.wa(L, I.HELLO), h.UI["wa"], "line")))
        h.page(path, (f"{c['name'][0]} | Interior concept | BASE Interior Kuwait", f"{c['name'][1]} | تصوّر داخلي | بيس للتصميم الداخلي"), (f"{c['kind'][0]} concept by BASE Interior in Kuwait. {c['text'][0]}", f"{c['kind'][1]}، تصوّر من بيس للتصميم الداخلي في الكويت. {c['text'][1]}"),
               body, scripts=["/js/interior.js"], trail=way, image="/assets/img/og/interior.jpg", **look)


def home_band(h, L):
    """The homepage keeps BIM first; the division gets one full-width picture after the BIM services."""
    return f"""<section class="in-band" id="interior"><a href="{h.link(I.PATH, L)}">{pic(h, L, "living", "")}</a><div class="wrap"><p class="in-mark">{h.t(I.NAME, L)}</p><h2 class="title">{h.t(I.H1, L)}</h2>
  <div><p class="lede">{h.t(I.LEDE, L)}</p>{h.cta(L, (I.PATH, I.EXPLORE, "red"), (I.FORM, I.ASK, "line", 'data-track="interior_quote_click"'))}</div></div></section>"""


def form_page(h):
    import interior_form
    h.page(I.FORM, ("Interior design quote | BASE Interior Kuwait", "عرض سعر للتصميم الداخلي | بيس للتصميم الداخلي"),
           ("Describe your villa, diwaniya, apartment or commercial space in Kuwait and upload the plans. We reply with an interior design quotation made for it.", "صف الفيلا أو الديوانية أو الشقة أو المساحة التجارية وأرفق المخططات، ونرد عليك بعرض سعر للتصميم الداخلي خاص بها."),
           lambda L: interior_form.render(h, L), current="/contact/", css=["/css/interior.css"], scripts=["/js/upload.js", "/js/quote.js"], bar="", turnstile=True, trail=h.trail_of(("/contact/", h.UI["quote"]), (I.FORM, I.MENU)), image="/assets/img/og/interior.jpg")
