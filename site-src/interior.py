"""BASE Interior: every text of the division. Pairs are (English, Arabic). Pictures are in assets/interior/, all of them our own concept visualisations."""
NAME = ("BASE Interior", "بيس للتصميم الداخلي")
MENU = ("Interior Design", "التصميم الداخلي")
PATH, FORM, WORKS = "/interior-design/", "/contact/interior/", "/interior-design/concepts/"
PIC = "/assets/interior/"
ASK = ("Request an Interior Design Quote", "اطلب عرض سعر للتصميم الداخلي")
HELLO = ("Hello BASE Interior, I would like to discuss an interior design project.", "السلام عليكم، أرغب بمناقشة مشروع تصميم داخلي مع بيس للتصميم الداخلي.")
TITLE = ("Interior Design Kuwait | Villas, diwaniyas, custom furniture | BASE", "تصميم داخلي الكويت | فلل ودواوين وأثاث تفصيل | بيس للتصميم الداخلي")
DESC = ("Luxury interior design in Kuwait for villas, diwaniyas, apartments and commercial spaces, with custom furniture made to your drawings and coordinated execution.",
        "تصميم داخلي في الكويت للفلل والدواوين والشقق والمساحات التجارية، مع أثاث تفصيل حسب مخططاتك وتنسيق كامل للتنفيذ.")
H1 = ("Designed Around You. Crafted to Fit.", "تصميم يعكس ذوقك، وتنفيذ بأدق التفاصيل")
LEDE = ("Bespoke interior design, custom furnishings and coordinated execution for sophisticated residential and commercial spaces in Kuwait.",
        "تصميم داخلي خاص بك، وأثاث يُصنع حسب الطلب، وتنسيق كامل للتنفيذ للمساكن الراقية والمساحات التجارية في الكويت.")
EXPLORE = ("Explore Interior Concepts", "استكشف تصاميمنا")
CONCEPT = ("Concept visualisation by BASE, not a completed project", "تصوّر تصميمي من بيس، وليس مشروعاً منفذاً")

CHAIN_H = ("One team, from the first measurement to the last handle.", "فريق واحد، من أول قياس إلى آخر مقبض.")
CHAIN = [(("Consultation and site measurements in Kuwait", "استشارة ورفع قياسات الموقع في الكويت")), (("Concept design and space planning", "الفكرة التصميمية وتوزيع المساحات")), (("Photorealistic 3D visualization", "تصوير ثلاثي الأبعاد واقعي")),
         (("Detailed drawings and material specifications", "مخططات تفصيلية ومواصفات المواد")), (("Custom furniture through selected overseas manufacturing partners", "أثاث تفصيل عبر شركاء تصنيع مختارين في الخارج")),
         (("Shipping and procurement coordination", "تنسيق الشحن والتوريد")), (("Local installation through qualified subcontractors", "التركيب في الكويت عبر مقاولين مؤهلين"))]

# key, name, seconds in the tour film, still, text
TOUR = [("hall", ("Entrance hall", "صالة المدخل"), "hall", ("A marble inlay, a floating stair and the first view of the garden.", "أرضية رخام مطعّمة ودرج معلّق وأول إطلالة على الحديقة.")),
        ("living", ("Living room", "صالة المعيشة"), "living", ("Seven metres high, built around a marble fireplace.", "ارتفاع سبعة أمتار حول مدفأة من الرخام.")),
        ("diwaniya", ("Diwaniya", "الديوانية"), "diwaniya", ("Seating on three sides, with its own entrance and a lit feature wall.", "جلسة على ثلاث جهات، بمدخل مستقل وجدار مضاء.")),
        ("dining", ("Dining room", "غرفة الطعام"), "dining", ("A ten-seat stone table below blown glass.", "طاولة حجرية لعشرة أشخاص تحت إضاءة زجاجية.")),
        ("kitchen", ("Kitchen", "المطبخ"), "kitchen", ("Walnut fronts, one marble island, hidden light.", "واجهات جوز وجزيرة رخام وإضاءة مخفية.")),
        ("bedroom", ("Master bedroom", "غرفة النوم الرئيسية"), "bedroom", ("A padded headboard wall between walnut slats.", "جدار سرير مبطّن بين شرائح الجوز.")),
        ("wardrobe", ("Walk-in wardrobe", "غرفة الملابس"), "wardrobe", ("Lit cabinets measured to what you own.", "خزائن مضاءة بقياس مقتنياتك."))]
