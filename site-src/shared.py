"""Text and data used by more than one page. Pairs are (English, Arabic)."""

NAV = [("/about/", ("About", "من نحن")), ("/services/", ("Services", "الخدمات")), ("/bim-outsourcing/", ("Outsourcing", "خدمات الشركات")),
       ("/interior-design/", ("Interior Design", "التصميم الداخلي")), ("/projects/", ("Projects", "المشاريع"))]

EXPLORE_NAME = ("Explore 3D", "استكشف النماذج ثلاثية الأبعاد")
EXPLORE = [("/villa-gallery/", ("Villa Gallery", "معرض الفلل")), ("/viewer/", ("Interactive BIM Model", "نموذج BIM التفاعلي")), ("/rebar-viewer/", ("Reinforcement Viewer", "استعراض حديد التسليح")), ("/walk/", ("Villa Walkthrough", "جولة داخل الفيلا")),
           ("/#build", ("Construction Sequence", "مراحل البناء")), ("/#ascent", ("Tower Construction", "مراحل إنشاء البرج"))]

GROUPS = [("model", ("Modelling", "النمذجة")), ("coordinate", ("Coordination", "التنسيق")), ("quantify", ("Quantities and drawings", "الكميات والمخططات")), ("partner", ("Working together", "التعاون"))]

KIND = {"tower": ("Tower", "برج"), "building": ("Residential building", "عمارة سكنية"), "villa": ("Villa", "فيلا"), "chalet": ("Chalet", "شاليه"), "commercial": ("Commercial", "تجاري")}
KINDS = {"tower": ("Towers", "أبراج"), "building": ("Residential buildings", "عمارات"), "villa": ("Villas", "فلل"), "chalet": ("Chalets", "شاليهات"), "commercial": ("Commercial", "تجاري")}
SCOPE = {"structure": ("Structural BIM", "النمذجة الإنشائية"), "architecture": ("Blockwork and openings", "الطابوق والفتحات"), "rebar": ("Reinforcement", "حديد التسليح"), "quantities": ("Quantities", "حصر الكميات")}
SOURCE = {"PDF": ("PDF drawings", "مخططات PDF"), "DWG": ("CAD drawings (DWG)", "مخططات كاد DWG"), "Scanned PDF": ("Scanned drawings", "مخططات ممسوحة ضوئياً")}

PACKAGES = [
 {"id": "project", "for": "project", "name": ("Project-based", "حسب المشروع"), "who": ("For one building or a defined scope.", "لمبنى واحد أو نطاق محدد."),
  "items": [("Fixed project quotation", "عرض سعر ثابت للمشروع"), ("Defined deliverables", "مخرجات محددة"), ("Agreed timeline", "جدول زمني متفق عليه"), ("Revision management", "إدارة التعديلات"), ("Revit source files", "ملفات ريفيت الأصلية")],
  "cta": ("Get a project quote", "اطلب عرض سعر لمشروع")},
 {"id": "monthly", "for": "monthly", "name": ("Monthly BIM support", "دعم شهري"), "who": ("For companies with continuous projects.", "للشركات ذات المشاريع المستمرة."),
  "items": [("Reserved modelling capacity", "طاقة نمذجة محجوزة"), ("Support for several projects", "دعم عدة مشاريع"), ("Agreed monthly workload", "حجم عمل شهري متفق عليه"), ("Regular progress reporting", "تقارير تقدم منتظمة"), ("Consistent modelling standards", "معايير نمذجة ثابتة"), ("Flexible scope allocation", "توزيع مرن لنطاق العمل")],
  "cta": ("Discuss monthly support", "ناقش الدعم الشهري")},
 {"id": "partner", "for": "partner", "name": ("Dedicated BIM partner", "شريك نمذجة دائم"), "who": ("For contractors, consultants and developers who need long-term support.", "للمقاولين والمكاتب والمطورين الذين يحتاجون دعماً طويل الأمد."),
  "items": [("Dedicated project coordination", "تنسيق مخصص للمشاريع"), ("Multidisciplinary modelling", "نمذجة متعددة التخصصات"), ("Client-specific templates", "قوالب خاصة بشركتكم"), ("BIM execution requirements", "متطلبات خطة تنفيذ BIM"), ("Continuous project documentation", "توثيق مستمر للمشاريع"), ("Capacity that can grow by agreement", "طاقة إنتاج قابلة للزيادة بالاتفاق")],
  "cta": ("Become a partner", "كن شريكاً")},
]

