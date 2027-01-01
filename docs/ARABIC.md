# Arabic in BASE: dictionary and writing rules

Every Arabic text in the office program, the website and the messages follows this page, whoever or whatever writes it: a person, Claude, a template or a campaign. The website repository keeps a copy in `docs/ARABIC.md`. When you change a term, change it in both and in `tests/test_arabic.py`.

## Rules

1. Write it in Arabic from the meaning. Do not translate the English word by word. First ask what the button does or what the reader must do next.
2. Modern professional Arabic, as a Kuwaiti engineering office writes it. Short sentences, active verbs, no filler.
3. One thing has one name everywhere. Use the dictionary below.
4. Nothing exaggerated: no "الأفضل", "رقم واحد", "مضمون 100%". Prices from a calculator are "تقديرية" until they are confirmed.
5. Keep these in Latin letters: BASE, BIM, Revit, AutoCAD, CAD, IFC, LOD, MEP, BBS, PDF, Excel, Google, WhatsApp only inside a link or a product name (in a sentence write واتساب).
6. Digits are Western (0 to 9), the percent sign is %, the money unit is د.ك, lengths are م and مم, areas م², volumes م³, weight كجم and طن. Typed Arabic digits are still accepted in every box.
7. Arabic punctuation: ، ؛ ؟ and «…» around the name of a button or a page. One space after, none before.
8. Never change a placeholder such as `{name}`, `{{ total }}` or `%s`. Check the sentence with a short value, a long value and zero.
9. Numbers and plurals: لا توجد مشاريع، مشروع واحد، مشروعان، 3 مشاريع، 11 مشروعاً. When the program cannot do that, use "عدد المشاريع: 11".

## Voice by place

| Place | Voice | Example |
|---|---|---|
| Buttons | Noun of the action, one to three words | حفظ، إضافة مشروع جديد، فتح عرض السعر |
| Website buttons | A direct invitation | اطلب عرض سعر، احسب تكلفة مشروعك، أرسل مخططاتك، استعرض أعمالنا، تواصل معنا عبر واتساب |
| Field labels | A noun, no colon | اسم المالك، إجمالي مسطحات البناء |
| Hints in boxes | أدخل / اختر / مثال | مثال: قطعة 3، قسيمة 120 |
| Success | تم + what | تم حفظ المشروع. |
| Error | تعذّر + what, then what to do | تعذّر حفظ الملف. تحقق من الاتصال وحاول مرة أخرى. |
| Empty page | لا توجد + حالياً | لا توجد مشاريع مسجلة حالياً. |
| Confirmation | هل تريد …؟ and the consequence | هل تريد حذف الدفعة؟ لا يمكن التراجع عن هذه الخطوة. |
| Marketing | Speak to one person: مشروعك، مخططاتك. Plural only for offices and consultants | شاركنا تفاصيل مشروعك |
| WhatsApp | Friendly and professional Gulf Arabic, one question at a time | حياك الله، وشكراً لتواصلك مع BASE. ممكن ترسل لنا مخططات المشروع وتوضح الخدمة المطلوبة حتى نراجع التفاصيل ونجهز لك عرض سعر مناسب؟ |
| Contracts, quotations, invoices | Formal and exact. الطرف الأول، الطرف الثاني، يلتزم، لا يشمل | يلتزم الطرف الثاني بسداد الدفعات في مواعيدها. |

WhatsApp details are in `company/whatsapp-style-guide.md`. Gulf words belong in WhatsApp only, never in the program, on the website or in documents. Levantine and Egyptian words are not used anywhere.

## Dictionary

### Services