TOUR_H = ("Walk through one villa", "تجوّل داخل فيلا واحدة")
TOUR_P = ("Scroll to move from the entrance to the dressing room, or choose a room.", "مرّر للانتقال من المدخل إلى غرفة الملابس، أو اختر غرفة.")

ROOMS_H = ("What we design", "ماذا نصمم")
ROOMS = [  # picture, name, text, shape
 ("living-up", ("Full villa interior design", "تصميم داخلي متكامل للفلل"), ("Every floor under one design language, from the entrance to the roof.", "كل الأدوار بلغة تصميم واحدة، من المدخل إلى السطح."), "full"),
 ("style-luxury", ("Living rooms and reception areas", "صالات المعيشة والاستقبال"), ("Planned around how your family and guests really sit.", "تُصمم حسب طريقة جلوس عائلتك وضيوفك فعلاً."), "wide"),
 ("diwaniya", ("Diwaniyas", "الدواوين"), ("Long seating, clear sight lines, coffee service within reach.", "جلسات ممتدة ورؤية مفتوحة وضيافة قريبة."), "tall"),
 ("bedroom", ("Bedrooms and walk-in wardrobes", "غرف النوم وغرف الملابس"), ("Quiet materials, layered light, storage that disappears.", "مواد هادئة وإضاءة متدرجة وتخزين لا يُرى."), "tall"),
 ("kitchen", ("Kitchens and dining spaces", "المطابخ وغرف الطعام"), ("Joinery drawn to the millimetre around your appliances.", "نجارة مرسومة بالمليمتر حول أجهزتك."), "wide"),
 ("bath", ("Bathrooms", "الحمامات"), ("Bookmatched stone, concealed drainage, warm light.", "رخام متطابق العروق وتصريف مخفي وإضاءة دافئة."), "full"),
 ("apartment", ("Luxury apartments", "الشقق الفاخرة"), ("Open plans where every centimetre works.", "مساحات مفتوحة يُستغل فيها كل سنتيمتر."), "wide"),
 ("cafe", ("Commercial interiors", "التصميم الداخلي التجاري"), ("Cafés, offices, clinics and showrooms that carry your brand.", "مقاهٍ ومكاتب وعيادات ومعارض تعبّر عن علامتك."), "tall"),
 ("sofa", ("Custom furniture and architectural joinery", "الأثاث التفصيل والنجارة المعمارية"), ("Pieces made for one room only: yours.", "قطع تُصنع لغرفة واحدة فقط: غرفتك."), "tall"),
 ("board", ("Lighting and material selection", "اختيار الإضاءة والمواد"), ("Samples you can touch before anything is ordered.", "عينات تلمسها قبل طلب أي شيء."), "wide"),
]
STYLES_H = ("One room, six characters", "غرفة واحدة بستة أساليب")
STYLES_P = ("The walls and the windows stay where they are. The style changes everything else.", "الجدران والنوافذ في مكانها، والأسلوب يغيّر كل ما عداها.")
STYLES = [  # key, name, text, palette
 ("luxury", ("Contemporary luxury", "فخامة معاصرة"), ("Veined marble, bouclé and brushed brass.", "رخام بعروق واضحة وأقمشة بوكليه ونحاس مصقول."), "#e3d8c8 #6e5440 #a67c48 #e6ddcf"),
 ("minimal", ("Modern minimalist", "بسيط حديث"), ("Few objects, exact lines, calm light.", "قطع قليلة وخطوط دقيقة وضوء هادئ."), "#ece9e3 #cdc8bf #8f8a82 #2b2a29"),
 ("mediterranean", ("Mediterranean", "متوسطي"), ("Arches, lime plaster, terracotta and olive.", "أقواس وجص جيري وطين محروق وزيتوني."), "#eee4d3 #cf9f78 #b3673f #7f8b66"),
 ("classical", ("Modern classical", "كلاسيكي حديث"), ("Panelled walls and herringbone calm, without the weight.", "جدران بإطارات وتفاصيل كلاسيكية دون ثقل."), "#dcd6ca #57685f #b18a4f #a98660"),
 ("japandi", ("Japandi", "جاباندي"), ("Pale oak, linen and room to breathe.", "بلوط فاتح وكتان ومساحة للراحة."), "#ddd3c2 #c9a57a #b9a88c #4a3a2c"),
 ("warm", ("Warm modern", "حديث دافئ"), ("Walnut, clay tones and a low evening glow.", "جوز ودرجات طينية وإضاءة مسائية خافتة."), "#cdb79d #6b4630 #7a3f26 #e7dccb"),
]
CHANGE_H = ("From concrete to finished", "من الخرسانة إلى التشطيب")
CHANGE_P = ("One camera, one room. Nothing moves except the work.", "كاميرا واحدة وغرفة واحدة. لا يتغيّر إلا العمل.")
CHANGE = [("concrete", ("Empty concrete", "خرسانة فارغة"), ("The structure as it is handed over.", "الهيكل كما يُسلَّم.")), ("setout", ("Floor plan", "مخطط الأرضية"), ("The furniture plan, set out at full size on the slab.", "مخطط الأثاث مرسوماً بمقاسه الحقيقي على البلاطة.")),
          ("model", ("Interior 3D model", "النموذج ثلاثي الأبعاد"), ("Windows, fireplace wall and joinery, modelled.", "النوافذ وجدار المدفأة والنجارة في النموذج.")), ("placed", ("Furniture placement", "توزيع الأثاث"), ("Scale and circulation are checked before style.", "نراجع المقاسات والحركة قبل الأسلوب.")),
          ("flat", ("Materials", "المواد"), ("Stone, wood and fabric go onto the model.", "الحجر والخشب والأقمشة على النموذج.")), ("evening", ("Lighting", "الإضاءة"), ("Each circuit is tested at night.", "تُختبر كل دائرة إضاءة ليلاً.")),
          ("living", ("Final visualization", "الصورة النهائية"), ("The picture you approve, and the one we build to.", "الصورة التي تعتمدها، والتي ننفذ على أساسها."))]