QUALITY = [
 (("Drawing review", "مراجعة المخططات"), ("Every sheet is read and logged with its revision.", "تُقرأ كل لوحة وتُسجل مع رقم مراجعتها.")),
 (("Scope confirmation", "تأكيد النطاق"), ("What is modelled, measured and excluded is written down.", "نكتب ما يُنمذج وما يُحصر وما يُستثنى.")),
 (("Grids and levels", "المحاور والمناسيب"), ("Checked between structure and architecture first.", "تُراجع بين الإنشائي والمعماري أولاً.")),
 (("Model development", "تطوير النموذج"), ("Built floor by floor at drawn sizes.", "يُبنى دوراً بدور بالأبعاد المرسومة.")),
 (("Coordination", "التنسيق"), ("Disciplines in the scope are checked against each other.", "تُراجع التخصصات ضمن النطاق مع بعضها.")),
 (("Quantity verification", "التحقق من الكميات"), ("Totals are compared with a second calculation.", "تُقارن المجاميع بحساب ثانٍ.")),
 (("Internal review", "المراجعة الداخلية"), ("The model is checked against the drawings before issue.", "يُراجع النموذج مع المخططات قبل الإصدار.")),
 (("Final delivery", "التسليم النهائي"), ("Source files, exports, assumptions and open questions together.", "الملفات الأصلية والمصدّرة والفرضيات والأسئلة المفتوحة معاً.")),
]
HANDLE = [
 (("Drawing inconsistencies", "تعارض المخططات"), ("Each one becomes a numbered question with the sheet, the location and a view. We do not choose silently.", "يصبح كل تعارض سؤالاً مرقماً مع اللوحة والموقع ومشهد. لا نختار دون إبلاغك.")),
 (("Missing information", "المعلومات الناقصة"), ("We ask first. If work must go on, the element is modelled on a marked assumption that you can approve or change.", "نسأل أولاً. وإذا لزم الاستمرار يُنمذج العنصر على فرضية واضحة تعتمدها أو تغيّرها.")),
 (("Modelling assumptions", "فرضيات النمذجة"), ("They are kept in one list and delivered with the model.", "تُحفظ في قائمة واحدة وتُسلّم مع النموذج.")),
 (("Revisions", "التعديلات"), ("New drawings are compared with the last set, and the changed elements and quantities are reported.", "تُقارن المخططات الجديدة بالسابقة، ونبلّغ بالعناصر والكميات التي تغيرت.")),
 (("Duplicate quantities", "تكرار الكميات"), ("Elements are joined where they meet, and overlaps are searched for before totals are issued.", "تُربط العناصر عند التقائها ويُبحث عن التداخل قبل إصدار المجاميع.")),
 (("Model coordination", "تنسيق النماذج"), ("All disciplines share one origin and one set of levels. Issues stay open until your engineer answers.", "تشترك التخصصات في نقطة أصل ومناسيب واحدة. وتبقى الملاحظة مفتوحة حتى يجيب مهندسكم.")),
 (("File confidentiality", "سرية الملفات"), ("Your files are used for your project only. We publish nothing without your permission, and never your name.", "تُستخدم ملفاتكم لمشروعكم فقط. لا ننشر شيئاً دون إذنكم، ولا ننشر اسمكم أبداً.")),
]

DELIVERABLES = [
 ("RVT", ("Native Revit model", "نموذج ريفيت الأصلي"), ("Editable source file in the version agreed at the start.", "ملف قابل للتعديل بالإصدار المتفق عليه.")),
 ("IFC", ("Open exchange model", "نموذج تبادل مفتوح"), ("For teams who work in other BIM software.", "للفرق التي تعمل ببرامج أخرى.")),
 ("DWG", ("CAD drawings", "مخططات كاد"), ("Plans, sections and details exported on your layers.", "مساقط وقطاعات وتفاصيل حسب طبقاتكم.")),
 ("XLSX", ("Quantity schedules", "جداول الكميات"), ("Concrete, steel and block by floor and element, with formulas.", "خرسانة وحديد وطابوق حسب الدور والعنصر مع المعادلات.")),
 ("BBS", ("Bar bending schedules", "جداول تفريد الحديد"), ("Shapes, lengths and weights by bar mark, BS 8666 format.", "الأشكال والأطوال والأوزان حسب رمز السيخ، بصيغة BS 8666.")),
 ("PDF", ("Reports and sheets", "التقارير واللوحات"), ("Shop drawings, issue lists, clash reports and the printed BOQ.", "مخططات الورشة وقوائم الملاحظات وتقارير التعارضات وجدول الكميات.")),
]

# After BIMForum, Level of Development Specification 2025, Part I. The column is an illustration, not a project element.
LOD = [
 ("200", ("Approximate column", "عمود تقريبي"), ("A generic column with approximate size, shape and location.", "عمود عام بمقاس وشكل وموقع تقريبي."),
  [("Good for early layout and rough quantities", "مناسب للتوزيع المبدئي والكميات التقريبية"), ("Everything read from it is approximate", "كل ما يُقرأ منه تقريبي")]),
 ("300", ("Designed column", "عمود مصمم"), ("The size, shape, location and orientation can be measured from the model.", "يمكن قياس المقاس والشكل والموقع والاتجاه من النموذج."),
  [("Concrete volume can be measured", "يمكن قياس حجم الخرسانة"), ("Right for design drawings and a structural BOQ", "مناسب لمخططات التصميم وجدول كميات الهيكل")]),
 ("350", ("Coordinated column", "عمود منسق"), ("The interfaces with nearby elements are added: dowels, embedded plates, sleeves and pour joints.", "تُضاف نقاط الالتقاء مع العناصر المجاورة: الأشاير والصفائح المدفونة والأكمام وفواصل الصب."),
  [("Trades can be coordinated around it", "يمكن تنسيق التخصصات حوله"), ("Right for coordination before construction", "مناسب للتنسيق قبل التنفيذ")]),
 ("400", ("Column ready to fabricate", "عمود جاهز للتصنيع"), ("All reinforcement with laps, hooks and ties, plus chamfers, with enough detail to cut, bend and install.", "كامل حديد التسليح مع الوصلات والعكفات والكانات والشطف، بتفصيل يكفي للقص والثني والتركيب."),
  [("Bar bending schedules can be issued", "يمكن إصدار جداول التفريد"), ("Right for the steel yard and site", "مناسب لساحة الحديد والموقع")]),
]

COMPARE = [("floor", ("Floor plan", "مسقط الدور")), ("structure", ("Structural plan", "المسقط الإنشائي")), ("foundation", ("Foundation plan", "مسقط الأساسات")), ("section", ("Section", "قطاع")), ("elevation", ("Elevation", "واجهة"))]
