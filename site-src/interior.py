"""BASE Interior: every text of the division. Pairs are (English, Arabic). Pictures are in assets/interior/, all of them our own concept visualisations."""
NAME = ("BASE Interior", "بيس للتصميم الداخلي")
MENU = ("Interior Design", "التصميم الداخلي")
PATH, FORM, WORKS = "/interior-design/", "/contact/interior/", "/interior-design/concepts/"
PIC = "/assets/interior/"
ASK = ("Request an Interior Design Quote", "اطلب عرض سعر للتصميم الداخلي")
HELLO = ("Hello BASE Interior, I would like to discuss an interior design project.", "السلام عليكم، حاب أناقش معكم مشروع تصميم داخلي.")
TITLE = ("Interior Design Kuwait | Villas, diwaniyas, custom furniture | BASE", "تصميم داخلي الكويت | فلل ودواوين وأثاث تفصيل | بيس للتصميم الداخلي")
DESC = ("Luxury interior design in Kuwait for villas, diwaniyas, apartments and commercial spaces, with custom furniture made to your drawings and coordinated execution.",
        "تصميم داخلي في الكويت للفلل والدواوين والشقق والمساحات التجارية، مع أثاث تفصيل حسب مخططاتك وتنسيق كامل للتنفيذ.")
H1 = ("Designed Around You. Crafted to Fit.", "تصميم يعكس ذوقك، وتنفيذ بأدق التفاصيل")
LEDE = ("Bespoke interior design, custom furnishings and coordinated execution for sophisticated residential and commercial spaces in Kuwait.",
        "تصميم داخلي خاص بك، وأثاث يُصنع حسب الطلب، وتنسيق كامل للتنفيذ للمساكن الراقية والمساحات التجارية في الكويت.")
EXPLORE = ("Explore Interior Concepts", "استكشف تصاميمنا")
CONCEPT = ("Concept visualisation by BASE, not a completed project", "تصوّر تصميمي من BASE، وليس مشروعاً منفذاً")

CHAIN_H = ("One team, from the first measurement to the last handle.", "فريق واحد معك من أول قياس حتى آخر تفصيلة.")
CHAIN = [(("Consultation and site measurements in Kuwait", "استشارة ورفع مقاسات الموقع في الكويت")), (("Concept design and space planning", "الفكرة التصميمية وتوزيع المساحات")), (("Photorealistic 3D visualization", "صور ثلاثية الأبعاد واقعية")),
         (("Detailed drawings and material specifications", "مخططات تنفيذية ومواصفات المواد")), (("Custom furniture through selected overseas manufacturing partners", "أثاث تفصيل عبر شركاء تصنيع مختارين في الخارج")),
         (("Shipping and procurement coordination", "تنسيق الشحن والتوريد")), (("Local installation through qualified subcontractors", "التركيب في الكويت عبر مقاولين مؤهلين"))]

# key, name, seconds in the tour film, still, text
TOUR = [("hall", ("Entrance hall", "صالة المدخل"), "hall", ("A marble inlay, a floating stair and the first view of the garden.", "أرضية رخام مطعّمة ودرج معلّق وأول إطلالة على الحديقة.")),
        ("living", ("Living room", "صالة المعيشة"), "living", ("Double height, with a full travertine wall and a view of the garden.", "ارتفاع دورين، بجدار ترافرتين كامل وإطلالة على الحديقة.")),
        ("diwaniya", ("Diwaniya", "الديوانية"), "diwaniya", ("Seating on three sides, with its own entrance and a lit feature wall.", "جلسة على ثلاث جهات، بمدخل مستقل وجدار مضاء.")),
        ("dining", ("Dining room", "غرفة الطعام"), "dining", ("A ten-seat stone table below blown glass.", "طاولة حجرية لعشرة أشخاص تحت إضاءة زجاجية.")),
        ("kitchen", ("Kitchen", "المطبخ"), "kitchen", ("Walnut fronts, one marble island, hidden light.", "واجهات جوز وجزيرة رخام وإضاءة مخفية.")),
        ("bedroom", ("Master bedroom", "غرفة النوم الرئيسية"), "bedroom", ("A padded headboard wall between walnut slats.", "جدار سرير مبطّن بين شرائح الجوز.")),
        ("wardrobe", ("Walk-in wardrobe", "غرفة الملابس"), "wardrobe", ("Lit cabinets measured to what you own.", "خزائن مضاءة بقياس مقتنياتك."))]
