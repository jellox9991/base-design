"""The quote page. Works without JavaScript as one long form; js/quote.js turns it into steps."""
from html import escape as E

SERVICES = [("architectural", ("Architectural BIM", "نمذجة معمارية")), ("structural", ("Structural BIM", "نمذجة إنشائية")), ("mep", ("MEP BIM", "نمذجة كهروميكانيكية")), ("rebar", ("Reinforcement", "حديد التسليح")),
            ("coordination", ("Coordination and clash detection", "التنسيق وكشف التعارضات")), ("boq", ("Quantity takeoff", "حصر الكميات")), ("shop", ("Shop drawings", "مخططات الورشة")), ("cad", ("CAD or PDF conversion", "تحويل كاد أو PDF")),
            ("monthly", ("Monthly outsourcing", "دعم شهري")), ("other", ("Other", "غير ذلك"))]
COUNTRIES = [("kw", ("Kuwait", "الكويت")), ("sa", ("Saudi Arabia", "السعودية")), ("qa", ("Qatar", "قطر")), ("ae", ("United Arab Emirates", "الإمارات")), ("bh", ("Bahrain", "البحرين")), ("om", ("Oman", "عمان")), ("other", ("Another country", "دولة أخرى"))]
TYPES = [("", ("Choose", "اختر")), ("villa", ("Villa", "فيلا")), ("building", ("Residential building", "عمارة سكنية")), ("tower", ("Tower", "برج")), ("chalet", ("Chalet", "شاليه")), ("commercial", ("Commercial", "تجاري")), ("plots", ("Several plots", "عدة قسائم")), ("office", ("Several projects, ongoing", "عدة مشاريع مستمرة")), ("other", ("Something else", "غير ذلك"))]
STAGES = [("", ("Choose", "اختر")), ("concept", ("Concept design", "تصميم أولي")), ("permit", ("Permit drawings", "مخططات الترخيص")), ("tender", ("Tender", "مناقصة")), ("construction", ("Under construction", "تحت التنفيذ")), ("asbuilt", ("As built", "مبنى قائم"))]
FILES = [("PDF", ("PDF", "PDF")), ("DWG", ("DWG", "DWG")), ("RVT", ("RVT", "RVT")), ("IFC", ("IFC", "IFC")), ("scan", ("Scanned drawings", "مخططات ممسوحة"))]
REVIT = [("", ("Not decided", "لم يُحدد")), *[(str(y), (str(y), str(y))) for y in range(2022, 2027)], ("none", ("Not needed", "غير مطلوب"))]
LODS = [("", ("Not sure", "غير متأكد")), *[(x, (f"LOD {x}", f"LOD {x}")) for x in ("200", "300", "350", "400")]]
WANT = [("RVT", ("Revit model", "نموذج ريفيت")), ("IFC", ("IFC", "IFC")), ("DWG", ("DWG drawings", "مخططات DWG")), ("XLSX", ("BOQ in Excel", "جدول كميات Excel")), ("BBS", ("Bar bending schedules", "جداول تفريد")), ("clash", ("Clash report", "تقرير تعارضات")), ("PDF", ("PDF sheets", "لوحات PDF"))]
REACH = [("whatsapp", ("WhatsApp", "واتساب")), ("phone", ("Phone call", "مكالمة")), ("email", ("Email", "البريد"))]


