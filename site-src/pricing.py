"""The calculator page: /pricing/ and /ar/pricing/. Words and fields only. Prices come from assets/data/pricing-rules.json, never from here."""
import html

import lod_art
import shared as S

E = html.escape
TYPES = [("villa", "Private villa", "فيلا خاصة"), ("villas", "Several villas", "عدة فلل"), ("building", "Residential building", "عمارة سكنية"), ("tower", "Residential tower", "برج سكني"), ("chalet", "Chalet", "شاليه"),
         ("commercial", "Commercial building", "مبنى تجاري"), ("office", "Office building", "مبنى مكاتب"), ("warehouse", "Warehouse", "مستودع"), ("industrial", "Industrial", "مبنى صناعي"), ("hotel", "Hotel", "فندق"),
         ("hospital", "Hospital or clinic", "مستشفى أو عيادة"), ("school", "School", "مدرسة"), ("interior", "Interior fit-out", "تشطيب داخلي"), ("existing", "Existing building", "مبنى قائم"), ("other", "Something else", "غير ذلك")]
COUNTRIES = [("kw", "Kuwait", "الكويت"), ("sa", "Saudi Arabia", "السعودية"), ("ae", "United Arab Emirates", "الإمارات"), ("qa", "Qatar", "قطر"), ("bh", "Bahrain", "البحرين"), ("om", "Oman", "عُمان"), ("other", "Another country", "دولة أخرى")]
GROUPS = [
    ("boq", ("Quantities and BOQ", "حصر الكميات"), True, [
        ("boq_structural", ("Structural BOQ", "حصر كميات الهيكل"), ("Excavation, concrete, reinforcement and blockwork, floor by floor. Excel and PDF.", "الحفر والخرسانة والحديد والطابوق لكل دور. ملف Excel وPDF.")),
        ("boq_finishing", ("Finishing BOQ", "حصر كميات التشطيب"), ("Plaster, tiles, paint, waterproofing, doors and windows.", "اللياسة والبلاط والصبغ والعوازل والأبواب والشبابيك.")),
        ("boq_complete", ("Complete BOQ", "حصر كميات كامل"), ("Structure and finishing together. Excel and PDF.", "الهيكل والتشطيب معاً. ملف Excel وPDF.")),
        ("qty_concrete", ("Concrete only", "الخرسانة فقط"), ("Volume by element and floor.", "الحجم لكل عنصر ودور.")),
        ("qty_rebar", ("Reinforcement only", "الحديد فقط"), ("Weight by diameter, element and floor.", "الوزن لكل قطر وعنصر ودور.")),
        ("qty_block", ("Blockwork only", "الطابوق فقط"), ("Internal and external blocks, openings deducted.", "الطابوق الداخلي والخارجي بعد خصم الفتحات.")),
        ("bbs", ("Bar bending schedule", "جدول تفريد الحديد"), ("Shape, length and number of every bar.", "شكل وطول وعدد كل سيخ.")),
        ("cutting", ("12 m cutting plan", "خطة قص أسياخ 12 م"), ("How to cut stock bars with the least waste.", "طريقة قص الأسياخ بأقل هدر."))]),
    ("bim", ("BIM models in Revit", "نماذج BIM على ريفيت"), True, [
        ("arch", ("Architectural model", "النموذج المعماري"), ("Walls, floors, openings, stairs and rooms.", "الجدران والأرضيات والفتحات والأدراج والغرف.")),
        ("struct", ("Structural model", "النموذج الإنشائي"), ("Foundations, columns, beams, slabs and walls.", "الأساسات والأعمدة والجسور والبلاطات والجدران.")),
        ("rebar", ("Reinforcement model", "نموذج حديد التسليح"), ("Bars, laps and ties inside the structural model.", "الأسياخ والوصلات والكانات داخل النموذج الإنشائي.")),
        ("mep", ("Complete MEP model", "نموذج MEP كامل"), ("Air conditioning, plumbing, electrical and firefighting together.", "التكييف والصحي والكهرباء ومكافحة الحريق معاً.")),
        ("mech", ("Mechanical model", "النموذج الميكانيكي"), ("Air conditioning and firefighting.", "التكييف ومكافحة الحريق.")),
        ("hvac", ("Air conditioning", "التكييف"), ("Ducts, units and grilles.", "الدكت والوحدات والفتحات.")),
        ("plumbing", ("Plumbing and drainage", "الصحي والصرف"), ("Water supply, drainage and manholes.", "التغذية والصرف والمناهيل.")),
        ("elec", ("Electrical", "الكهرباء"), ("Cable routes, panels, lighting and power.", "مسارات الكيابل واللوحات والإنارة والقوى.")),
        ("fire", ("Firefighting", "مكافحة الحريق"), ("Sprinklers, hose reels and pipes.", "الرشاشات وخراطيم الحريق والمواسير.")),
        ("multi", ("All disciplines together", "كل التخصصات معاً"), ("Architecture, structure, MEP and coordination.", "المعماري والإنشائي وMEP والتنسيق."))]),
    ("coord", ("Coordination", "التنسيق"), False, [
        ("clash", ("Clash detection", "كشف التعارضات"), ("Where pipes, ducts and structure meet.", "أماكن تقاطع المواسير والدكت مع الإنشائي.")),
        ("coord", ("Trade coordination", "تنسيق التخصصات"), ("Clashes followed until they are solved.", "متابعة التعارضات حتى حلها.")),
        ("federated", ("Combined model", "نموذج مجمّع"), ("All disciplines in one file.", "كل التخصصات في ملف واحد.")),
        ("reports", ("Clash reports", "تقارير التعارضات"), ("A numbered list with pictures.", "قائمة مرقمة بالصور.")),
        ("openings", ("Openings and sleeves", "الفتحات والسليفات"), ("Builder's work openings in walls and slabs.", "فتحات الخدمات في الجدران والبلاطات."))]),
    ("docs", ("Drawings and conversion", "المخططات والتحويل"), False, [
        ("cad2revit", ("CAD to Revit", "تحويل كاد إلى ريفيت"), ("DWG plans become a Revit model.", "تحويل مخططات DWG إلى نموذج ريفيت.")),
        ("pdf2revit", ("PDF to Revit", "تحويل PDF إلى ريفيت"), ("PDF plans become a Revit model.", "تحويل مخططات PDF إلى نموذج ريفيت.")),
        ("shop", ("Shop drawings", "مخططات الورشة"), ("Drawings for the site, from the model.", "مخططات للتنفيذ من النموذج.")),
        ("asbuilt", ("As-built model", "نموذج كما نُفذ"), ("The model corrected to what was built.", "تعديل النموذج حسب ما نُفذ.")),
        ("docs", ("Construction drawings", "مخططات تنفيذية"), ("Plans, sections and details on sheets.", "مساقط وقطاعات وتفاصيل على لوحات.")),
        ("schedules", ("Revit schedules", "جداول ريفيت"), ("Doors, windows, rooms and materials.", "الأبواب والشبابيك والغرف والمواد.")),
        ("ifc", ("IFC export", "تصدير IFC"), ("An open file for other programs.", "ملف مفتوح للبرامج الأخرى.")),
        ("quality", ("Model check", "فحص النموذج"), ("We review a model you already have.", "نراجع نموذجاً موجوداً لديك."))]),
    ("team", ("Ongoing work for offices", "عمل مستمر للمكاتب"), False, [
        ("monthly", ("Monthly BIM support", "دعم BIM شهري"), ("A set number of hours each month.", "عدد ساعات محدد كل شهر.")),
        ("dedicated", ("Dedicated modeller", "مُنمذج مخصص لك"), ("One person working only on your projects.", "شخص يعمل على مشاريعك فقط.")),
        ("multiproject", ("Several projects", "عدة مشاريع"), ("One agreement for more than one project.", "اتفاق واحد لأكثر من مشروع.")),
        ("partner", ("Partnership", "شراكة"), ("We work under your office's name.", "نعمل باسم مكتبك."))]),
]
FILES = [("dwg", "CAD files (DWG)", "ملفات كاد DWG"), ("pdf", "Clear PDF from CAD", "PDF واضح من الكاد"), ("scan", "Scanned or photographed", "مسح ضوئي أو صور"), ("rvt", "A Revit model", "نموذج ريفيت"), ("sketch", "Sketches", "رسومات يدوية"),
         ("cloud", "Point cloud", "مسح ليزري"), ("incomplete", "Some drawings are missing", "بعض المخططات ناقصة")]