TOUR_H = ("Walk through one villa", "جولة داخل الفيلا")
TOUR_P = ("Scroll to move from the entrance to the dressing room, or choose a room.", "انزل بالصفحة وانتقل من المدخل إلى غرفة الملابس، أو اختر الغرفة مباشرة.")

ROOMS_H = ("What we design", "خدمات التصميم الداخلي")
ROOMS = [  # picture, name, text, shape
 ("living-up", ("Full villa interior design", "تصميم داخلي متكامل للفلل"), ("Every floor under one design language, from the entrance to the roof.", "هوية تصميم واحدة لجميع الأدوار، من المدخل حتى السطح."), "full"),
 ("style-luxury", ("Living rooms and reception areas", "صالات المعيشة والاستقبال"), ("Planned around how your family and guests really sit.", "نوزّع الجلسات بحسب استخدام عائلتك وضيوفك."), "wide"),
 ("diwaniya", ("Diwaniyas", "الدواوين"), ("Long seating, clear sight lines, coffee service within reach.", "جلسات مريحة على طول الديوانية، وركن ضيافة قريب من الجميع."), "tall"),
 ("bedroom", ("Bedrooms and walk-in wardrobes", "غرف النوم وغرف الملابس"), ("Quiet materials, layered light, storage that disappears.", "خامات هادئة وإضاءة مدروسة وخزائن مخفية."), "tall"),
 ("kitchen", ("Kitchens and dining spaces", "المطابخ وغرف الطعام"), ("Joinery drawn to the millimetre around your appliances.", "خزائن بمقاسات دقيقة تناسب أجهزتك."), "wide"),
 ("bath", ("Bathrooms", "الحمامات"), ("Natural stone, concealed drainage, warm light.", "حجر طبيعي وتصريف مخفي وإضاءة دافئة."), "full"),
 ("apartment", ("Luxury apartments", "الشقق الفاخرة"), ("Open plans where every centimetre works.", "مساحات مفتوحة نستفيد فيها من كل متر."), "wide"),
 ("cafe", ("Commercial interiors", "التصميم الداخلي التجاري"), ("Cafés, offices, clinics and showrooms that carry your brand.", "مقاهٍ ومكاتب وعيادات ومعارض تعكس هوية علامتك التجارية."), "tall"),
 ("sofa", ("Custom furniture and architectural joinery", "الأثاث التفصيل والأعمال الخشبية"), ("Pieces made for one room only: yours.", "قطع تُصنع خصيصاً لمساحتك."), "tall"),
 ("board", ("Lighting and material selection", "اختيار الإضاءة والمواد"), ("Samples you can touch before anything is ordered.", "تراجع العينات وتعتمدها قبل أي طلب."), "wide"),
]
STYLES_H = ("One room, six characters", "غرفة واحدة بستة أساليب")
STYLES_P = ("The walls and the windows stay where they are. The style changes everything else.", "المساحة نفسها والنوافذ نفسها، والأسلوب يغيّر كل شيء آخر.")
STYLES = [  # key, name, text, palette
 ("luxury", ("Contemporary luxury", "فخامة معاصرة"), ("Travertine, soft bouclé and brushed brass.", "ترافرتين وأقمشة بوكليه ناعمة ونحاس مطفي."), "#e3d8c8 #6e5440 #a67c48 #e6ddcf"),
 ("minimal", ("Modern minimalist", "بسيط حديث"), ("Few objects, exact lines, calm light.", "قطع قليلة وخطوط دقيقة وضوء هادئ."), "#ece9e3 #cdc8bf #8f8a82 #2b2a29"),
 ("mediterranean", ("Mediterranean", "متوسطي"), ("Arches, lime plaster, terracotta and olive.", "أقواس ومساح جيري وفخار ولمسات زيتونية."), "#eee4d3 #cf9f78 #b3673f #7f8b66"),
 ("classical", ("Modern classical", "كلاسيكي حديث"), ("Panelled walls and herringbone calm, without the weight.", "جدران بإطارات وتفاصيل كلاسيكية دون ثقل."), "#dcd6ca #57685f #b18a4f #a98660"),
 ("japandi", ("Japandi", "جاباندي"), ("Pale oak, linen and room to breathe.", "بلوط فاتح وكتان ومساحات مريحة."), "#ddd3c2 #c9a57a #b9a88c #4a3a2c"),
 ("warm", ("Warm modern", "حديث دافئ"), ("Walnut, clay tones and a low evening glow.", "خشب جوز ودرجات ترابية وإضاءة مسائية هادئة."), "#cdb79d #6b4630 #7a3f26 #e7dccb"),
]
CHANGE_H = ("From concrete to finished", "من الهيكل الأسود إلى التشطيب")
CHANGE_P = ("One camera, one room. Nothing moves except the work.", "المكان نفسه والزاوية نفسها، مرحلة بعد مرحلة.")
CHANGE = [("concrete", ("Empty concrete", "الهيكل الأسود"), ("The structure as it is handed over.", "المساحة كما نستلمها.")), ("setout", ("Floor plan", "مخطط الأرضية"), ("The furniture plan, set out at full size on the slab.", "توزيع الأثاث مرسوم على الأرض بمقاساته الفعلية.")),
          ("model", ("Interior 3D model", "النموذج ثلاثي الأبعاد"), ("Windows, feature wall and joinery, modelled.", "النوافذ والجدار الرئيسي والأعمال الخشبية في النموذج.")), ("placed", ("Furniture placement", "توزيع الأثاث"), ("Scale and circulation are checked before style.", "نراجع المقاسات والممرات قبل اختيار الأسلوب.")),
          ("flat", ("Materials", "المواد"), ("Stone, wood and fabric go onto the model.", "نضيف الحجر والخشب والأقمشة إلى النموذج.")), ("evening", ("Lighting", "الإضاءة"), ("Each circuit is tested at night.", "نختبر توزيع الإضاءة في الليل.")),
          ("living", ("Final visualization", "الصورة النهائية"), ("The picture you approve, and the one we build to.", "الصورة التي تعتمدها وننفذ على أساسها."))]