def render(L, t, link, wa, endpoint, phone, email, whatsapp, picture):
    ar = L == "ar"
    s = lambda en, a: a if ar else en   # noqa: E731

    def field(name, label, kind="text", extra="", full=False, hint=""):
        return f'<label{" class=full" if full else ""}><span>{label}</span><input name="{name}" type="{kind}" {extra}>{f"<small>{hint}</small>" if hint else ""}</label>'

    def choose(name, label, options):
        return f'<label><span>{label}</span><select name="{name}">' + "".join(f'<option value="{k}">{t(n, L)}</option>' for k, n in options) + "</select></label>"

    def checks(name, label, options, kind="checkbox", first=False):
        return f'<fieldset class="full picks" data-name="{name}"><legend>{label}</legend>' + "".join(
            f'<label><input type="{kind}" name="{name}" value="{k}"{" checked" if first and i == 0 else ""}><span>{t(n, L)}</span></label>' for i, (k, n) in enumerate(options)) + "</fieldset>"

    count = 'min="0" max="200" inputmode="numeric" dir="ltr"'
    steps = [
        (s("Services", "الخدمات"), checks("services", s("What do you need? Choose one or more.", "ماذا تحتاج؟ اختر خدمة أو أكثر."), SERVICES) + f'<p class="full in-switch"><span>{s("Interior design or custom furniture?", "تصميم داخلي أو أثاث تفصيل؟")}</span><a class="btn btn-line" href="{link("/contact/interior/", L)}">{s("Open the interior form", "افتح نموذج التصميم الداخلي")}</a></p>'),
        (s("Project", "المشروع"), choose("country", s("Country", "الدولة"), COUNTRIES) + field("location", s("Area or city", "المنطقة أو المدينة"), extra='autocomplete="address-level2" maxlength="120"') + choose("type", s("Building type", "نوع المبنى"), TYPES) + choose("stage", s("Project stage", "مرحلة المشروع"), STAGES)
         + field("basements", s("Basements", "عدد السراديب"), "number", count) + field("floors", s("Floors above ground", "الأدوار فوق الأرض"), "number", count) + field("typical", s("Repeated typical floors", "الأدوار المتكررة"), "number", count) + field("area", s("Built-up area, m²", "مسطح البناء، م²"), "number", 'min="0" max="2000000" inputmode="numeric" dir="ltr"')
         + field("deadline", s("Needed by", "مطلوب قبل"), "date")),
        (s("Files", "الملفات"), checks("have", s("Drawings you have", "المخططات المتوفرة"), FILES) + checks("deliverables", s("Files you want back", "الملفات المطلوبة"), WANT) + choose("revit", s("Revit version", "إصدار ريفيت"), REVIT) + choose("lod", s("Level of development", "مستوى التطوير"), LODS)
         + f'<label class="full"><span>{s("Anything else we should know", "أي تفاصيل أخرى")}</span><textarea name="details" rows="4" maxlength="2000"></textarea></label>'
         + f'<p class="full aside">{s("This form does not take file uploads, because we do not store client drawings on the website. After you send it, attach the drawings on WhatsApp or by email, or paste a private link above.", "لا يستقبل النموذج ملفات، لأننا لا نخزن مخططات العملاء في الموقع. بعد الإرسال أرفق المخططات على واتساب أو بالبريد، أو ضع رابطاً خاصاً في الخانة أعلاه.")}</p>'),
        (s("Contact", "التواصل"), field("name", s("Your name", "الاسم"), extra='required autocomplete="name" maxlength="120"') + field("company", s("Company (optional)", "الشركة (اختياري)"), extra='autocomplete="organization" maxlength="160"') + field("phone", s("WhatsApp number", "رقم واتساب"), "tel", 'required autocomplete="tel" inputmode="tel" dir="ltr" maxlength="24"', hint=s("With country code if outside Kuwait", "مع رمز الدولة إذا كنت خارج الكويت"))
         + field("email", s("Email (optional)", "البريد (اختياري)"), "email", 'autocomplete="email" dir="ltr" maxlength="160"') + checks("reach", s("How should we reply?", "كيف نرد عليك؟"), REACH, "radio", True)),
    ]
    body = "".join(f'<section class="step" data-step="{i + 1}" aria-labelledby="q{i + 1}"><h2 id="q{i + 1}" tabindex="-1">{h}</h2><div class="form">{f}</div></section>' for i, (h, f) in enumerate(steps))
    bar = "".join(f'<li data-to="{i + 1}"><button type="button">{h}</button></li>' for i, (h, _) in enumerate([*steps, (s("Review", "المراجعة"), "")]))
    return f"""<section class="contact">
  <div class="contact-side">
    {picture("/assets/img/villa/hero-phone.webp?v=4", eager=True)}
    <h1 class="title">{s("Request a quote", "اطلب عرض سعر")}</h1>
    <p class="lede">{s("Describe the building and the files you have. We review the scope and reply with a price, usually within one working day.", "صف المبنى والملفات المتوفرة. نراجع النطاق ونرد عليك بالسعر، وغالباً خلال يوم عمل.")}</p>
    <dl>
      <div><dt>{s("WhatsApp", "واتساب")}</dt><dd><a class="text-link" href="{E(wa)}" target="_blank" rel="noopener">{s("Send a message", "أرسل رسالة")}</a></dd></div>
      <div><dt>{s("Phone", "الهاتف")}</dt><dd><a href="tel:+{whatsapp}" class="num">{phone}</a></dd></div>
      <div><dt>{s("Email", "البريد")}</dt><dd><a href="mailto:{email}">{email}</a></dd></div>
      <div><dt>{s("Example", "مثال")}</dt><dd><a class="text-link" href="{link("/rebar-viewer/", L)}">{s("Reinforcement model in 3D", "نموذج حديد تسليح ثلاثي الأبعاد")}</a></dd></div>
      <div><dt>{s("Single villa", "فيلا واحدة")}</dt><dd><a class="text-link" href="/quote.html">{s("Quick quote (Arabic)", "عرض سعر سريع")}</a></dd></div>
    </dl>
  </div>
  <form class="quote" id="quoteForm" method="POST" action="{endpoint}" accept-charset="utf-8">
    <ol class="stepper" hidden>{bar}</ol>
    {body}
    <section class="step" data-step="5" aria-labelledby="q5"><h2 id="q5" tabindex="-1">{s("Review and send", "راجع وأرسل")}</h2>
      <dl class="qty" id="summary"></dl>
      <div class="trap" aria-hidden="true"><label>Leave this empty <input name="_gotcha" type="text" tabindex="-1" autocomplete="off"></label></div>
      <input type="hidden" name="language" value="{L}">
      <p class="aside">{s("We use these details only to answer this request.", "نستخدم هذه البيانات للرد على هذا الطلب فقط.")} <a class="text-link" href="{link("/privacy/", L)}">{s("Privacy", "الخصوصية")}</a></p>
      <div class="cta"><button class="btn btn-red" type="submit">{s("Send request", "إرسال الطلب")}</button><button class="btn btn-line" type="button" id="byWhatsapp" hidden>{s("Send on WhatsApp", "أرسل على واتساب")}</button></div>
    </section>
    <p class="form-note" id="formNote" role="status" aria-live="polite"></p>
    <div class="step-nav" hidden><button class="btn btn-line" type="button" id="back">{s("Back", "السابق")}</button><button class="btn btn-red" type="button" id="next">{s("Next", "التالي")}</button></div>
  </form>
</section>"""
