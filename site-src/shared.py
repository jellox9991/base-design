"""Text and data used by more than one page. Pairs are (English, Arabic)."""

NAV = [("/about/", ("About", "من نحن")), ("/services/", ("Services", "الخدمات")), ("/bim-outsourcing/", ("Outsourcing", "إسناد أعمال BIM")),
       ("/projects/", ("Projects", "المشاريع"))]

EXPLORE_NAME = ("Explore 3D", "استعراض ثلاثي الأبعاد")
EXPLORE = [("/villa-gallery/", ("Villa Gallery", "معرض الفلل")), ("/viewer/", ("Interactive BIM Model", "نموذج BIM التفاعلي")), ("/rebar-viewer/", ("Reinforcement Viewer", "نموذج حديد التسليح")), ("/walk/", ("Villa Walkthrough", "جولة داخل الفيلا")),
           ("/#build", ("Construction Sequence", "مراحل بناء الفيلا")), ("/#ascent", ("Tower Construction", "مراحل بناء البرج"))]

GROUPS = [("model", ("Modelling", "النمذجة")), ("coordinate", ("Coordination", "التنسيق")), ("quantify", ("Quantities and drawings", "الكميات والمخططات")), ("partner", ("Working together", "خيارات التعاون"))]

KIND = {"tower": ("Tower", "برج"), "building": ("Residential building", "عمارة سكنية"), "villa": ("Villa", "فيلا"), "chalet": ("Chalet", "شاليه"), "commercial": ("Commercial", "تجاري")}
KINDS = {"tower": ("Towers", "أبراج"), "building": ("Residential buildings", "عمارات"), "villa": ("Villas", "فلل"), "chalet": ("Chalets", "شاليهات"), "commercial": ("Commercial", "تجاري")}
SCOPE = {"structure": ("Structural BIM", "النمذجة الإنشائية"), "architecture": ("Blockwork and openings", "الطابوق والفتحات"), "rebar": ("Reinforcement", "حديد التسليح"), "quantities": ("Quantities", "حصر الكميات")}
SOURCE = {"PDF": ("PDF drawings", "مخططات PDF"), "DWG": ("CAD drawings (DWG)", "مخططات CAD بصيغة DWG"), "Scanned PDF": ("Scanned drawings", "مخططات ممسوحة ضوئياً")}

PACKAGES = [
 {"id": "project", "for": "project", "name": ("Project-based", "عقد لكل مشروع"), "who": ("For one building or a defined scope.", "لمبنى واحد أو نطاق عمل محدد."),
  "items": [("Fixed project quotation", "عرض سعر ثابت للمشروع"), ("Defined deliverables", "قائمة تسليمات محددة"), ("Agreed timeline", "برنامج زمني متفق عليه"), ("Revision management", "متابعة التعديلات وتوثيقها"), ("Revit source files", "ملفات Revit الأصلية")],
  "cta": ("Get a project quote", "اطلب عرض سعر لمشروعك")},
 {"id": "monthly", "for": "monthly", "name": ("Monthly BIM support", "دعم BIM شهري"), "who": ("For companies with continuous projects.", "للشركات التي لديها مشاريع مستمرة."),
  "items": [("Reserved modelling capacity", "ساعات نمذجة محجوزة لفريقك"), ("Support for several projects", "العمل على أكثر من مشروع"), ("Agreed monthly workload", "حجم عمل شهري متفق عليه"), ("Regular progress reporting", "تقارير إنجاز دورية"), ("Consistent modelling standards", "معايير نمذجة موحّدة"), ("Flexible scope allocation", "مرونة في توزيع الأعمال")],
  "cta": ("Discuss monthly support", "ناقش معنا الدعم الشهري")},
 {"id": "partner", "for": "partner", "name": ("Dedicated BIM partner", "شريك BIM دائم"), "who": ("For contractors, consultants and developers who need long-term support.", "للمقاولين والمكاتب الهندسية والمطورين الباحثين عن تعاون طويل الأمد."),
  "items": [("Dedicated project coordination", "منسّق مخصص لمشاريعك"), ("Multidisciplinary modelling", "نمذجة تشمل جميع التخصصات"), ("Client-specific templates", "قوالب Revit خاصة بشركتك"), ("BIM execution requirements", "الالتزام بمتطلبات خطة تنفيذ BIM"), ("Continuous project documentation", "توثيق مستمر للمشاريع"), ("Capacity that can grow by agreement", "إمكانية زيادة طاقة العمل بالاتفاق")],
  "cta": ("Become a partner", "ابدأ شراكة معنا")},
]

