"""The interior design inquiry: the same stepped form as /contact/ (js/quote.js), with its own questions and with uploads (js/upload.js)."""
from html import escape as E
import interior as I
from quote_form import REACH

TYPES = [("", ("Choose", "اختر")), ("villa", ("Villa", "فيلا")), ("apartment", ("Apartment", "شقة")), ("diwaniya", ("Diwaniya", "ديوانية")), ("chalet", ("Chalet", "شاليه")), ("office", ("Office", "مكتب")), ("cafe", ("Café or restaurant", "مقهى أو مطعم")),
         ("retail", ("Shop or showroom", "محل أو معرض")), ("clinic", ("Clinic or salon", "عيادة أو صالون")), ("other", ("Something else", "غير ذلك"))]
ROOMS = [("whole", ("The whole property", "المشروع كاملاً")), ("living", ("Living and reception", "المعيشة والاستقبال")), ("diwaniya", ("Diwaniya", "الديوانية")), ("master", ("Master bedroom", "غرفة النوم الرئيسية")), ("bedrooms", ("Other bedrooms", "غرف نوم أخرى")), ("wardrobe", ("Walk-in wardrobe", "غرفة ملابس")),
         ("kitchen", ("Kitchen", "المطبخ")), ("dining", ("Dining", "غرفة الطعام")), ("bath", ("Bathrooms", "الحمامات")), ("entrance", ("Entrance and stairs", "المدخل والدرج")), ("outdoor", ("Outdoor seating", "جلسة خارجية")), ("commercial", ("Commercial space", "مساحة تجارية"))]
BUDGET = [("", ("Not decided yet", "لم يُحدد بعد")), ("u5", ("Up to 5,000 KWD", "حتى 5,000 د.ك")), ("5-15", ("5,000 to 15,000 KWD", "من 5,000 إلى 15,000 د.ك")), ("15-40", ("15,000 to 40,000 KWD", "من 15,000 إلى 40,000 د.ك")), ("40-100", ("40,000 to 100,000 KWD", "من 40,000 إلى 100,000 د.ك")), ("o100", ("More than 100,000 KWD", "أكثر من 100,000 د.ك"))]
WHEN = [("", ("Not decided yet", "لم يُحدد بعد")), ("now", ("As soon as possible", "في أقرب وقت")), ("3m", ("Within 3 months", "خلال 3 أشهر")), ("6m", ("Within 6 months", "خلال 6 أشهر")), ("12m", ("Within a year", "خلال سنة")), ("later", ("Still planning", "ما زلت أخطط"))]
ACCEPT = ".pdf,.dwg,.jpg,.jpeg,.png,.webp,.heic,application/pdf,image/*"