COMPLEXITY = [("simple", ("Simple", "بسيط"), ("Straight walls and repeated rooms.", "جدران مستقيمة وغرف متكررة.")), ("standard", ("Usual", "عادي"), ("A normal villa or building.", "فيلا أو مبنى عادي.")),
              ("complex", ("Complex", "معقد"), ("Curves, sloped roofs or double heights.", "منحنيات أو أسقف مائلة أو ارتفاع دورين.")), ("high", ("Very complex", "معقد جداً"), ("Unusual structure or special systems.", "إنشاء غير تقليدي أو أنظمة خاصة."))]
DELIVERY = [("flexible", ("Flexible", "مرن"), ("No fixed date.", "بدون موعد محدد.")), ("standard", ("Standard", "عادي"), ("Our usual schedule.", "جدولنا المعتاد.")), ("priority", ("Priority", "أولوية"), ("Before other work, if we have room.", "قبل الأعمال الأخرى إذا سمح الجدول.")),
            ("urgent", ("Urgent", "مستعجل"), ("As early as we can agree.", "بأقرب موعد نتفق عليه."))]
DISCLAIMER = ("This is a preliminary, non-binding estimate based on the information provided. The quoted price is open for discussion and may be adjusted following a detailed review of the drawings, project complexity, required deliverables and delivery schedule. A final quotation will be issued upon confirmation of the complete scope.",
              "هذا السعر تقديري مبدئي وقابل للنقاش والتفاوض، وتم احتسابه بناءً على البيانات المدخلة. قد يتم تعديل السعر بعد مراجعة المخططات ودراسة تفاصيل المشروع ودرجة تعقيده ونطاق الأعمال المطلوبة ومدة التسليم. يتم إصدار عرض السعر النهائي بعد الاتفاق على كامل نطاق العمل.")