QUALITY = [
 (("Drawing review", "مراجعة المخططات"), ("Every sheet is read and logged with its revision.", "نقرأ كل لوحة ونسجّلها برقم إصدارها.")),
 (("Scope confirmation", "تحديد نطاق العمل"), ("What is modelled, measured and excluded is written down.", "نوثّق كتابياً ما سننمذجه وما سنحصره وما هو مستثنى.")),
 (("Grids and levels", "المحاور والمناسيب"), ("Checked between structure and architecture first.", "نطابقها أولاً بين المخططات الإنشائية والمعمارية.")),
 (("Model development", "بناء النموذج"), ("Built floor by floor at drawn sizes.", "ننمذج المبنى دوراً بدور وفق الأبعاد في المخططات.")),
 (("Coordination", "التنسيق"), ("Disciplines in the scope are checked against each other.", "نراجع التخصصات المشمولة في نطاق العمل مقابل بعضها.")),
 (("Quantity verification", "تدقيق الكميات"), ("Totals are compared with a second calculation.", "نقارن الإجماليات بحساب ثانٍ مستقل.")),
 (("Internal review", "المراجعة الداخلية"), ("The model is checked against the drawings before issue.", "نطابق النموذج مع المخططات قبل التسليم.")),
 (("Final delivery", "التسليم النهائي"), ("Source files, exports, assumptions and open questions together.", "نسلّم الملفات الأصلية والمصدّرة مع قائمة الفرضيات والاستفسارات المعلّقة.")),
]
HANDLE = [
 (("Drawing inconsistencies", "تعارض المخططات"), ("Each one becomes a numbered question with the sheet, the location and a view. We do not choose silently.", "نسجّل كل تعارض كاستفسار مرقّم، مع رقم اللوحة والموقع وصورة توضيحية، ولا نعتمد أي حل دون الرجوع إليك.")),
 (("Missing information", "نقص المعلومات"), ("We ask first. If work must go on, the element is modelled on a marked assumption that you can approve or change.", "نسأل أولاً. وإذا كان لا بد من متابعة العمل، ننمذج العنصر بناءً على فرضية موضّحة، لك أن تعتمدها أو تعدّلها.")),
 (("Modelling assumptions", "فرضيات النمذجة"), ("They are kept in one list and delivered with the model.", "نجمعها في قائمة واحدة ونسلّمها مع النموذج.")),
 (("Revisions", "تعديلات المخططات"), ("New drawings are compared with the last set, and the changed elements and quantities are reported.", "نقارن المخططات الجديدة بالإصدار السابق، ونوضح العناصر والكميات التي تغيّرت.")),
 (("Duplicate quantities", "منع تكرار الكميات"), ("Elements are joined where they meet, and overlaps are searched for before totals are issued.", "نربط العناصر عند نقاط التقائها، ونبحث عن التداخلات قبل اعتماد الإجماليات.")),
 (("Model coordination", "تنسيق النماذج"), ("All disciplines share one origin and one set of levels. Issues stay open until your engineer answers.", "تعمل جميع التخصصات على إحداثيات ومناسيب موحّدة، وتبقى كل ملاحظة مفتوحة إلى أن يرد عليها مهندسك.")),
 (("File confidentiality", "سرية الملفات"), ("Your files are used for your project only. We publish nothing without your permission, and never your name.", "نستخدم ملفاتك لمشروعك فقط. لا ننشر أي شيء دون موافقتك، ولا نذكر اسمك أبداً.")),
]