def render(h, L):
    ar = L == "ar"
    t, link, pic = h.t, h.link, h.picture
    s = lambda en, a: a if ar else en   # noqa: E731

    def field(name, label, kind="text", extra="", hint=""):
        return f'<label><span>{label}</span><input name="{name}" type="{kind}" {extra}>{f"<small>{hint}</small>" if hint else ""}</label>'

    def choose(name, label, options):
        return f'<label><span>{label}</span><select name="{name}">' + "".join(f'<option value="{k}">{t(n, L)}</option>' for k, n in options) + "</select></label>"

    def checks(name, label, options, kind="checkbox", first=False):
        return f'<fieldset class="full picks" data-name="{name}"><legend>{label}</legend>' + "".join(f'<label><input type="{kind}" name="{name}" value="{k}"{" checked" if first and i == 0 else ""}><span>{t(n, L)}</span></label>' for i, (k, n) in enumerate(options)) + "</fieldset>"

    looks = f'<fieldset class="full picks looks" data-name="style"><legend>{s("Which room feels closest to you?", "أي أسلوب أقرب إلى ذوقك؟")}</legend><div class="in-looks">' + "".join(
        f'<label><input type="radio" name="style" value="{k}"><span>{pic(I.PIC + "style-" + k + ".webp", "", sizes="(max-width:620px) 50vw, 20vw")}<b>{t(n, L)}</b></span></label>' for k, n, *_ in I.STYLES) + f'<label><input type="radio" name="style" value="open"><span><b>{s("Not sure yet", "لم أقرر بعد")}</b></span></label></div></fieldset>'
    packages = checks("package", s("Which package do you need?", "أي باقة تحتاج؟"), [*[(k, n) for k, n, *_ in I.PACKAGES], ("advise", ("Advise me", "أحتاج استشارة"))], "radio")

    def drop(kind, label, hint):
        return f'<div class="full in-drop" data-drop="{kind}"><label><span>{label}</span><input type="file" data-files="{kind}" multiple accept="{ACCEPT if kind == "plan" else "image/*,.pdf"}"></label><small>{hint}</small><ul class="in-files" aria-live="polite"></ul></div>'

    n = 'min="0" inputmode="numeric" dir="ltr"'
    steps = [
        (s("Space", "المساحة"), choose("type", s("Property type", "نوع العقار"), TYPES) + field("location", s("Project location", "موقع المشروع"), extra='autocomplete="address-level2" maxlength="120"') + field("area", s("Total interior area, m²", "المساحة الداخلية الإجمالية، م²"), "number", n + ' max="200000"') + field("floors", s("Number of floors", "عدد الأدوار"), "number", n + ' max="60"')
         + checks("rooms", s("Rooms to design", "المساحات المطلوب تصميمها"), ROOMS)),
        (s("Style and scope", "الأسلوب والنطاق"), looks + packages + choose("budget", s("Budget range", "الميزانية التقريبية"), BUDGET) + choose("timeline", s("Expected timeline", "الوقت المتوقع"), WHEN)),
        (s("Plans and pictures", "المخططات والصور"), drop("plan", s("Architectural plans", "المخططات المعمارية"), s("PDF, DWG or photos. Up to 12 MB each.", "PDF أو DWG أو صور. حتى 12 ميغابايت للملف.")) + drop("reference", s("Pictures you like", "صور تعجبك"), s("Rooms, furniture, materials. Up to 10 files in total.", "غرف أو أثاث أو مواد. حتى 10 ملفات إجمالاً."))
         + f'<label class="full"><span>{s("Anything else we should know", "متطلبات إضافية")}</span><textarea name="details" rows="4" maxlength="2000"></textarea></label><p class="full aside">{s("Files are encrypted when they arrive and only our office can open them. They are deleted from the website server after 90 days.", "تُشفّر الملفات عند وصولها ولا يفتحها إلا مكتبنا، وتُحذف من خادم الموقع بعد 90 يوماً.")}</p>'),
        (s("Contact", "التواصل"), field("name", s("Your name", "الاسم"), extra='required autocomplete="name" maxlength="120"') + field("phone", s("Phone and WhatsApp number", "رقم الهاتف والواتساب"), "tel", 'required autocomplete="tel" inputmode="tel" dir="ltr" maxlength="24"', s("With country code if outside Kuwait", "مع رمز الدولة إذا كنت خارج الكويت"))
         + field("email", s("Email (optional)", "البريد الإلكتروني (اختياري)"), "email", 'autocomplete="email" dir="ltr" maxlength="160"') + checks("reach", s("How should we reply?", "كيف نرد عليك؟"), REACH, "radio", True)),
    ]
    body = "".join(f'<section class="step" data-step="{i + 1}" aria-labelledby="q{i + 1}"><h2 id="q{i + 1}" tabindex="-1">{a}</h2><div class="form">{f}</div></section>' for i, (a, f) in enumerate(steps))
    bar = "".join(f'<li data-to="{i + 1}"><button type="button">{a}</button></li>' for i, (a, _) in enumerate([*steps, (s("Brief", "الملخص"), "")]))
    return f"""<section class="contact in-form">
  <div class="contact-side">
    {pic(I.PIC + "chair.webp", eager=True, sizes="(max-width:1000px) 100vw, 40vw")}
    <p class="in-mark">{t(I.NAME, L)}</p>
    <h1 class="title">{s("Interior design quote", "عرض سعر للتصميم الداخلي")}</h1>
    <p class="lede">{s("Five short steps. We read your brief, ask what is missing, then send a quotation made for your rooms.", "خمس خطوات قصيرة. نقرأ طلبك ونسأل عما ينقص، ثم نرسل عرض سعر خاصاً بمساحتك.")}</p>
    <dl>
      <div><dt>{s("WhatsApp", "واتساب")}</dt><dd><a class="text-link" href="{E(h.wa(L, I.HELLO))}" target="_blank" rel="noopener">{s("Send a message", "أرسل رسالة")}</a></dd></div>
      <div><dt>{s("Phone", "الهاتف")}</dt><dd><a href="tel:+{h.WHATSAPP}" class="num">{h.PHONE}</a></dd></div>
      <div><dt>{s("BIM or quantities", "BIM أو كميات")}</dt><dd><a class="text-link" href="{link("/contact/", L)}">{s("Use the BIM form", "نموذج خدمات BIM")}</a></dd></div>
    </dl>
  </div>
  <form class="quote" id="quoteForm" data-kind="interior" method="POST" action="{h.FORM}" accept-charset="utf-8">
    <ol class="stepper" hidden>{bar}</ol>
    {body}
    <section class="step" data-step="5" aria-labelledby="q5"><h2 id="q5" tabindex="-1">{s("Your project brief", "ملخص مشروعك")}</h2>
      <dl class="qty" id="summary"></dl>
      <div class="trap" aria-hidden="true"><label>Leave this empty <input name="_gotcha" type="text" tabindex="-1" autocomplete="off"></label></div>
      <input type="hidden" name="language" value="{L}">
      <p class="aside">{s("No price is calculated here. We use these details only to answer this request.", "لا يُحسب أي سعر هنا. نستخدم هذه البيانات للرد على هذا الطلب فقط.")} <a class="text-link" href="{link("/privacy/", L)}">{s("Privacy", "الخصوصية")}</a></p>
      <div class="cta"><button class="btn btn-red" type="submit">{s("Send request", "إرسال الطلب")}</button><button class="btn btn-line" type="button" id="byWhatsapp" hidden>{s("Send on WhatsApp", "أرسل على واتساب")}</button></div>
    </section>
    <p class="form-note" id="formNote" role="status" aria-live="polite"></p>
    <div class="step-nav" hidden><button class="btn btn-line" type="button" id="back">{s("Back", "السابق")}</button><button class="btn btn-red" type="button" id="next">{s("Next", "التالي")}</button></div>
  </form>
</section>"""