WIPE_H = ("Compare any stage with the finished room", "قارن أي مرحلة بالنتيجة النهائية")
REAL_H = ("How a design becomes a room", "من التصميم إلى الواقع")
REAL = [("plan", ("Existing floor plan", "المخطط الحالي"), ("We measure the site and draw what is really there.", "نرفع مقاسات الموقع ونرسم الوضع الحالي.")), ("top", ("Furniture layout", "توزيع الأثاث"), ("Seating, doors and walkways settled in plan.", "نحدد أماكن الجلسات والأبواب والممرات على المخطط.")),
        ("placed", ("Interior 3D model", "نموذج ثلاثي الأبعاد للمساحة"), ("The same plan, standing up.", "المخطط نفسه بالأبعاد الثلاثية.")), ("living", ("Photorealistic visualization", "صور واقعية للتصميم"), ("Light and materials as they will look.", "الإضاءة والخامات بشكل قريب من الواقع.")),
        ("board", ("Approved material selection", "اعتماد المواد"), ("You sign off samples, not pictures of samples.", "تعتمد عينات فعلية، وليس صوراً فقط.")), ("shop", ("Furniture production", "تصنيع الأثاث"), ("Made to the approved drawings and checked against them.", "يُصنع ويُراجع حسب المخططات المعتمدة.")),
        ("living-up", ("Proposed installation outcome", "النتيجة المقترحة بعد التركيب"), ("The finished room, as proposed.", "الشكل المقترح للغرفة بعد التركيب."))]