WIPE_H = ("Compare any stage with the finished room", "قارن أي مرحلة بالغرفة النهائية")
REAL_H = ("How a design becomes a room", "كيف يتحول التصميم إلى غرفة")
REAL = [("plan", ("Existing floor plan", "المخطط القائم"), ("We measure the site and draw what is really there.", "نقيس الموقع ونرسم ما هو موجود فعلاً.")), ("top", ("Furniture layout", "توزيع الأثاث"), ("Seating, doors and walkways settled in plan.", "نحسم الجلسات والأبواب والممرات على المخطط.")),
        ("placed", ("Interior 3D model", "نموذج داخلي ثلاثي الأبعاد"), ("The same plan, standing up.", "المخطط نفسه بأبعاده الثلاثة.")), ("living", ("Photorealistic visualization", "تصوير واقعي"), ("Light and materials as they will look.", "الإضاءة والمواد كما ستظهر.")),
        ("board", ("Approved material selection", "اعتماد المواد"), ("You sign off samples, not pictures of samples.", "تعتمد العينات نفسها لا صورها.")), ("shop", ("Furniture production", "تصنيع الأثاث"), ("Made to the approved drawings and checked against them.", "يُصنع حسب المخططات المعتمدة ويُراجع عليها.")),
        ("living-up", ("Proposed installation outcome", "النتيجة المقترحة بعد التركيب"), ("The finished room, as proposed.", "الغرفة بعد اكتمالها كما هو مقترح."))]