FOR = {"bim-modelling": "arch,struct", "structural-bim": "struct", "architectural-bim": "arch", "mep-bim": "mep", "bim-coordination": "arch,struct,coord", "clash-detection": "arch,struct,clash", "reinforcement-modelling": "struct,rebar",
       "quantity-takeoff": "boq_structural", "cad-to-revit": "arch,cad2revit", "shop-drawings": "shop", "monthly-bim-support": "monthly", "bim-outsourcing": "monthly", "kuwait-boq": "boq_structural"}


def render(L, t, link, wa):
    ar = L == "ar"
    s = lambda en, a: E(a if ar else en, quote=False)      # noqa: E731
    p = lambda pair: s(*pair)                              # noqa: E731
    opts = lambda rows, first: "".join(f'<option value="{k}"{" selected" if k == first else ""}>{s(e, a)}</option>' for k, e, a in rows)      # noqa: E731

    def cards(name, rows, first, kind="radio"):
        return "".join(f'<label class="card"><input type="{kind}" name="{name}" value="{k}"{" checked" if k == first else ""}><span><b>{p(n)}</b><small>{p(d)}</small></span></label>' for k, n, d in rows)

    def number(name, en, a, hint="", extra=""):
        return f'<label class="fld"><span>{s(en, a)}</span><input type="text" name="{name}" inputmode="decimal" dir="ltr" autocomplete="off" maxlength="12" {extra}>{f"<small>{hint}</small>" if hint else ""}</label>'
    services = "".join(f'<details class="svc"{" open" if is_open else ""} data-group="{g}"><summary>{p(name)}<i data-picked></i></summary><div class="cards">{cards("services", rows, None, "checkbox")}</div></details>' for g, name, is_open, rows in GROUPS)
    lods = "".join(f'<label class="card lodcard"><input type="radio" name="lod" value="{k}"{" checked" if k == "300" else ""}><span><i class="lod-art" aria-hidden="true">{lod_art.column(k, ar).replace(" role=", " data-role=", 1)}</i><b>LOD {k}</b><small>{p(n)}. {p(d)}</small></span></label>' for k, n, d, _ in S.LOD)
    return f"""<div class="price-page" id="pricePage">
<div class="price-form">
  <h1 class="title">{s("Calculate your price", "احسب تكلفة الخدمة")}</h1>
  <p class="lede">{s("Describe the building and choose the services. Where we have a set price you see it at once, and we price the rest after seeing the drawings. No account and no personal details.", "أدخل بيانات المبنى واختر الخدمات. يظهر السعر فوراً للخدمات المسعّرة، والباقي نسعّره بعد الاطلاع على المخططات. بدون حساب وبدون بيانات شخصية.")}</p>
  <noscript><p class="note"><span>{s("The calculator needs JavaScript.", "الحاسبة تحتاج JavaScript.")} <a class="text-link" href="{E(wa)}">{s("Ask for a price on WhatsApp", "اطلب السعر على واتساب")}</a></span></p></noscript>
  <form id="priceForm" novalidate>
  <section aria-labelledby="ph1"><h2 id="ph1">{s("The project", "المشروع")}</h2><div class="flds">
    <label class="fld"><span>{s("Project type", "نوع المشروع")}</span><select name="type">{opts(TYPES, "villa")}</select></label>
    <label class="fld"><span>{s("Location", "الموقع")}</span><select name="country">{opts(COUNTRIES, "kw")}</select></label></div></section>

  <section aria-labelledby="ph2"><h2 id="ph2">{s("The building", "المبنى")}</h2>
    <div class="switcher" role="radiogroup" aria-label="{s("How to enter the area", "طريقة إدخال المساحة")}"><label><input type="radio" name="mode" value="quick" checked><span>{s("Total area", "المساحة الإجمالية")}</span></label><label><input type="radio" name="mode" value="detailed"><span>{s("Floor by floor", "كل دور على حدة")}</span></label></div>
    <div id="quick" class="flds">
      {number("area", "Total built-up area, m²", "إجمالي مساحة البناء، م²", s("All floors added together, basement and roof rooms too. Not the plot area.", "مجموع مساحات كل الأدوار مع السرداب وغرف السطح، وليست مساحة الأرض."))}
      {number("floors", "Floors above ground", "عدد الأدوار فوق الأرض", s("Count the ground floor. Do not count the roof.", "احسب الدور الأرضي، ولا تحسب السطح."))}
      {number("basements", "Basements", "عدد السراديب", "", 'value="0"')}
      <div id="sameBox" hidden>{number("same_floors", "Floors with the same plan", "عدد الأدوار المتطابقة", s("Repeated floors cost less in BIM. Leave empty if none.", "الأدوار المكررة أقل تكلفة في BIM. اتركه فارغاً إذا لا يوجد."))}</div></div>
    <div id="detailed" hidden><div class="rows" id="rows"></div>
      <div class="adders">{"".join(f'<button type="button" class="mini" data-add="{k}">+ {s(e, a)}</button>' for k, e, a in (("upper", "Floor", "دور"), ("basement", "Basement", "سرداب"), ("roof", "Roof rooms", "غرف السطح")))}</div>
      <p class="sum">{s("Total built-up area", "إجمالي مساحة البناء")} <b class="num" id="rowSum">0</b> {s("m²", "م²")}</p></div>
    <div id="insideBox" hidden><fieldset class="picks"><legend>{s("Are the structure and services also the same on the repeated floors?", "هل الإنشائي والخدمات متطابقة أيضاً في الأدوار المكررة؟")}</legend>{"".join(f'<label><input type="radio" name="same_inside" value="{k}"{" checked" if k == "unsure" else ""}><span>{s(e, a)}</span></label>' for k, e, a in (("yes", "Yes", "نعم"), ("unsure", "Not sure", "غير متأكد"), ("no", "No", "لا")))}</fieldset></div>
    <details class="more"><summary>{s("Plot area, or more than one building", "مساحة الأرض أو أكثر من مبنى")}</summary><div class="flds">
      {number("plot", "Plot area, m² (optional)", "مساحة الأرض، م² (اختياري)", s("Kept separate. It does not change the price.", "تُسجل منفصلة ولا تغير السعر."))}
      {number("buildings", "Buildings with different designs", "مبانٍ بتصاميم مختلفة", "", 'value="1"')}
      {number("copies", "Extra buildings with the same design", "مبانٍ إضافية بنفس التصميم", s("For three identical villas, type 2.", "لثلاث فلل متطابقة اكتب 2."), 'value="0"')}</div></details></section>

  <section aria-labelledby="ph3"><h2 id="ph3">{s("The services", "الخدمات")}</h2><p class="hint">{s("Choose one or more. A service that is already inside another is not charged twice.", "اختر خدمة أو أكثر. الخدمة الموجودة ضمن أخرى لا تُحسب مرتين.")}</p>{services}</section>

  <section aria-labelledby="ph4" id="lodBox" hidden><h2 id="ph4">{s("Level of detail", "مستوى التفاصيل")}</h2><p class="hint">{s("The same column at each level. LOD is agreed for each element and discipline, and the list of files you receive is agreed separately.", "نفس العمود في كل مستوى. يُتفق على LOD لكل عنصر وتخصص، أما قائمة الملفات المستلمة فيُتفق عليها بشكل منفصل.")} <a class="text-link" href="{link("/deliverables/", L)}#lod" target="_blank" rel="noopener">{s("Read more", "اقرأ المزيد")}</a></p>
    <div class="cards lods">{lods}</div><label class="card wide"><input type="radio" name="lod" value="unsure"><span><b>{s("Not sure", "غير متأكد")}</b><small>{s("We calculate with LOD 300 and confirm it with you.", "نحسب على LOD 300 ونؤكده معك.")}</small></span></label></section>

  <section aria-labelledby="ph5"><h2 id="ph5">{s("Drawings and delivery", "المخططات والتسليم")}</h2>
    <fieldset class="picks"><legend>{s("What do you have now?", "ماذا يتوفر لديك الآن؟")}</legend>{"".join(f'<label><input type="checkbox" name="files" value="{k}"{" checked" if k == "dwg" else ""}><span>{s(e, a)}</span></label>' for k, e, a in FILES)}</fieldset>
    <fieldset class="plain"><legend>{s("When do you need it?", "متى تحتاجه؟")}</legend><div class="cards four">{cards("delivery", DELIVERY, "standard")}</div></fieldset>
    <details class="more" id="complexBox"><summary>{s("The design is not a usual one", "التصميم غير تقليدي")}</summary><fieldset class="plain"><legend>{s("Which describes it best?", "ما الوصف الأقرب؟")}</legend><div class="cards four">{cards("complexity", COMPLEXITY, "standard")}</div></fieldset></details></section>
  </form>
  <p><button type="button" class="text-btn" id="reset">{s("Clear everything and start again", "امسح الكل وابدأ من جديد")}</button></p>
</div>

<aside class="sheet" id="sheet" aria-label="{s("Your quotation", "عرض السعر")}">
  <div class="sheet-in">
    <div class="sheet-top"><h2>{s("Preliminary estimate", "عرض سعر تقديري")}</h2><label id="curBox" hidden><span class="trap">{s("Currency", "العملة")}</span><select id="currency"></select></label></div>
    <p class="sheet-what" id="what"></p>
    <dl class="sheet-lines" id="lines"></dl>
    <div class="sheet-total" id="totalBox"><span id="totalName">{s("Estimated total", "السعر التقديري")}</span><strong><bdi class="num" id="total">0.000</bdi> <small id="unit">{s("KWD", "د.ك")}</small></strong><em id="other" hidden></em></div>
    <p class="trap" role="status" aria-live="polite" id="say"></p>
    <ul class="sheet-notes" id="notes"></ul>
    <div class="sheet-acts" id="acts"><button type="button" class="btn btn-red" id="official">{s("Request Official Quotation", "اطلب عرض سعر رسمي")}</button><button type="button" class="btn btn-line" id="chat">{s("Discuss Price on WhatsApp", "ناقش السعر على واتساب")}</button><button type="button" class="text-btn" id="pdf">{s("Download Estimate PDF", "تحميل العرض التقديري PDF")}</button></div>
    <p class="form-note" id="actNote" role="status"></p>
    <p class="fine" id="legal">{p(DISCLAIMER)}</p>
  </div>
</aside>
</div>
<div class="pbar" id="pbar"><button type="button" id="barOpen" aria-expanded="false" aria-controls="sheet"><span><small id="barName">{s("Estimated total", "السعر التقديري")}</small><b id="barTotal"></b></span><i>{s("Details", "التفاصيل")}</i></button></div>
<dialog class="ask" id="ask" aria-labelledby="askH"><form id="askForm" class="form" method="dialog" novalidate>
  <h2 id="askH" class="full">{s("Request an official quotation", "اطلب عرض سعر رسمي")}</h2>
  <p class="full aside">{s("We review the drawings and reply with a final price. This is not an order and nothing is payable.", "نراجع المخططات ونرد عليك بالسعر النهائي. هذا ليس طلب شراء ولا يترتب عليه أي مبلغ.")}</p>
  <label><span>{s("Your name", "الاسم")}</span><input name="name" required autocomplete="name" maxlength="120"></label>
  <label><span>{s("WhatsApp number", "رقم واتساب")}</span><input name="phone" required type="tel" autocomplete="tel" dir="ltr" maxlength="24"></label>
  <label><span>{s("Company (optional)", "الشركة (اختياري)")}</span><input name="company" autocomplete="organization" maxlength="160"></label>
  <label><span>{s("Email (optional)", "البريد (اختياري)")}</span><input name="email" type="email" autocomplete="email" dir="ltr" maxlength="160"></label>
  <label class="full"><span>{s("Anything we should know (optional)", "أي ملاحظات (اختياري)")}</span><textarea name="note" rows="2" maxlength="1000"></textarea></label>
  <label class="trap" aria-hidden="true">Leave empty<input name="_gotcha" tabindex="-1" autocomplete="off"></label>
  <div id="human" class="full" hidden></div>
  <p class="full fine">{s("We use these details to answer you.", "نستخدم هذه البيانات للرد عليك.")} <a href="{link("/privacy/", L)}" target="_blank" rel="noopener">{s("Privacy", "الخصوصية")}</a></p>
  <p class="full form-note" id="askNote" role="status"></p>
  <div class="full cta"><button type="submit" class="btn btn-red" id="askSend">{s("Send the request", "أرسل الطلب")}</button><button type="button" class="btn btn-line" id="askClose">{s("Back", "رجوع")}</button></div>
</form></dialog>"""