MAKE_H = ("Made for the room, not for the catalogue", "أثاث يُصنع على مقاس مساحتك")
MAKE_P = ("Every piece follows an approved design and exact dimensions. One set of drawings keeps the stone, the wood and the fabric consistent across the whole home.",
          "كل قطعة تُصنع حسب تصميم معتمد ومقاسات دقيقة، حتى تتناسق الأحجار والأخشاب والأقمشة في المنزل كله.")
CARE = [(("Design consistency", "تناسق التصميم"), ("One drawing set for every piece.", "مخططات موحدة لكل القطع.")), (("Craftsmanship", "جودة الصنعة"), ("Joints, seams and edges are specified, not assumed.", "نحدد تفاصيل الوصلات والخياطة والحواف في المخططات.")),
        (("Material selection", "اختيار المواد"), ("Samples approved before production starts.", "تُعتمد العينات قبل بدء التصنيع.")), (("Quality control", "ضبط الجودة"), ("Checked against the drawings before shipping and again on site.", "نراجعها على المخططات قبل الشحن، ومرة أخرى في الموقع."))]
MAKE = [("sofa", ("Sofas and upholstered furniture", "الكنب والأثاث المنجّد")), ("bed", ("Beds and headboards", "الأسرّة وخلفيات السرير")), ("table", ("Dining tables and chairs", "طاولات الطعام والكراسي")), ("robe", ("Wardrobes and cabinetry", "خزائن الملابس والخزائن المدمجة")),
        ("tv", ("TV units", "مكتبات التلفزيون")), ("panel", ("Decorative wall panels", "تكسيات الجدران الديكورية")), ("door", ("Custom doors", "أبواب حسب الطلب")), ("pendant", ("Lighting and decorative accessories", "الإضاءة والإكسسوارات"))]