MAKE_H = ("Made for the room, not for the catalogue", "يُصنع لغرفتك، لا لكتالوج")
MAKE_P = ("Every piece follows an approved design and exact dimensions. One set of drawings keeps the stone, the wood and the fabric consistent across the whole home.",
          "كل قطعة تتبع تصميماً معتمداً ومقاسات دقيقة. ومجموعة مخططات واحدة تضمن تناسق الحجر والخشب والأقمشة في كامل المنزل.")
CARE = [(("Design consistency", "تناسق التصميم"), ("One drawing set for every piece.", "مخططات موحدة لكل القطع.")), (("Craftsmanship", "جودة الصنعة"), ("Joints, seams and edges are specified, not assumed.", "نحدد الوصلات والخياطة والحواف ولا نتركها للتقدير.")),
        (("Material selection", "اختيار المواد"), ("Samples approved before production starts.", "تُعتمد العينات قبل بدء التصنيع.")), (("Quality control", "ضبط الجودة"), ("Checked against the drawings before shipping and again on site.", "تُراجع على المخططات قبل الشحن ومرة أخرى في الموقع."))]
MAKE = [("sofa", ("Sofas and upholstered furniture", "الكنب والأثاث المنجّد")), ("bed", ("Beds and headboards", "الأسرّة وظهور الأسرّة")), ("table", ("Dining tables and chairs", "طاولات الطعام والكراسي")), ("robe", ("Wardrobes and cabinetry", "خزائن الملابس والخزائن")),
        ("tv", ("TV units", "وحدات التلفاز")), ("panel", ("Decorative wall panels", "ألواح جدارية ديكورية")), ("door", ("Custom doors", "أبواب حسب الطلب")), ("pendant", ("Lighting and decorative accessories", "الإضاءة والإكسسوارات"))]