DELIVERABLES = [
 ("RVT", ("Native Revit model", "نموذج Revit الأصلي"), ("Editable source file in the version agreed at the start.", "ملف قابل للتعديل، بإصدار Revit المتفق عليه.")),
 ("IFC", ("Open exchange model", "ملف IFC للتبادل بين البرامج"), ("For teams who work in other BIM software.", "للفرق التي تستخدم برامج BIM أخرى.")),
 ("DWG", ("CAD drawings", "مخططات CAD"), ("Plans, sections and details exported on your layers.", "مساقط وقطاعات وتفاصيل وفق نظام الطبقات المعتمد لديك.")),
 ("XLSX", ("Quantity schedules", "جداول الكميات"), ("Concrete, steel and block by floor and element, with formulas.", "كميات الخرسانة والحديد والطابوق حسب الدور والعنصر، بمعادلات فعّالة.")),
 ("BBS", ("Bar bending schedules", "جداول تفريد الحديد"), ("Shapes, lengths and weights by bar mark, BS 8666 format.", "أشكال الأسياخ وأطوالها وأوزانها حسب رمز السيخ، بصيغة BS 8666.")),
 ("PDF", ("Reports and sheets", "التقارير واللوحات"), ("Shop drawings, issue lists, clash reports and the printed BOQ.", "المخططات التنفيذية وقوائم الملاحظات وتقارير التعارضات وجداول الكميات الجاهزة للطباعة.")),
]

# After BIMForum, Level of Development Specification 2025, Part I. The column is an illustration, not a project element.
LOD = [
 ("200", ("Approximate column", "عمود بأبعاد تقريبية"), ("A generic column with approximate size, shape and location.", "عمود عام بمقاس وشكل وموقع تقريبي."),
  [("Good for early layout and rough quantities", "مناسب لدراسة التوزيع المبدئي والكميات التقديرية"), ("Everything read from it is approximate", "جميع المعلومات المأخوذة منه تقريبية")]),
 ("300", ("Designed column", "عمود وفق التصميم"), ("The size, shape, location and orientation can be measured from the model.", "يمكن أخذ المقاس والشكل والموقع والاتجاه من النموذج مباشرة."),
  [("Concrete volume can be measured", "يمكن حساب كمية الخرسانة منه"), ("Right for design drawings and a structural BOQ", "مناسب لمخططات التصميم وحصر كميات الهيكل")]),
 ("350", ("Coordinated column", "عمود منسّق مع ما حوله"), ("The interfaces with nearby elements are added: dowels, embedded plates, sleeves and pour joints.", "تُضاف نقاط الاتصال بالعناصر المجاورة: الأشاير والصفائح المدفونة والسليفات وفواصل الصب."),
  [("Trades can be coordinated around it", "يمكن تنسيق بقية التخصصات على أساسه"), ("Right for coordination before construction", "مناسب للتنسيق قبل بدء التنفيذ")]),
 ("400", ("Column ready to fabricate", "عمود جاهز للتصنيع والتركيب"), ("All reinforcement with laps, hooks and ties, plus chamfers, with enough detail to cut, bend and install.", "حديد التسليح كاملاً مع الوصلات والعكفات والكانات وشطف الزوايا، بتفاصيل كافية للقص والثني والتركيب."),
  [("Bar bending schedules can be issued", "يمكن إصدار جداول تفريد الحديد منه"), ("Right for the steel yard and site", "مناسب لورشة الحديد وفريق الموقع")]),
]

COMPARE = [("floor", ("Floor plan", "مسقط الدور")), ("structure", ("Structural plan", "المسقط الإنشائي")), ("foundation", ("Foundation plan", "مسقط الأساسات")), ("section", ("Section", "قطاع")), ("elevation", ("Elevation", "واجهة"))]