PIECE_H = ("Take it apart", "اكتشف تفاصيل القطعة")
PIECE_P = ("Turn the piece, pull it open and change its finish. The drawing beside it is the one a workshop needs.", "أدر القطعة وافتح أجزاءها وغيّر الخامة واللون. والمخطط بجانبها هو مخطط التصنيع.")
VIEW_H = ("Step inside", "ادخل الفيلا")
VIEW_P = ("The same villa in real time. Walk, look around, then change the style, the walls, the floor, the fabric and the time of day.", "تجوّل داخل الفيلا نفسها، وغيّر الأسلوب والجدران والأرضيات والأقمشة، وشاهدها في النهار والليل.")
PACK_H = ("Choose how far we go", "اختر الخدمة المناسبة لك")
PACK_P = ("Every project receives its own quotation after we see the plans. Nothing is priced from a list.", "نجهّز عرض سعر خاص بكل مشروع بعد الاطلاع على المخططات.")
PACKAGES = [
 ("design", ("Interior Design Only", "التصميم الداخلي فقط"), ("You have your own contractor and suppliers.", "مناسب إذا كان لديك مقاول وموردون."), [("Space planning", "توزيع المساحات"), ("Mood boards", "لوحات الأفكار"), ("Material selection", "اختيار المواد"), ("3D visualization", "صور ثلاثية الأبعاد"), ("Detailed drawings", "المخططات التنفيذية")]),
 ("furnish", ("Design & Furnishing", "التصميم والتأثيث"), ("You want the furniture made for the design.", "مناسب إذا كنت تريد أثاثاً يُصنع حسب التصميم."), [("Interior design", "التصميم الداخلي"), ("Custom furniture specification", "مواصفات الأثاث التفصيل"), ("Manufacturing coordination", "تنسيق التصنيع"), ("Procurement and delivery coordination", "تنسيق التوريد والتوصيل")]),
 ("complete", ("Complete Interior Solution", "التصميم والتنفيذ المتكامل"), ("You want the keys to a finished space.", "مناسب إذا كنت تريد استلام المساحة جاهزة."), [("Interior design", "التصميم الداخلي"), ("Custom furnishing", "أثاث حسب الطلب"), ("Manufacturing and logistics", "التصنيع والشحن"), ("Local execution and installation coordination", "تنسيق التنفيذ والتركيب في الكويت"), ("Project handover", "تسليم المشروع")]),
]
PACK_CTA = ("Get a personalised quotation", "اطلب عرض سعر خاص")
FAQ = [
 (("Do I need drawings before I write to you?", "هل أحتاج إلى مخططات قبل التواصل معكم؟"), ("No. If you have the architectural plans, upload them with the form. If not, we measure the site in Kuwait first.", "لا. إذا توفرت المخططات المعمارية فأرفقها مع النموذج، وإلا نبدأ برفع مقاسات الموقع في الكويت.")),
 (("Who makes the furniture?", "من يصنع الأثاث؟"), ("Selected manufacturing partners outside Kuwait, to drawings and samples you approve. The materials and the specification are written in your quotation.", "شركاء تصنيع مختارون خارج الكويت، حسب مخططات وعينات تعتمدها أنت. وتكون الخامات والمواصفات مكتوبة في عرض السعر.")),
 (("How long does it take?", "كم يستغرق المشروع؟"), ("It depends on the area, the pieces and shipping at the time. The programme is confirmed in each quotation, not promised on a web page.", "يعتمد على المساحة وعدد القطع وظروف الشحن وقتها. ونحدد المدة في عرض السعر.")),
 (("Who installs everything?", "من يتولى التركيب؟"), ("Qualified local subcontractors, coordinated by us against the same drawings.", "مقاولون محليون مؤهلون، ننسق عملهم على المخططات نفسها.")),
 (("Are the pictures completed projects?", "هل الصور لمشاريع منفذة؟"), ("No. They are concept visualisations made by BASE to show how we design. Completed interiors will be labelled as completed when clients agree to publish them.", "لا. هي تصورات تصميمية من إعداد BASE توضّح أسلوبنا في التصميم. وعند نشر مشاريع منفذة بموافقة أصحابها سنوضح أنها منفذة.")),
 (("Why are there no prices here?", "لماذا لا توجد أسعار؟"), ("A diwaniya and a full villa have nothing in common except the city. You receive a quotation for your own rooms.", "لأن كل مشروع يختلف في المساحة والخامات ونطاق العمل. أرسل التفاصيل ونجهّز لك عرض سعر خاص بمشروعك.")),
]
END_H = ("Show us the space", "شاركنا تفاصيل مشروعك")
END_P = ("Send the plans and a few pictures you like. We reply with questions, then with a quotation.", "أرسل المخططات وصور التصاميم التي تعجبك. نراجعها ونتواصل معك، ثم نجهّز عرض السعر.")