PIECE_H = ("Take it apart", "فكّك القطعة")
PIECE_P = ("Turn the piece, pull it open and change its finish. The drawing beside it is the one a workshop needs.", "أدر القطعة وافتحها وغيّر تشطيبها. والرسم المجاور هو ما تحتاجه الورشة.")
VIEW_H = ("Step inside", "ادخل الفيلا")
VIEW_P = ("The same villa in real time. Walk, look around, then change the style, the walls, the floor, the fabric and the time of day.", "الفيلا نفسها بعرض مباشر. تجوّل وانظر حولك، ثم غيّر الأسلوب والجدران والأرضيات والأقمشة ووقت اليوم.")
PACK_H = ("Choose how far we go", "اختر نطاق عملنا معك")
PACK_P = ("Every project receives its own quotation after we see the plans. Nothing is priced from a list.", "لكل مشروع عرض سعر خاص بعد الاطلاع على المخططات. لا نسعّر من قائمة جاهزة.")
PACKAGES = [
 ("design", ("Interior Design Only", "التصميم الداخلي فقط"), ("You have your own contractor and suppliers.", "لديك مقاول وموردون."), [("Space planning", "توزيع المساحات"), ("Mood boards", "لوحات الأفكار"), ("Material selection", "اختيار المواد"), ("3D visualization", "تصوير ثلاثي الأبعاد"), ("Detailed drawings", "مخططات تفصيلية")]),
 ("furnish", ("Design & Furnishing", "التصميم والتأثيث"), ("You want the furniture made for the design.", "تريد أثاثاً يُصنع لهذا التصميم."), [("Interior design", "التصميم الداخلي"), ("Custom furniture specification", "مواصفات الأثاث التفصيل"), ("Manufacturing coordination", "تنسيق التصنيع"), ("Procurement and delivery coordination", "تنسيق التوريد والتوصيل")]),
 ("complete", ("Complete Interior Solution", "الحل الداخلي المتكامل"), ("You want the keys to a finished space.", "تريد استلام مساحة جاهزة."), [("Interior design", "التصميم الداخلي"), ("Custom furnishing", "أثاث حسب الطلب"), ("Manufacturing and logistics", "التصنيع والخدمات اللوجستية"), ("Local execution and installation coordination", "تنسيق التنفيذ والتركيب في الكويت"), ("Project handover", "تسليم المشروع")]),
]
PACK_CTA = ("Get a personalised quotation", "اطلب عرض سعر خاص")
FAQ = [
 (("Do I need drawings before I write to you?", "هل أحتاج مخططات قبل التواصل؟"), ("No. If you have the architectural plans, upload them with the form. If not, we measure the site in Kuwait first.", "لا. إذا توفرت المخططات المعمارية فأرفقها مع النموذج، وإلا فنبدأ برفع قياسات الموقع في الكويت.")),
 (("Who makes the furniture?", "من يصنع الأثاث؟"), ("Selected manufacturing partners outside Kuwait, to drawings and samples you approve. The maker and the specification are written in your quotation.", "شركاء تصنيع مختارون خارج الكويت، حسب مخططات وعينات تعتمدها أنت. وتُذكر الجهة المصنّعة والمواصفات في عرض السعر.")),
 (("How long does it take?", "كم يستغرق المشروع؟"), ("It depends on the area, the pieces and shipping at the time. The programme is confirmed in each quotation, not promised on a web page.", "يعتمد ذلك على المساحة وعدد القطع وظروف الشحن وقتها. يُؤكد البرنامج الزمني في كل عرض سعر.")),
 (("Who installs everything?", "من يتولى التركيب؟"), ("Qualified local subcontractors, coordinated by us against the same drawings.", "مقاولون محليون مؤهلون، ننسق عملهم على المخططات نفسها.")),
 (("Are the pictures completed projects?", "هل الصور لمشاريع منفذة؟"), ("No. They are concept visualisations made by BASE to show how we design. Completed interiors will be labelled as completed when clients agree to publish them.", "لا. هي تصورات تصميمية من إعداد بيس لتوضيح أسلوبنا. وعند نشر مشاريع منفذة بموافقة أصحابها سنذكر أنها منفذة.")),
 (("Why are there no prices here?", "لماذا لا توجد أسعار؟"), ("A diwaniya and a full villa have nothing in common except the city. You receive a quotation for your own rooms.", "الديوانية تختلف تماماً عن الفيلا الكاملة. لذلك يصلك عرض سعر لمساحتك أنت.")),
]
END_H = ("Show us the space", "أرنا المساحة")
END_P = ("Send the plans and a few pictures you like. We reply with questions, then with a quotation.", "أرسل المخططات وبعض الصور التي تعجبك. نرد بأسئلتنا ثم بعرض السعر.")