| English | Use | Do not use |
|---|---|---|
| BOQ | جداول الكميات / حصر الكميات | بي أو كيو |
| Quantity takeoff | حصر الكميات | أخذ الكميات |
| Structural shell, black structure | أعمال الهيكل الأسود | الهيكل العظمي |
| Finishing works | أعمال التشطيبات | الفينيشنغ |
| Structural BIM modelling | النمذجة الإنشائية بتقنية BIM | النمذجة الهيكلية |
| Rebar modelling | نمذجة حديد التسليح | |
| Rebar detailing | تفريد وتفصيل حديد التسليح | |
| Bar bending schedule (BBS) | جدول تفريد الحديد (BBS) | |
| MEP works | أعمال MEP / الأعمال الكهروميكانيكية | |
| HVAC | أعمال التكييف والتهوية | |
| Plumbing and drainage | أعمال التغذية والصرف الصحي | السباكة in documents |
| Clash detection | كشف التعارضات بين الأنظمة | كشف الصدامات |
| Shop drawings | المخططات التنفيذية | مخططات الورشة |
| As-built drawings | مخططات حسب التنفيذ الفعلي | كما بُني |
| Level of detail (LOD) | مستوى التفاصيل (LOD) | مستوى التطوير |
| Scope of work | نطاق العمل | السكوب |
| Deliverables | التسليمات | المخرجات |
| Revision | إصدار | ريفجن |

### Building

| English | Use | Do not use |
|---|---|---|
| Built-up area | إجمالي مسطحات البناء | المساحة المبنية |
| Basement | سرداب | قبو، بدروم |
| Ground floor | الدور الأرضي | الطابق الأرضي |
| Typical floors | الأدوار المتكررة | الطوابق النموذجية |
| Roof | السطح | الروف in the program |
| Plot | القسيمة | قطعة الأرض (قطعة is the block) |
| Beam | جسر، جسور | كمرة، كمرات |
| Slab | بلاطة، بلاطات | |
| Raft | لبشة | حصيرة |
| Tie beams | شدّادات | ميدات |
| Plain concrete (PCC) | خرسانة النظافة | |
| Pile | خازوق، خوازيق | |
| Cross-section | قطاع | |
| Sleeves | سليفات | |
| Blockwork | أعمال الطابوق | البلوك |
| Internal black block, external white block | الطابوق الأسود الداخلي، الطابوق الأبيض الخارجي | |
| Plaster | المساح | اللياسة |
| False ceiling | الأسقف المستعارة | |
| Excavation, backfilling | الحفر، الدفان (in method statements also الردم) | |
| Waste | الهالك | الهدر |

### Money

| English | Use | Do not use |
|---|---|---|
| Quotation | عرض سعر | كوتيشن |
| Cost | تكلفة | كلفة |
| Estimate | سعر تقديري | |
| Amount due | المبالغ المستحقة | |
| Collected | المبالغ المحصّلة | |
| Remaining | المبلغ المتبقي | الرصيد الباقي |
| Advance payment | دفعة مقدمة | عربون |
| Expenses, revenue | المصروفات، الإيرادات | |
| Invoice, receipt | فاتورة، سند قبض | |
| Addendum | ملحق | |

### Program

| English | Use | Do not use |
|---|---|---|
| Password | كلمة المرور | كلمة السر |
| Verification code | رمز التحقق | |
| E-mail | البريد الإلكتروني | إيميل |
| Template | نموذج | قالب |
| Dashboard | لوحة المتابعة | الداشبورد |
| Upload, download | رفع، تنزيل | تحميل for both |
| Revit, AutoCAD | Revit, AutoCAD | ريفيت، أوتوكاد، كاد |

## What stays as it is

- The English text of a message in Python stays in the code; its Arabic is one line in `app/arabic.py`, shown through the filter `tr`.
- Words the program must recognise when a customer types them (`app/whatsapp/policy.py`, number readers, search phrases). People write ريفيت and كاد, so the reader must know them.
- Names and texts already saved in the office, and contracts already prepared or signed.
- The legal wording of the contract pack in `contract-pack/`. Change a clause only when the owner asks.

## Before you finish

Run `python -m pytest -q tests/test_arabic.py`, then look at the page in Arabic at phone, tablet and desktop width: text from the right, arrows pointing the right way, no line cut, numbers readable.