# concept pages: slug, name, kind, text, facts, pictures (file, caption, shape)
CONCEPTS = [
 {"slug": "courtyard-villa", "name": ("Courtyard villa", "فيلا الحديقة"), "pic": "living", "kind": ("Full villa interior", "تصميم داخلي متكامل لفيلا"), "text": ("Warm marble, walnut and bronze carried through seven rooms, from the pivot door to the dressing room.", "رخام دافئ وجوز وبرونز في سبع مساحات، من باب المدخل إلى غرفة الملابس."),
  "facts": [(("Type", "النوع"), ("Private villa, two floors", "فيلا خاصة من دورين")), (("Rooms shown", "المساحات المعروضة"), ("Hall, living, diwaniya, dining, kitchen, master suite", "المدخل والمعيشة والديوانية والطعام والمطبخ والجناح الرئيسي")), (("Materials", "المواد"), ("Veined marble, walnut, bronze, bouclé", "رخام معرّق وجوز وبرونز وبوكليه")), (("Status", "الحالة"), ("Concept", "تصوّر تصميمي"))],
  "pics": [("entrance", ("The entrance", "المدخل"), "full"), ("hall", ("Entrance hall", "صالة المدخل"), "wide"), ("coffee", ("Coffee service in the diwaniya", "ضيافة الديوانية"), "tall"), ("living-up", ("Living room from the garden side", "المعيشة من جهة الحديقة"), "full"), ("chair", ("Leather and oak armchairs", "كراسي جلد وبلوط"), "tall"), ("diwaniya", ("Diwaniya", "الديوانية"), "wide"), ("dining", ("Dining room", "غرفة الطعام"), "full"), ("kitchen", ("Kitchen", "المطبخ"), "wide"), ("shelf", ("Lit shelves beside the travertine wall", "رفوف مضاءة بجانب جدار الترافرتين"), "tall"), ("bedroom", ("Master bedroom", "غرفة النوم الرئيسية"), "full"), ("bed", ("Headboard wall", "جدار السرير"), "tall"), ("wardrobe", ("Walk-in wardrobe", "غرفة الملابس"), "wide")], "walk": True},
 {"slug": "city-apartment", "name": ("City apartment", "شقة المدينة"), "pic": "apartment", "kind": ("Apartment interior", "تصميم داخلي لشقة"), "text": ("One open room holds the kitchen, the table and the sofa, tied together by oak and travertine.", "مساحة مفتوحة تجمع المطبخ والطاولة والجلسة، يربطها البلوط والترافرتين."),
  "facts": [(("Type", "النوع"), ("Apartment, open living area", "شقة بمعيشة مفتوحة")), (("Materials", "المواد"), ("Oak floor, walnut fronts, travertine", "أرضية بلوط وواجهات جوز وترافرتين")), (("Status", "الحالة"), ("Concept", "تصوّر تصميمي"))], "pics": [("bath", ("Bathroom in the same palette", "حمام بالمواد نفسها"), "full"), ("style-minimal", ("The minimalist option", "الخيار البسيط"), "wide"), ("board", ("Material board", "لوحة المواد"), "tall")]},
 {"slug": "cafe-lounge", "name": ("Café lounge", "مقهى ولاونج"), "pic": "cafe", "kind": ("Commercial interior", "تصميم داخلي تجاري"), "text": ("A fluted walnut counter, leather banquettes and light that lands on the cup.", "كاونتر جوز مضلع وجلسات جلد وإضاءة موجهة على الفنجان."),
  "facts": [(("Type", "النوع"), ("Café and lounge", "مقهى ولاونج")), (("Materials", "المواد"), ("Walnut, lime plaster, leather, brass", "جوز وجص جيري وجلد ونحاس")), (("Status", "الحالة"), ("Concept", "تصوّر تصميمي"))], "pics": [("shop", ("Joinery in production", "النجارة أثناء التصنيع"), "wide"), ("pendant", ("Blown glass over the table", "زجاج منفوخ فوق الطاولة"), "tall")]},
 {"slug": "six-salons", "name": ("Six salons", "ستة صالونات"), "pic": "style-warm", "kind": ("Style study", "دراسة أساليب"), "text": ("The same 9 by 7 metre reception room, designed six times to help clients name what they like.", "صالة الاستقبال نفسها بمساحة 9 × 7 أمتار، بستة تصاميم تساعد العميل على تحديد ذوقه."),
  "facts": [(("Type", "النوع"), ("Reception room, 9 × 7 m", "صالة استقبال 9 × 7 م")), (("Styles", "الأساليب"), ("Six", "ستة")), (("Status", "الحالة"), ("Concept", "تصوّر تصميمي"))], "pics": [(f"style-{k}", n, s) for (k, n, *_), s in zip(STYLES, ("full", "wide", "tall", "full", "wide", "tall"))]},
]