# concept pages: slug, name, kind, text, facts, pictures (file, caption, shape)
CONCEPTS = [
 {"slug": "courtyard-villa", "name": ("Courtyard villa", "فيلا الحديقة"), "pic": "living", "kind": ("Full villa interior", "تصميم داخلي متكامل لفيلا"), "text": ("Warm marble, walnut and bronze carried through seven rooms, from the pivot door to the dressing room.", "رخام دافئ وجوز وبرونز في سبع مساحات، من باب المدخل إلى غرفة الملابس."),
  "facts": [(("Type", "النوع"), ("Private villa, two floors", "فيلا خاصة من دورين")), (("Rooms shown", "المساحات المعروضة"), ("Hall, living, diwaniya, dining, kitchen, master suite", "المدخل والمعيشة والديوانية والطعام والمطبخ والجناح الرئيسي")), (("Materials", "المواد"), ("Veined marble, walnut, bronze, bouclé", "رخام معرّق وجوز وبرونز وبوكليه")), (("Status", "الحالة"), ("Concept", "تصوّر تصميمي"))],
  "pics": [("entrance", ("The entrance", "المدخل"), "full"), ("hall", ("Entrance hall", "صالة المدخل"), "wide"), ("coffee", ("Coffee service in the diwaniya", "ضيافة الديوانية"), "tall"), ("living-up", ("Living room from the garden side", "المعيشة من جهة الحديقة"), "full"), ("chair", ("Channelled armchairs", "كراسي مبطنة بخطوط"), "tall"), ("diwaniya", ("Diwaniya", "الديوانية"), "wide"), ("dining", ("Dining room", "غرفة الطعام"), "full"), ("kitchen", ("Kitchen", "المطبخ"), "wide"), ("shelf", ("Lit shelves beside the fireplace", "رفوف مضاءة بجانب المدفأة"), "tall"), ("bedroom", ("Master bedroom", "غرفة النوم الرئيسية"), "full"), ("bed", ("Headboard wall", "جدار السرير"), "tall"), ("wardrobe", ("Walk-in wardrobe", "غرفة الملابس"), "wide")], "walk": True},
 {"slug": "city-apartment", "name": ("City apartment", "شقة المدينة"), "pic": "apartment", "kind": ("Apartment interior", "تصميم داخلي لشقة"), "text": ("One open room holds the kitchen, the table and the sofa, tied together by oak and travertine.", "مساحة مفتوحة تجمع المطبخ والطاولة والجلسة، يربطها البلوط والترافرتين."),
  "facts": [(("Type", "النوع"), ("Apartment, open living area", "شقة بمعيشة مفتوحة")), (("Materials", "المواد"), ("Oak floor, walnut fronts, travertine", "أرضية بلوط وواجهات جوز وترافرتين")), (("Status", "الحالة"), ("Concept", "تصوّر تصميمي"))], "pics": [("bath", ("Bathroom in the same palette", "حمام بالمواد نفسها"), "full"), ("style-minimal", ("The minimalist option", "الخيار البسيط"), "wide"), ("board", ("Material board", "لوحة المواد"), "tall")]},
 {"slug": "cafe-lounge", "name": ("Café lounge", "مقهى ولاونج"), "pic": "cafe", "kind": ("Commercial interior", "تصميم داخلي تجاري"), "text": ("A fluted walnut counter, leather banquettes and light that lands on the cup.", "كاونتر جوز مضلع وجلسات جلد وإضاءة موجهة على الفنجان."),
  "facts": [(("Type", "النوع"), ("Café and lounge", "مقهى ولاونج")), (("Materials", "المواد"), ("Walnut, lime plaster, leather, brass", "جوز وجص جيري وجلد ونحاس")), (("Status", "الحالة"), ("Concept", "تصوّر تصميمي"))], "pics": [("shop", ("Joinery in production", "النجارة أثناء التصنيع"), "wide"), ("pendant", ("Blown glass over the table", "زجاج منفوخ فوق الطاولة"), "tall")]},
 {"slug": "six-salons", "name": ("Six salons", "ستة صالونات"), "pic": "style-warm", "kind": ("Style study", "دراسة أساليب"), "text": ("The same 9 by 7 metre reception room, designed six times to help clients name what they like.", "صالة الاستقبال نفسها بمساحة 9 × 7 أمتار، بستة تصاميم تساعد العميل على تحديد ذوقه."),
  "facts": [(("Type", "النوع"), ("Reception room, 9 × 7 m", "صالة استقبال 9 × 7 م")), (("Styles", "الأساليب"), ("Six", "ستة")), (("Status", "الحالة"), ("Concept", "تصوّر تصميمي"))], "pics": [(f"style-{k}", n, s) for (k, n, *_), s in zip(STYLES, ("full", "wide", "tall", "full", "wide", "tall"))]},
]
