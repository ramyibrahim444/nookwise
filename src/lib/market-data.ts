import type { PricingOverrides } from "@/lib/pricing-config";
import type { Section } from "@/lib/nook-brands";

// Services marketplace: categories and services (admin-editable), accounts for
// homeowners and service providers, service requests (jobs) and two-way ratings.

export type Bi = [string, string];

export interface ServiceCat { id: string; name: Bi; desc: Bi; icon: string; order: number }
export interface Service {
  id: string; cat: string; name: Bi; desc: Bi; icon: string;
  /** Finishing-plan steps where this service is offered (PLAN ids). */
  steps: string[];
  /** Room-studio sections where this service is offered (paint, floor, furniture…). */
  sections: Section[];
  /** Places outside the plan and rooms: concept (design ideas) or rooms (the room studio header). */
  spots: ("concept" | "rooms")[];
  unit: PriceModel; active: boolean; order: number;
  /** Scope questions asked when a homeowner posts a request for this service. */
  questions: ScopeQ[];
}

/** One scope question in a service's request template. Select answers store the English option. */
export interface ScopeQ { id: string; label: Bi; type: "number" | "select" | "text" | "yesno"; unit?: Bi; options?: Bi[]; required: boolean }

export type PriceModel = "m2" | "point" | "day" | "visit" | "fixed" | "quote" | "item";
export const PRICE_MODELS: { id: PriceModel; label: Bi }[] = [
  { id: "m2", label: ["per m²", "للمتر المربع"] },
  { id: "point", label: ["per point", "للنقطة"] },
  { id: "day", label: ["per day", "لليوم"] },
  { id: "visit", label: ["per visit", "للزيارة"] },
  { id: "item", label: ["per item", "للقطعة"] },
  { id: "fixed", label: ["fixed price", "سعر ثابت"] },
  { id: "quote", label: ["on quotation", "حسب المعاينة"] },
];

export const PAYMENT_METHODS: { id: string; label: Bi }[] = [
  { id: "cash", label: ["Cash", "نقدًا"] },
  { id: "instapay", label: ["InstaPay", "إنستاباي"] },
  { id: "wallet", label: ["Mobile wallet", "محفظة إلكترونية"] },
  { id: "card", label: ["Card", "بطاقة"] },
  { id: "bank", label: ["Bank transfer", "تحويل بنكي"] },
  { id: "install", label: ["Instalments", "تقسيط"] },
];

export const GOVERNORATES: { id: string; name: Bi }[] = [
  ["cairo", "Cairo", "القاهرة"], ["giza", "Giza", "الجيزة"], ["alex", "Alexandria", "الإسكندرية"], ["qalyubia", "Qalyubia", "القليوبية"],
  ["sharqia", "Sharqia", "الشرقية"], ["dakahlia", "Dakahlia", "الدقهلية"], ["gharbia", "Gharbia", "الغربية"], ["monufia", "Monufia", "المنوفية"],
  ["beheira", "Beheira", "البحيرة"], ["kafr", "Kafr El Sheikh", "كفر الشيخ"], ["damietta", "Damietta", "دمياط"], ["portsaid", "Port Said", "بورسعيد"],
  ["ismailia", "Ismailia", "الإسماعيلية"], ["suez", "Suez", "السويس"], ["redsea", "Red Sea", "البحر الأحمر"], ["matrouh", "Matrouh", "مطروح"],
  ["ssinai", "South Sinai", "جنوب سيناء"], ["nsinai", "North Sinai", "شمال سيناء"], ["fayoum", "Fayoum", "الفيوم"], ["benisuef", "Beni Suef", "بني سويف"],
  ["minya", "Minya", "المنيا"], ["asyut", "Asyut", "أسيوط"], ["sohag", "Sohag", "سوهاج"], ["qena", "Qena", "قنا"],
  ["luxor", "Luxor", "الأقصر"], ["aswan", "Aswan", "أسوان"], ["newvalley", "New Valley", "الوادي الجديد"],
].map(([id, en, ar]) => ({ id, name: [en, ar] as Bi }));

export const DEFAULT_CATS: ServiceCat[] = [
  { id: "workers", name: ["Skilled trades", "الصنايعية والفنيين"], desc: ["Plumbers, electricians, painters, tilers and more, per job or per day.", "سباكين وكهربائية ونقاشين ومبلطين وغيرهم، بالمقطوعية أو باليومية."], icon: "hammer", order: 1 },
  { id: "engineers", name: ["Engineers & designers", "مهندسون ومصممون"], desc: ["Interior designers, site and MEP engineers, and engineering or design consultancy.", "مهندسو ديكور وإشراف وكهروميكانيك، واستشارات هندسية وتصميم."], icon: "ruler", order: 2 },
  { id: "offices", name: ["Design & consultancy offices", "مكاتب التصميم والاستشارات"], desc: ["Offices that design, advise, estimate costs and supervise your finishing.", "مكاتب تصمم وتقدم الاستشارات وتقدّر التكاليف وتشرف على التشطيب."], icon: "palette", order: 3 },
  { id: "contractors", name: ["Finishing offices", "مكاتب التشطيب"], desc: ["One contract for the whole finishing, or for chosen trades.", "عقد واحد للتشطيب كاملًا أو لبنود محددة."], icon: "hardhat", order: 4 },
  { id: "shops", name: ["Shops & suppliers", "المتاجر والموردون"], desc: ["Paint, tiles, sanitary ware, furniture, kitchens, appliances, elevators and outdoor.", "دهانات وسيراميك وأدوات صحية وأثاث ومطابخ وأجهزة ومصاعد ومستلزمات خارجية."], icon: "store", order: 5 },
];
/** Names used before the wording change (migrated when found unchanged). */
export const OLD_NAMES: Record<string, Bi> = {
  engineers: ["Design & engineering", "التصميم والهندسة"], contractors: ["Contractors", "المقاولون"],
  fullcontract: ["Full finishing contractor", "مقاول تشطيب متكامل"], trade: ["Trade contractor", "مقاول بنود"], designbuild: ["Design & build", "تصميم وتنفيذ"],
};

// ---------- request templates: scope questions per service ----------

const qn = (id: string, en: string, ar: string, unit?: Bi, required = false): ScopeQ => ({ id, label: [en, ar], type: "number", unit, required });
const qs = (id: string, en: string, ar: string, options: Bi[], required = false): ScopeQ => ({ id, label: [en, ar], type: "select", options, required });
const qy = (id: string, en: string, ar: string): ScopeQ => ({ id, label: [en, ar], type: "yesno", required: false });
const qt = (id: string, en: string, ar: string, required = false): ScopeQ => ({ id, label: [en, ar], type: "text", required });
const M2: Bi = ["m²", "م²"];
const M: Bi = ["m", "م"];
const SUPPLY: Bi[] = [["Me (homeowner)", "أنا (صاحب الوحدة)"], ["The provider", "مقدم الخدمة"], ["To discuss", "للنقاش"]];

const QUESTION_BANK: Record<string, ScopeQ[]> = {
  plumber: [qn("baths", "Bathrooms", "عدد الحمامات", undefined, true), qn("kitchens", "Kitchens", "عدد المطابخ"), qn("points", "Approx. water points", "عدد نقاط المياه تقريبًا"),
    qs("toilet", "Toilet type", "نوع القاعدة", [["Floor-standing", "أرضية"], ["Wall-hung", "معلقة"], ["Not decided", "لم أحدد"]]), qs("heater", "Water heater", "السخان", [["Electric", "كهربائي"], ["Gas", "غاز"], ["Solar", "شمسي"], ["None", "بدون"]]), qs("pipes", "Pipes and fittings supplied by", "المواسير والوصلات على", SUPPLY)],
  electrician: [qn("points", "Approx. points (sockets, switches, lights)", "عدد النقاط تقريبًا (برايز ومفاتيح وإضاءة)", undefined, true), qy("board", "New distribution board", "لوحة توزيع جديدة"), qn("ac", "AC circuits", "دوائر التكييف"), qy("low", "Data, TV and intercom cabling", "تمديدات داتا ودش وإنتركم")],
  painter: [qn("wall", "Wall and ceiling area", "مساحة الحوائط والأسقف", M2, true), qs("putty", "Putty coats", "سكاكين المعجون", [["2 coats", "سكينتين"], ["3 coats", "٣ سكاكين"], ["Provider advises", "حسب نصيحة المنفذ"]]),
    qs("type", "Finish", "نوع الدهان", [["Plastic matt", "بلاستيك مطفي"], ["Semi-gloss / washable", "نصف لامع / قابل للغسيل"], ["Special effects", "تأثيرات خاصة"]]), qs("brand", "Preferred brand", "الماركة المفضلة", [["Jotun", "جوتن"], ["GLC", "جي إل سي"], ["SCIB", "سكيب"], ["Sipes", "سايبس"], ["Any", "أي ماركة"]]), qy("ceil", "Ceilings included", "تشمل الأسقف")],
  tiler: [qn("area", "Area to tile", "مساحة التركيب", M2, true), qs("size", "Tile size", "مقاس البلاط", [["60 × 60", "٦٠ × ٦٠"], ["60 × 120", "٦٠ × ١٢٠"], ["30 × 60", "٣٠ × ٦٠"], ["Other", "أخرى"]]), qs("supply", "Tiles supplied by", "البلاط على", SUPPLY), qy("skirt", "Skirting included", "تشمل الوزرة"), qy("level", "Floor levelling needed", "يحتاج ضبط مستوى")],
  plasterer: [qn("area", "Wall area", "مساحة الحوائط", M2, true), qy("ceil", "Ceilings included", "تشمل الأسقف"), qy("mesh", "Mesh at joints and corners", "شبك عند الوصلات والزوايا")],
  mason: [qn("len", "New wall length", "طول المباني الجديدة", M), qn("open", "Openings to change", "فتحات للتعديل"), qy("demo", "Demolition needed", "يحتاج هدم")],
  carpenter: [qn("doors", "Doors", "عدد الأبواب"), qn("wardrobes", "Wardrobes", "عدد الدواليب"), qy("kitchen", "Kitchen units", "وحدات مطبخ"), qs("wood", "Material", "الخامة", [["Beech", "زان"], ["MDF", "MDF"], ["HDF", "HDF"], ["Provider advises", "حسب نصيحة المنفذ"]])],
  gypsum: [qn("area", "Ceiling area", "مساحة الأسقف", M2, true), qn("cornice", "Cornice length", "طول الكرانيش", M), qy("coves", "Lighting coves", "بيوت إضاءة")],
  aluminium: [qn("windows", "Windows", "عدد الشبابيك", undefined, true), qs("system", "System", "النظام", [["Sliding", "سحاب"], ["Hinged", "مفصلي"], ["Mixed", "مختلط"]]), qs("glass", "Glass", "الزجاج", [["Single", "مفرد"], ["Double", "مزدوج"]]), qy("shower", "Shower screens", "كبائن شاور")],
  marble: [qn("area", "Area", "المساحة", M2, true), qs("type", "Stone", "نوع الحجر", [["Egyptian marble", "رخام مصري"], ["Imported marble", "رخام مستورد"], ["Granite", "جرانيت"]]), qy("stairs", "Stairs or sills", "سلالم أو أعتاب")],
  waterproof: [qn("area", "Wet area (floors)", "مساحة الأماكن الرطبة", M2, true), qs("method", "Method", "الطريقة", [["Bitumen membrane", "لفائف بيتومين"], ["Cementitious", "عزل أسمنتي"], ["Provider advises", "حسب نصيحة المنفذ"]]), qy("flood", "48-hour flood test", "اختبار غمر ٤٨ ساعة")],
  ac: [qn("units", "AC units", "عدد الوحدات", undefined, true), qt("sizes", "Unit sizes (e.g. 1.5 HP, 2.25 HP)", "قدرات الوحدات (مثال ١٫٥ حصان)"), qn("copper", "Approx. copper pipe length", "طول النحاس تقريبًا", M), qs("supply", "Units supplied by", "الوحدات على", SUPPLY)],
  cleaning: [qn("size", "Apartment size", "مساحة الشقة", M2, true), qy("windows", "Windows and balconies", "الشبابيك والبلكونات")],
  interior: [qn("area", "Area to design", "المساحة المطلوب تصميمها", M2, true), qn("rooms", "Rooms", "عدد الغرف"), qs("deliver", "Deliverables", "المطلوب تسليمه", [["Concept and moodboard", "فكرة ولوحة إلهام"], ["3D renders", "صور ثلاثية الأبعاد"], ["Full drawings and BOQ", "رسومات تنفيذية وجدول كميات"]], true), qy("super", "Site supervision too", "مع الإشراف على التنفيذ")],
  supervisor: [qn("weeks", "Duration", "المدة", ["weeks", "أسابيع"], true), qn("visits", "Visits per week", "زيارات أسبوعيًا"), qy("reports", "Photo report after each visit", "تقرير مصور بعد كل زيارة")],
  mep: [qn("area", "Area", "المساحة", M2, true), qs("scope", "Scope", "النطاق", [["Electrical", "كهرباء"], ["Plumbing", "سباكة"], ["HVAC", "تكييف"], ["All", "الكل"]])],
  fullcontract: [qn("area", "Apartment area", "مساحة الشقة", M2, true), qy("design", "Design included", "يشمل التصميم"), qy("warranty", "Written warranty required", "مطلوب ضمان مكتوب")],
  designbuild: [qn("area", "Area", "المساحة", M2, true), qt("style", "Style you like", "الطابع المفضل")],
  trade: [qt("trades", "Which trades", "البنود المطلوبة", true), qn("area", "Area", "المساحة", M2)],
  paintshop: [qt("items", "Products and colours", "المنتجات والألوان", true), qn("litres", "Approx. litres", "اللترات تقريبًا"), qy("delivery", "Delivery to site", "توصيل للموقع")],
  tileshop: [qn("area", "Area", "المساحة", M2, true), qs("type", "Type", "النوع", [["Porcelain", "بورسلين"], ["Ceramic", "سيراميك"], ["Not decided", "لم أحدد"]]), qy("delivery", "Delivery to site", "توصيل للموقع")],
  sanitaryshop: [qt("items", "Items needed", "القطع المطلوبة", true), qt("brand", "Preferred brands", "الماركات المفضلة"), qy("delivery", "Delivery to site", "توصيل للموقع")],
  furniture: [qt("rooms", "Rooms to furnish", "الغرف المطلوب فرشها", true), qt("style", "Style", "الطابع"), qy("assembly", "Delivery and assembly", "توصيل وتركيب")],
  kitchens: [qn("len", "Kitchen length", "طول المطبخ", M, true), qs("shape", "Shape", "الشكل", [["Straight", "مستقيم"], ["L-shape", "حرف L"], ["U-shape", "حرف U"], ["With island", "بجزيرة"]]),
    qs("top", "Worktop", "سطح العمل", [["Granite", "جرانيت"], ["Marble", "رخام"], ["Quartz", "كوارتز"], ["HPL", "HPL"]]), qy("appl", "Built-in appliances included", "تشمل الأجهزة المدمجة")],
  appliances: [qt("items", "Appliances needed", "الأجهزة المطلوبة", true), qt("brand", "Preferred brands", "الماركات المفضلة"), qy("install", "Installation", "التركيب")],
  lighting: [qn("points", "Light points", "عدد نقاط الإضاءة"), qs("type", "Type", "النوع", [["Spotlights", "سبوتات"], ["Chandeliers", "نجف"], ["LED strips", "شرائط ليد"], ["Mix", "مزيج"]])],
  materials: [qt("items", "Materials and quantities", "المواد والكميات", true), qy("delivery", "Delivery to site", "توصيل للموقع")],
  engconsult: [qs("topic", "Topic", "الموضوع", [["Structure & loads", "الإنشاء والأحمال"], ["Waterproofing", "العزل"], ["Electrical & plumbing", "الكهرباء والسباكة"], ["Contract review", "مراجعة العقد"], ["Other", "أخرى"]], true), qn("visits", "Site visits needed", "عدد الزيارات المطلوبة")],
  designconsult: [qn("rooms", "Rooms to discuss", "عدد الغرف"), qs("mode", "Session", "الجلسة", [["At my home", "في الموقع"], ["Online", "أونلاين"], ["At the office", "في المكتب"]], true)],
  inspection: [qn("area", "Unit area", "مساحة الوحدة", M2, true), qy("report", "Written report with photos", "تقرير مكتوب بالصور")],
  designoffice: [qn("area", "Area to design", "المساحة المطلوب تصميمها", M2, true), qs("deliver", "Deliverables", "المطلوب تسليمه", [["Concept and 3D", "فكرة وصور ثلاثية الأبعاد"], ["Full drawings and BOQ", "رسومات تنفيذية وجدول كميات"], ["Design + supervision", "تصميم وإشراف"]], true)],
  costconsult: [qn("area", "Area", "المساحة", M2, true), qy("tender", "Compare finishing offices' offers", "مقارنة عروض المنفذين")],
  landscape: [qn("area", "Garden area", "مساحة الحديقة", M2, true), qs("lawn", "Lawn", "النجيل", [["Natural", "طبيعي"], ["Artificial", "صناعي"], ["No lawn", "بدون"]]), qy("irrigation", "Irrigation system", "نظام ري")],
  stairs: [qn("flights", "Flights of stairs", "عدد القلبات", undefined, true), qs("material", "Material", "الخامة", [["Marble", "رخام"], ["Granite", "جرانيت"], ["Wood", "خشب"], ["Steel & glass", "حديد وزجاج"]]), qs("railing", "Railing", "الدرابزين", [["Glass", "زجاج"], ["Wrought iron", "حديد مشغول"], ["Wood", "خشب"], ["Stainless steel", "ستانلس"]])],
  elevators: [qn("floors", "Floors served", "عدد الأدوار", undefined, true), qs("type", "Type", "النوع", [["Hydraulic", "هيدروليك"], ["Traction (machine-room-less)", "جر بدون غرفة ماكينات"], ["Provider advises", "حسب نصيحة المورد"]]), qs("cabin", "Cabin finish", "تشطيب الكابينة", [["Stainless steel", "ستانلس"], ["Glass", "زجاج"], ["Wood panels", "خشب"]])],
  outdoorshop: [qt("items", "Items needed", "القطع المطلوبة", true), qy("assembly", "Delivery and assembly", "توصيل وتركيب")],
};
export const GENERIC_QUESTIONS: ScopeQ[] = [qt("qty", "Quantity or size", "الكمية أو المساحة", true), qt("notes", "Anything the provider should know", "أي معلومات يحتاجها مقدم الخدمة")];
export function questionsFor(serviceId: string): ScopeQ[] {
  return (QUESTION_BANK[serviceId] ?? GENERIC_QUESTIONS).map((q) => ({ ...q }));
}

const S = (id: string, cat: string, en: string, ar: string, dEn: string, dAr: string, icon: string, steps: string[], sections: Section[], unit: PriceModel, spots: ("concept" | "rooms")[] = []): Service =>
  ({ id, cat, name: [en, ar], desc: [dEn, dAr], icon, steps, sections, spots, unit, active: true, order: 0, questions: questionsFor(id) });

export const DEFAULT_SERVICES: Service[] = [
  S("plumber", "workers", "Plumber", "سباك", "Water and drain first fix, fixtures and leaks.", "تأسيس المياه والصرف وتركيب الأدوات وإصلاح التسريب.", "droplets", ["p3", "p13"], ["sanitary"], "point"),
  S("electrician", "workers", "Electrician", "كهربائي", "Wiring, boards, sockets and lighting.", "التأسيس واللوحات والبرايز والإضاءة.", "zap", ["p2", "p12"], ["lighting"], "point"),
  S("painter", "workers", "Painter", "نقاش", "Putty, sealer and final paint coats.", "معجون وسيلر وأوجه الدهان النهائية.", "paintbrush", ["p8", "p11"], ["paint"], "m2"),
  S("tiler", "workers", "Tiler (ceramic & porcelain)", "مبلط سيراميك وبورسلين", "Floor and wall tiling with levelling.", "تركيب أرضيات وحوائط مع ضبط الميول والمستوى.", "grid", ["p9"], ["floor", "wallTile"], "m2"),
  S("plasterer", "workers", "Plasterer", "محارجي", "Wall and ceiling plaster on brick.", "محارة الحوائط والأسقف على الطوب.", "layers", ["p5"], [], "m2"),
  S("mason", "workers", "Mason", "بنّاء", "Partitions, openings and building changes.", "المباني والتعديلات والفتحات.", "brick", ["p1b"], [], "m2"),
  S("carpenter", "workers", "Carpenter", "نجار", "Door frames, doors, wardrobes and custom joinery.", "حلوق وأبواب ودواليب وأعمال خشب حسب الطلب.", "axe", ["p4", "p10"], ["furniture", "kitchen"], "item"),
  S("gypsum", "workers", "Gypsum board installer", "فني جبس بورد", "False ceilings, cornices and lighting coves.", "أسقف معلقة وكرانيش وبيوت إضاءة.", "square", ["p7"], [], "m2"),
  S("aluminium", "workers", "Aluminium & windows", "فني ألوميتال", "Windows, sliding doors and shower screens.", "شبابيك وأبواب سحاب وكبائن شاور.", "app-window", ["p10"], [], "m2"),
  S("marble", "workers", "Marble & granite installer", "فني رخام وجرانيت", "Marble floors, stairs, sills and countertops.", "أرضيات رخام وسلالم وأعتاب ورخام مطابخ.", "gem", ["p9", "p13"], ["floor"], "m2"),
  S("waterproof", "workers", "Waterproofing", "فني عزل", "Bitumen or cement waterproofing with flood test.", "عزل بيتوميني أو أسمنتي مع اختبار الغمر.", "umbrella", ["p6"], [], "m2"),
  S("ac", "workers", "AC technician", "فني تكييف", "Copper piping, drains and unit installation.", "تأسيس النحاس والصرف وتركيب الوحدات.", "snowflake", ["p2", "p12"], ["appliance"], "item"),
  S("cleaning", "workers", "Post-finishing cleaning", "تنظيف بعد التشطيب", "Deep clean before move-in.", "تنظيف عميق قبل السكن.", "sparkles", ["p14"], [], "fixed"),
  S("interior", "engineers", "Interior designer", "مهندس ديكور", "Concept, layouts, 3D renders and material boards.", "تصميم وتوزيع وصور ثلاثية الأبعاد ولوحات خامات.", "palette", ["p1"], ["furniture"], "m2", ["concept", "rooms"]),
  S("supervisor", "engineers", "Site supervision engineer", "مهندس إشراف", "Checks each stage, quantities and quality on site.", "يتابع كل مرحلة والكميات والجودة في الموقع.", "clipboard-check", ["p1", "p5", "p6", "p9", "p14"], [], "visit", ["rooms"]),
  S("mep", "engineers", "MEP engineer", "مهندس كهروميكانيك", "Electrical loads, plumbing and AC design.", "تصميم الأحمال الكهربائية والسباكة والتكييف.", "cpu", ["p2", "p3"], [], "fixed"),
  S("engconsult", "engineers", "Engineering consultancy", "استشارات هندسية", "Independent advice on loads, waterproofing, MEP and contracts.", "استشارة مستقلة في الأحمال والعزل والكهروميكانيك والعقود.", "clipboard-check", ["p1", "p2", "p3", "p6"], [], "visit", ["rooms"]),
  S("designconsult", "engineers", "Design consultancy", "استشارات تصميم", "A session on layout, colours, materials and lighting.", "جلسة حول التوزيع والألوان والخامات والإضاءة.", "palette", ["p1"], ["furniture"], "visit", ["concept", "rooms"]),
  S("inspection", "engineers", "Handover inspection & snagging", "فحص واستلام الوحدة", "Checks the unit at handover and lists defects to fix.", "يفحص الوحدة عند الاستلام ويحصر العيوب المطلوب إصلاحها.", "list-checks", ["p1", "p14"], [], "fixed"),
  S("designoffice", "offices", "Design & consultancy office", "مكتب تصميم واستشارات", "Full design, drawings, BOQ and optional supervision by an office.", "تصميم كامل ورسومات وجداول كميات وإشراف اختياري من مكتب.", "palette", ["p1"], ["furniture"], "m2", ["concept", "rooms"]),
  S("costconsult", "offices", "Cost & BOQ consultancy", "استشارات التكاليف وجداول الكميات", "Bills of quantities, tender comparison and cost control.", "جداول كميات ومقارنة العروض ومتابعة التكاليف.", "list-checks", ["p1"], [], "fixed"),
  S("fullcontract", "contractors", "Full finishing office", "مكتب تشطيب متكامل", "All trades under one contract, with a schedule.", "كل البنود بعقد واحد وجدول زمني.", "hardhat", ["p1", "p1b", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9", "p10", "p11", "p12", "p13", "p14"], [], "m2", ["rooms"]),
  S("designbuild", "contractors", "Design & build office", "مكتب تصميم وتنفيذ", "Designer and finishing team in one office.", "مصمم وفريق تشطيب في مكتب واحد.", "house", ["p1"], [], "m2", ["concept"]),
  S("trade", "contractors", "Finishing office for chosen trades", "مكتب تشطيب لبنود محددة", "Contracts for chosen trades: plaster, tiles or paint.", "يتعاقد على بنود محددة: محارة أو سيراميك أو دهانات.", "list-checks", ["p5", "p9", "p11"], [], "m2"),
  S("landscape", "workers", "Landscaping & gardens", "تنسيق حدائق", "Lawn, planting, irrigation, paving and garden lighting.", "نجيل وزراعة وري وممرات وإضاءة حدائق.", "sparkles", ["p14"], ["outdoor"], "m2", ["rooms"]),
  S("stairs", "workers", "Stairs & railings", "سلالم ودرابزين", "Marble, wood or steel stairs and glass or metal railings.", "سلالم رخام أو خشب أو حديد ودرابزين زجاج أو معدن.", "layers", ["p9", "p10"], ["stairs"], "item"),
  S("paintshop", "shops", "Paint shop", "محل دهانات", "Jotun, GLC, SCIB, Sipes and tinting.", "جوتن وجي إل سي وسكيب وسايبس مع تركيب الألوان.", "paint-bucket", ["p8", "p11"], ["paint"], "item"),
  S("tileshop", "shops", "Tiles & ceramics showroom", "معرض سيراميك وبورسلين", "Floor and wall tiles, porcelain and marble-look.", "سيراميك وبورسلين للأرضيات والحوائط.", "grid", ["p9"], ["floor", "wallTile"], "m2"),
  S("sanitaryshop", "shops", "Sanitary ware showroom", "معرض أدوات صحية", "Toilets, basins, mixers and showers.", "قواعد وأحواض وخلاطات وشاور.", "bath", ["p13"], ["sanitary"], "item"),
  S("furniture", "shops", "Furniture store", "معرض أثاث", "Living, bedroom and dining furniture, carpets.", "أثاث معيشة ونوم وسفرة وسجاد.", "sofa", ["p14"], ["furniture", "carpet"], "item"),
  S("kitchens", "shops", "Kitchen company", "شركة مطابخ", "Kitchen units, worktops and installation.", "وحدات مطبخ ورخامات وتركيب.", "chef-hat", ["p13"], ["kitchen"], "item"),
  S("appliances", "shops", "Home appliances", "أجهزة منزلية", "Cookers, fridges, washers, heaters and AC units.", "بوتاجازات وثلاجات وغسالات وسخانات وتكييفات.", "refrigerator", ["p13", "p14"], ["appliance"], "item"),
  S("lighting", "shops", "Lighting store", "محل إضاءة", "Spotlights, chandeliers, LED strips and switches.", "سبوتات ونجف وشرائط ليد ومفاتيح.", "lamp", ["p12"], ["lighting"], "item"),
  S("materials", "shops", "Building materials supplier", "مورد مواد بناء", "Cement, sand, bricks, insulation and pipes.", "أسمنت ورمل وطوب وعوازل ومواسير.", "boxes", ["p1b", "p5", "p6"], [], "item"),
  S("elevators", "shops", "Home elevators", "مصاعد منزلية", "Private lifts for villas and duplexes: supply, install and maintain.", "مصاعد خاصة للفيلات والدوبلكس: توريد وتركيب وصيانة.", "boxes", ["p2", "p14"], ["elevator"], "item", ["rooms"]),
  S("outdoorshop", "shops", "Garden & outdoor furniture", "أثاث ومستلزمات الحدائق", "Outdoor seating, pergolas, planters, artificial grass and lights.", "جلسات خارجية وبرجولات وأحواض زرع ونجيل صناعي وإضاءة.", "sofa", ["p14"], ["outdoor"], "item"),
].map((s, i) => ({ ...s, order: i + 1 }));

// ---------- accounts ----------

export type Role = "customer" | "provider";

export interface GalleryItem { id: string; src: string; caption: string }
export interface Bundle { id: string; name: string; services: string[]; price: number | null; note: string }

export interface ProviderInfo {
  business: string;
  /** Category id: workers, engineers, contractors, shops. */
  kind: string;
  core: string;
  extra: string[];
  areas: string[];
  address: string;
  pricing: { model: PriceModel; from: number | null; to: number | null; note: string };
  payments: string[];
  years: number;
  team: number;
  about: string;
  license: string;
  whatsapp: string;
  website: string;
  gallery: GalleryItem[];
  bundles: Bundle[];
  available: boolean;
  /** Working hours, site-visit slots, capacity and time off. */
  availability?: Availability;
  /** Public busy calendar (dates and visit times only, no customer details), kept up to date by the provider's own sessions. */
  busy?: Busy[];
  /** Set by an admin after checking ID or commercial register. */
  verified: boolean;
  featured: boolean;
}

export interface Account {
  id: string;
  role: Role;
  name: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  createdAt: string;
  /** SHA-256 of salt + password (device-only accounts). */
  pass?: string;
  salt?: string;
  contactPref: "phone" | "whatsapp" | "email";
  home?: { type: "apartment" | "villa" | "duplex" | "studio"; size: number | null; stage: "core" | "semi" | "renovation"; moveIn: string };
  provider?: ProviderInfo;
  /** How this member wants to be told about requests, offers, messages and updates. */
  notify?: NotifyPrefs;
  /** Admin can suspend: hidden from search, cannot receive requests. */
  suspended?: boolean;
  /** Seeded example listing, not a real business. */
  sample?: boolean;
}

export type JobStatus = "requested" | "quoted" | "accepted" | "in_progress" | "completed" | "declined" | "cancelled";
export const STATUS_TX: Record<JobStatus, Bi> = {
  requested: ["Requested", "تم الطلب"], quoted: ["Quote sent", "تم إرسال عرض سعر"], accepted: ["Accepted", "مقبول"], in_progress: ["In progress", "قيد التنفيذ"],
  completed: ["Completed", "مكتمل"], declined: ["Declined", "مرفوض"], cancelled: ["Cancelled", "ملغي"],
};
export const OPEN_STATUSES: JobStatus[] = ["requested", "quoted", "accepted", "in_progress"];

export interface Job {
  id: string;
  customerId: string | null;
  guest?: { name: string; phone: string; email: string };
  providerId: string;
  serviceId: string;
  stepId: string;
  bundleId: string;
  details: string;
  area: string;
  startBy: string;
  budget: string;
  rooms: string;
  status: JobStatus;
  quote?: Quote;
  /** Work dates once a quote or offer is accepted. */
  schedule?: { start: string; days: number };
  /** Site visit booked from the provider's free slots. */
  visit?: Visit;
  /** Set when the job came from an accepted offer on an open request. */
  requestId?: string;
  offerId?: string;
  /** Messages between the homeowner and the provider; all contact goes through the portal. */
  thread?: Message[];
  history: { status: JobStatus; at: string; by: string }[];
  createdAt: string;
}

export interface Message { from: string; text: string; at: string }

export interface Visit { date: string; from: string; to: string; status: "requested" | "proposed" | "confirmed" | "declined" | "done"; note?: string }

// ---------- availability ----------

export interface DayHours { on: boolean; from: string; to: string }
export interface Availability {
  /** Index 0 = Sunday … 6 = Saturday. */
  week: DayHours[];
  slotMins: number;
  bufferMins: number;
  noticeHours: number;
  horizonDays: number;
  /** Jobs the team can run on the same day (crews). */
  capacity: number;
  blocked: { id: string; from: string; to: string; note: string }[];
  extra: { id: string; date: string; from: string; to: string }[];
  /** Site visits are confirmed straight away instead of waiting for approval. */
  instant: boolean;
  visits: boolean;
  visitFee: number | null;
}
export interface Busy { ref: string; date: string; kind: "work" | "visit"; from?: string; to?: string }

/** Egypt default: Saturday–Thursday 9:00–17:00, Friday off. */
export const DEFAULT_AVAILABILITY: Availability = {
  week: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ on: d !== 5, from: "09:00", to: "17:00" })),
  slotMins: 60, bufferMins: 30, noticeHours: 24, horizonDays: 60, capacity: 1, blocked: [], extra: [], instant: false, visits: true, visitFee: null,
};

// ---------- quotations, open requests and offers ----------

export interface QuoteLine { id: string; text: string; qty: number; unit: string; price: number; kind: "labour" | "material" | "other" }
export interface Milestone { label: string; pct: number }
export interface Quote {
  lines: QuoteLine[];
  discount: number;
  /** included: prices already include 14% VAT; added: VAT is added on top; exempt: provider not VAT-registered. */
  vat: "included" | "added" | "exempt";
  materials: "included" | "excluded" | "partial";
  start: string;
  days: number;
  visitFirst: boolean;
  milestones: Milestone[];
  warrantyMonths: number;
  validUntil: string;
  note: string;
  exclusions: string;
  /** Grand total payable, VAT included (kept for sorting and old screens). */
  amount: number;
}

export type RequestStatus = "open" | "awarded" | "cancelled";
export interface OpenRequest {
  id: string;
  customerId: string;
  title: string;
  serviceId: string;
  stepId: string;
  details: string;
  answers: Record<string, string>;
  sizeM2: number | null;
  rooms: string;
  level: "economy" | "standard" | "premium";
  materials: "customer" | "provider" | "discuss";
  property: { type: "apartment" | "villa" | "duplex" | "studio"; stage: "core" | "semi" | "renovation"; floor: number | null; elevator: boolean };
  area: string;
  city: string;
  dates: { start: string; end: string; flex: "exact" | "3d" | "1w" | "flexible"; time: "any" | "morning" | "afternoon" | "evening" };
  visitNeeded: boolean;
  budget: { min: number | null; max: number | null };
  payment: string;
  photos: string[];
  /** Deadline for new offers (ISO date-time). */
  closesAt: string;
  maxOffers: number;
  verifiedOnly: boolean;
  status: RequestStatus;
  awardedOfferId?: string;
  jobId?: string;
  createdAt: string;
  updatedAt: string;
}

export type OfferStatus = "submitted" | "shortlisted" | "accepted" | "declined" | "withdrawn";
export interface Offer {
  id: string;
  requestId: string;
  providerId: string;
  customerId: string;
  quote: Quote;
  galleryIds: string[];
  status: OfferStatus;
  /** Questions and answers between the homeowner and this provider before hiring. */
  thread: { from: string; text: string; at: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface QuoteTemplate {
  id: string;
  providerId: string;
  name: string;
  serviceId: string;
  lines: QuoteLine[];
  vat: Quote["vat"];
  materials: Quote["materials"];
  milestones: Milestone[];
  warrantyMonths: number;
  validDays: number;
  note: string;
  exclusions: string;
}

export type RatingDir = "c2p" | "p2c";
export interface Rating {
  id: string;
  jobId: string;
  from: string;
  to: string;
  dir: RatingDir;
  stars: number;
  aspects: Record<string, number>;
  comment: string;
  reply: string;
  createdAt: string;
  hidden?: boolean;
}

export const ASPECTS: Record<RatingDir, { id: string; label: Bi }[]> = {
  c2p: [
    { id: "quality", label: ["Quality of work", "جودة الشغل"] },
    { id: "time", label: ["On time", "الالتزام بالمواعيد"] },
    { id: "value", label: ["Value for money", "السعر مقابل الجودة"] },
    { id: "comms", label: ["Communication", "التواصل"] },
    { id: "clean", label: ["Tidy site", "نظافة الموقع"] },
  ],
  p2c: [
    { id: "clarity", label: ["Clear requirements", "وضوح المطلوب"] },
    { id: "payment", label: ["Pays on time", "الالتزام بالدفع"] },
    { id: "respect", label: ["Respect & cooperation", "الاحترام والتعاون"] },
  ],
};

export interface MarketData {
  version: number;
  cats: ServiceCat[];
  services: Service[];
  accounts: Account[];
  jobs: Job[];
  ratings: Rating[];
  requests: OpenRequest[];
  offers: Offer[];
  templates: QuoteTemplate[];
  notifications: AppNotification[];
  /** Merchants and products added by admins or shops (on top of the built-in catalogue). */
  merchants: Merchant[];
  products: Product[];
  settings: SiteSettings;
}

// ---------- notifications ----------

export type NotifyChannel = "email" | "whatsapp" | "sms";
export const CHANNELS: NotifyChannel[] = ["email", "whatsapp", "sms"];
export interface NotifyPrefs { email: boolean; whatsapp: boolean; sms: boolean; events: Record<string, boolean>; requestAlerts: boolean }
export const DEFAULT_PREFS: NotifyPrefs = { email: true, whatsapp: false, sms: false, events: {}, requestAlerts: true };
export type ChannelStatus = "pending" | "sent" | "simulated" | "failed" | "off";
export interface AppNotification {
  id: string;
  to: string;
  from: string | null;
  event: string;
  title: Bi;
  body: Bi;
  link: { tab: string; requestId?: string };
  /** The record this is about (checked by the server before sending email, WhatsApp or SMS). */
  ref?: { kind: "job" | "offer" | "request" | "rating"; id: string };
  at: string;
  read: boolean;
  channels: Partial<Record<NotifyChannel, ChannelStatus>>;
}

/** Event groups members can switch on or off. */
export const EVENT_GROUPS: { id: string; label: Bi; events: string[] }[] = [
  { id: "requests", label: ["New requests and visits", "الطلبات والمعاينات الجديدة"], events: ["request_new", "visit_requested", "visit_proposed", "visit_confirmed", "visit_declined", "open_request_match"] },
  { id: "offers", label: ["Quotes and offers", "عروض الأسعار"], events: ["quote_sent", "quote_accepted", "offer_new", "offer_updated", "offer_shortlisted", "offer_declined", "offer_accepted"] },
  { id: "messages", label: ["Messages", "الرسائل"], events: ["message_new"] },
  { id: "status", label: ["Job updates", "تحديثات الأعمال"], events: ["job_started", "job_completed", "job_cancelled", "job_declined"] },
  { id: "reviews", label: ["Reviews", "التقييمات"], events: ["rating_new", "rating_reply"] },
];

/** Message text per event; {placeholders} are filled when sent. Admins can edit these. */
export const DEFAULT_TEMPLATES: Record<string, { title: Bi; body: Bi }> = {
  request_new: { title: ["New request from {from}", "طلب جديد من {from}"], body: ["{from} asked for a quote: {service}.", "طلب {from} عرض سعر: {service}."] },
  visit_requested: { title: ["Site visit requested", "طلب معاينة"], body: ["{from} booked a visit on {date} at {time}. Please confirm.", "حجز {from} معاينة يوم {date} الساعة {time}. يرجى التأكيد."] },
  visit_proposed: { title: ["New visit time proposed", "موعد معاينة جديد مقترح"], body: ["{from} proposed {date} at {time}.", "اقترح {from} يوم {date} الساعة {time}."] },
  visit_confirmed: { title: ["Visit confirmed", "تم تأكيد المعاينة"], body: ["Your visit on {date} at {time} is confirmed.", "تم تأكيد المعاينة يوم {date} الساعة {time}."] },
  visit_declined: { title: ["Visit declined", "تم رفض المعاينة"], body: ["{from} declined the visit on {date}.", "رفض {from} المعاينة يوم {date}."] },
  quote_sent: { title: ["Quote received", "وصل عرض سعر"], body: ["{from} sent a quote of {amount} for {service}.", "أرسل {from} عرض سعر بقيمة {amount} لـ{service}."] },
  quote_accepted: { title: ["Quote accepted", "تم قبول عرضك"], body: ["{from} accepted your quote for {service}.", "قبل {from} عرضك لـ{service}."] },
  job_started: { title: ["Work started", "بدأ العمل"], body: ["{from} started work on {service}.", "بدأ {from} العمل في {service}."] },
  job_completed: { title: ["Job completed", "تم إنجاز العمل"], body: ["{service} is marked completed. Please rate {from}.", "تم إنجاز {service}. يرجى تقييم {from}."] },
  job_cancelled: { title: ["Job cancelled", "تم إلغاء العمل"], body: ["{from} cancelled {service}.", "ألغى {from} {service}."] },
  job_declined: { title: ["Request declined", "تم الاعتذار عن الطلب"], body: ["{from} can't take {service}.", "اعتذر {from} عن {service}."] },
  open_request_match: { title: ["New open request: {title}", "طلب مفتوح جديد: {title}"], body: ["A homeowner in {area} needs {service}, starting {date}. Offers close {closes}.", "صاحب وحدة في {area} يحتاج {service} بدءًا من {date}. تغلق العروض {closes}."] },
  offer_new: { title: ["New offer on “{title}”", "عرض جديد على «{title}»"], body: ["{from} offered {amount}.", "قدّم {from} عرضًا بقيمة {amount}."] },
  offer_updated: { title: ["Offer updated on “{title}”", "تحديث عرض على «{title}»"], body: ["{from} updated the offer to {amount}.", "حدّث {from} عرضه إلى {amount}."] },
  offer_shortlisted: { title: ["You're shortlisted", "أنت في القائمة المختصرة"], body: ["Your offer on “{title}” was shortlisted.", "تمت إضافة عرضك على «{title}» للقائمة المختصرة."] },
  offer_declined: { title: ["Offer not selected", "لم يتم اختيار العرض"], body: ["Your offer on “{title}” wasn't selected this time.", "لم يتم اختيار عرضك على «{title}» هذه المرة."] },
  offer_accepted: { title: ["You're hired!", "تم اختيارك!"], body: ["{from} hired you for “{title}”, starting {date}.", "اختارك {from} لـ«{title}» بدءًا من {date}."] },
  message_new: { title: ["New message from {from}", "رسالة جديدة من {from}"], body: ["“{text}”", "«{text}»"] },
  rating_new: { title: ["New review", "تقييم جديد"], body: ["{from} rated you {stars}★.", "قيّمك {from} بـ{stars}★."] },
  rating_reply: { title: ["Reply to your review", "رد على تقييمك"], body: ["{from} replied to your review.", "رد {from} على تقييمك."] },
};

/** Fill {placeholders}; a value can differ per language ([English, Arabic]). */
export function fillTemplate(t: Bi, vars: Record<string, string | number | Bi>): Bi {
  const f = (x: string, i: 0 | 1) => x.replace(/\{(\w+)\}/g, (_, k: string) => { const v = vars[k]; return v === undefined ? "" : Array.isArray(v) ? v[i] : String(v); });
  return [f(t[0], 0), f(t[1], 1)];
}

// ---------- catalogue additions and site settings ----------

export interface Merchant { id: string; name: Bi; sections: string[]; note: Bi; website?: string }
export interface Product {
  id: string;
  merchant: string;
  /** A furniture/appliance kind from the room catalogue, or "surface:wall" | "surface:floor" | "surface:tile". */
  kind: string;
  variant?: string;
  dims?: { w: number; d: number; h: number };
  name: Bi;
  code?: string;
  color: string;
  colorName?: Bi;
  tone?: string;
  price: [number, number] | null;
  unit: Bi;
  image?: string;
  /** For surfaces: look, real tile size and whether it suits wet rooms. */
  finish?: { tex: string; sizeCm?: [number, number]; wet?: boolean };
  /** Shop account that listed it (shops manage their own products). */
  owner?: string;
}

export interface UnitDefaults { bedrooms: number; bathrooms: number; levels: number; garden: boolean; roof: boolean; stairs: boolean; elevator: boolean; maid: boolean; laundry: boolean; dressing: boolean; balconies: number }
export interface SiteSettings {
  home: { order: string[]; hidden: string[] };
  navHidden: string[];
  channels: Record<NotifyChannel, boolean>;
  templates: Record<string, { title: Bi; body: Bi }>;
  unitDefaults: Record<string, UnitDefaults>;
  hiddenProducts: string[];
  /** Show the demo providers, homeowners and requests (turn off before going live). */
  demo: boolean;
  /** Site-wide changes to the costing constants (admin). */
  pricing?: PricingOverrides;
}
export const HOME_SECTIONS: { id: string; label: Bi }[] = [
  { id: "stages", label: ["Finishing stages ribbon", "شريط مراحل التشطيب"] }, { id: "quick", label: ["Quick start", "ابدأ بسرعة"] },
  { id: "benefits", label: ["Benefits", "المزايا"] }, { id: "services", label: ["Services marketplace", "سوق الخدمات"] },
  { id: "howPortal", label: ["How the portal works", "كيف تعمل المنصة"] }, { id: "showcase", label: ["Feature showcase", "عرض المزايا"] },
  { id: "how", label: ["How it works (4 steps)", "كيف يعمل (٤ خطوات)"] }, { id: "styles", label: ["Style gallery", "معرض الأنماط"] },
  { id: "brands", label: ["Local brands", "الماركات المحلية"] }, { id: "cta", label: ["Closing call to action", "الدعوة الختامية"] },
];
export const DEFAULT_SETTINGS: SiteSettings = {
  home: { order: HOME_SECTIONS.map((h) => h.id), hidden: [] },
  navHidden: [],
  channels: { email: true, whatsapp: true, sms: true },
  templates: {},
  unitDefaults: {},
  hiddenProducts: [],
  demo: true,
};

// ---------- sample artwork (SVG, no network) ----------

const PALETTES = [
  ["#efe6da", "#c9a77c", "#9a5b3c"], ["#dfe6e1", "#d8c6a8", "#3f7a74"], ["#efd9c4", "#b5603e", "#5d6b3a"],
  ["#d4d2cd", "#8d8a84", "#2f2f2f"], ["#f4efe6", "#e2d5c0", "#7c5c8a"], ["#e7eef3", "#a9b8c6", "#2f5d7c"],
];

/** A small interior illustration for sample galleries. */
export function sampleArt(seed: number, kind: string): string {
  const [wall, floor, acc] = PALETTES[seed % PALETTES.length];
  const motif: Record<string, string> = {
    tiles: Array.from({ length: 8 }, (_, i) => `<path d="M${i * 50} 300 L${i * 50 - 60} 400" stroke="#fff" stroke-opacity=".5"/>`).join("") + `<path d="M0 330 H400 M0 365 H400" stroke="#fff" stroke-opacity=".5"/>`,
    sofa: `<rect x="90" y="230" width="220" height="60" rx="14" fill="${acc}"/><rect x="80" y="210" width="240" height="40" rx="14" fill="${acc}" opacity=".85"/><rect x="150" y="300" width="100" height="14" rx="4" fill="#6b4b33"/>`,
    kitchen: `<rect x="40" y="200" width="320" height="100" fill="${acc}"/><rect x="40" y="190" width="320" height="12" fill="#ddd"/><rect x="60" y="90" width="280" height="60" fill="${acc}" opacity=".8"/><circle cx="250" cy="196" r="6" fill="#555"/>`,
    bath: `<rect x="60" y="80" width="120" height="220" fill="#fff" opacity=".6"/><rect x="220" y="220" width="120" height="50" rx="20" fill="#fff"/><rect x="250" y="110" width="60" height="70" rx="6" fill="#bcd"/><path d="M60 80 V300" stroke="${acc}" stroke-width="4"/>`,
    paint: `<rect x="40" y="60" width="140" height="230" fill="${acc}" opacity=".85"/><rect x="200" y="200" width="60" height="70" rx="6" fill="#fff" stroke="#999"/><path d="M290 120 l40 -40 l12 12 l-40 40 z" fill="#c9a77c"/>`,
    light: `<path d="M200 40 V110" stroke="#333"/><path d="M160 110 h80 l-15 30 h-50 z" fill="${acc}"/><circle cx="200" cy="150" r="60" fill="#fff6c8" opacity=".55"/><rect x="120" y="240" width="160" height="40" rx="10" fill="${acc}" opacity=".7"/>`,
    plan: `<rect x="60" y="60" width="280" height="220" fill="none" stroke="${acc}" stroke-width="6"/><path d="M200 60 V170 M60 170 H260 M260 170 V280" stroke="${acc}" stroke-width="4"/><path d="M200 170 a40 40 0 0 1 40 -40" fill="none" stroke="${acc}" stroke-dasharray="4 4"/>`,
    ceiling: `<rect x="40" y="30" width="320" height="50" fill="#fff"/><rect x="70" y="80" width="260" height="16" fill="#fff" opacity=".8"/><path d="M70 96 H330" stroke="#ffe39a" stroke-width="6" opacity=".9"/><rect x="140" y="230" width="120" height="50" rx="10" fill="${acc}"/>`,
    garden: `<rect y="0" width="400" height="300" fill="#cfe6f5"/><path d="M0 300 H400 V400 H0Z" fill="#6f9e4f"/><circle cx="90" cy="200" r="60" fill="#4f7d3a"/><rect x="84" y="230" width="12" height="70" fill="#7a5236"/><rect x="220" y="230" width="140" height="12" fill="${acc}"/><rect x="230" y="242" width="8" height="40" fill="${acc}"/><rect x="342" y="242" width="8" height="40" fill="${acc}"/>`,
    stairs: Array.from({ length: 8 }, (_, i) => `<rect x="${60 + i * 34}" y="${300 - (i + 1) * 30}" width="${340 - 60 - i * 34}" height="30" fill="${i % 2 ? "#e8e2d8" : "#f4efe6"}" stroke="#bbb"/>`).join("") + `<path d="M60 220 L330 0" stroke="${acc}" stroke-width="6"/>`,
    lift: `<rect x="120" y="60" width="160" height="240" fill="#c3c8cd"/><path d="M200 60 V300" stroke="#8a9096" stroke-width="4"/><rect x="292" y="150" width="20" height="40" rx="4" fill="#333"/><circle cx="302" cy="162" r="4" fill="#ffd36b"/>`,
  };
  const body = motif[kind] ?? motif.sofa;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="300" fill="${wall}"/><path d="M0 300 H400 V400 H0 Z" fill="${floor}"/><rect x="250" y="50" width="100" height="120" fill="#cfe3f0" stroke="#fff" stroke-width="6" opacity="${kind === "plan" ? 0 : 1}"/>${body}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const ART_FOR: Record<string, string> = { designoffice: "plan", costconsult: "plan", landscape: "garden", outdoorshop: "garden", elevators: "lift", stairs: "stairs",
  plumber: "bath", electrician: "light", painter: "paint", tiler: "tiles", carpenter: "kitchen", gypsum: "ceiling", interior: "sofa",
  supervisor: "plan", fullcontract: "sofa", designbuild: "plan", paintshop: "paint", tileshop: "tiles", furniture: "sofa", kitchens: "kitchen", lighting: "light", ac: "ceiling",
};

// ---------- sample listings ----------

const NOW = "2026-11-01T10:00:00.000Z";
const day = (n: number) => new Date(Date.parse(NOW) + n * 86400000).toISOString();

interface Seed { id: string; name: string; biz: string; kind: string; core: string; extra: string[]; areas: string[]; city: string; model: PriceModel; from: number | null; to: number | null; years: number; team: number; about: string; verified: boolean; featured?: boolean; bundles?: Bundle[] }

const SEEDS: Seed[] = [
  { id: "sp-hassan", name: "Hassan Abdelaziz", biz: "Hassan Plumbing Works", kind: "workers", core: "plumber", extra: ["waterproof"], areas: ["cairo", "giza"], city: "Nasr City", model: "point", from: 350, to: 600, years: 14, team: 3, about: "PPR and UPVC first fix, concealed mixers and wall-hung toilets. Pressure test on every job.", verified: true, featured: true,
    bundles: [{ id: "b1", name: "Bathroom first fix + waterproofing", services: ["plumber", "waterproof"], price: 18000, note: "One bathroom up to 6 m², flood test included" }] },
  { id: "sp-nour", name: "Mahmoud Nour", biz: "Nour Electric", kind: "workers", core: "electrician", extra: ["ac"], areas: ["cairo", "qalyubia"], city: "Heliopolis", model: "point", from: 250, to: 450, years: 11, team: 4, about: "Load schedules, labelled boards and tidy conduit runs. AC circuits and copper piping.", verified: true },
  { id: "sp-fannan", name: "Sayed El-Fannan", biz: "El-Fannan Painting", kind: "workers", core: "painter", extra: ["gypsum"], areas: ["giza", "cairo"], city: "6th of October", model: "m2", from: 70, to: 140, years: 18, team: 6, about: "Three putty coats, sealer and two finish coats. Jotun and GLC systems, special effects on request.", verified: true, featured: true,
    bundles: [{ id: "b2", name: "Paint + cornice package", services: ["painter", "gypsum"], price: null, note: "Priced per m² after a site visit" }] },
  { id: "sp-delta", name: "Ahmed Fathy", biz: "Delta Tiles Team", kind: "workers", core: "tiler", extra: ["marble"], areas: ["alex", "beheira"], city: "Smouha", model: "m2", from: 120, to: 220, years: 9, team: 5, about: "Large-format porcelain with levelling clips; 2 mm joints and epoxy grout in wet rooms.", verified: false },
  { id: "sp-asil", name: "Karim Youssef", biz: "Al-Asil Carpentry Workshop", kind: "workers", core: "carpenter", extra: ["kitchens"], areas: ["damietta", "cairo", "dakahlia"], city: "Damietta", model: "item", from: 3500, to: 25000, years: 22, team: 8, about: "Damietta beech and MDF: doors, wardrobes and kitchen units made to measure.", verified: true },
  { id: "sp-masaha", name: "Eng. Salma Kamal", biz: "Masaha Interiors Studio", kind: "engineers", core: "interior", extra: ["supervisor"], areas: ["cairo", "giza", "alex"], city: "New Cairo", model: "m2", from: 150, to: 400, years: 10, team: 7, about: "Concepts, 3D renders and full drawing sets; optional site supervision until handover.", verified: true, featured: true,
    bundles: [{ id: "b3", name: "Design + supervision", services: ["interior", "supervisor"], price: 65000, note: "Apartments up to 150 m²" }] },
  { id: "sp-mona", name: "Eng. Mona Adel", biz: "Mona Adel — Site Supervision", kind: "engineers", core: "supervisor", extra: ["mep"], areas: ["cairo", "giza"], city: "Maadi", model: "visit", from: 1200, to: 1800, years: 12, team: 1, about: "Stage-by-stage checks with photo reports: levels, slopes, waterproof tests and quantities.", verified: true },
  { id: "sp-benaa", name: "Tarek Mansour", biz: "Benaa Finishing Office", kind: "contractors", core: "fullcontract", extra: ["trade", "plasterer", "tiler", "painter"], areas: ["cairo", "giza", "qalyubia"], city: "Sheikh Zayed", model: "m2", from: 4500, to: 9000, years: 16, team: 25, about: "Turn-key finishing with a written schedule, staged payments and a 1-year warranty.", verified: true, featured: true,
    bundles: [{ id: "b4", name: "Semi-finished to move-in", services: ["fullcontract", "painter", "tiler"], price: null, note: "Per m² by finishing level" }] },
  { id: "sp-bayt", name: "Rana Hegazy", biz: "Bayt Design & Build Office", kind: "contractors", core: "designbuild", extra: ["interior", "fullcontract"], areas: ["alex", "cairo"], city: "Alexandria", model: "m2", from: 6000, to: 12000, years: 8, team: 18, about: "One team from moodboard to keys, with a fixed design fee credited against the build.", verified: false },
  { id: "sp-color", name: "Osama Rizk", biz: "Color House Paints", kind: "shops", core: "paintshop", extra: [], areas: ["giza"], city: "Haram", model: "item", from: null, to: null, years: 20, team: 6, about: "Authorised dealer for Jotun, GLC, SCIB and Sipes; computer tinting and site delivery.", verified: true },
  { id: "sp-ceram", name: "Hany Saber", biz: "Ceramica Corner", kind: "shops", core: "tileshop", extra: ["sanitaryshop"], areas: ["cairo", "sharqia"], city: "Abbas El Akkad", model: "m2", from: 230, to: 1200, years: 15, team: 10, about: "Cleopatra, Royal, Gemma and Prima in stock, plus Ideal Standard and Duravit sanitary ware.", verified: true },
  { id: "sp-cool", name: "Walid Samir", biz: "Cool Air Services", kind: "workers", core: "ac", extra: [], areas: ["cairo", "giza", "alex"], city: "Mohandessin", model: "item", from: 1500, to: 3500, years: 7, team: 4, about: "Split and concealed units: copper first fix, drains and commissioning.", verified: false },
  { id: "sp-masar", name: "Eng. Hoda Farouk", biz: "Masar Design & Consultancy Office", kind: "offices", core: "designoffice", extra: ["costconsult", "engconsult", "designconsult", "supervisor"], areas: ["cairo", "giza"], city: "Zamalek", model: "m2", from: 200, to: 450, years: 15, team: 12, about: "Design, bills of quantities and independent engineering advice. We compare finishing offices' offers for you and supervise on site.", verified: true, featured: true,
    bundles: [{ id: "b5", name: "Design + BOQ + tender comparison", services: ["designoffice", "costconsult"], price: 85000, note: "Apartments up to 180 m²" }] },
  { id: "sp-green", name: "Adel Ramadan", biz: "Green Oasis Landscaping", kind: "workers", core: "landscape", extra: ["outdoorshop"], areas: ["giza", "cairo"], city: "Sheikh Zayed", model: "m2", from: 350, to: 900, years: 11, team: 9, about: "Natural or artificial lawn, drip irrigation, paving, pergolas and garden lighting for villas and townhouses.", verified: true },
  { id: "sp-lift", name: "Eng. Sameh Wahba", biz: "Upline Home Elevators", kind: "shops", core: "elevators", extra: [], areas: ["cairo", "giza", "alex"], city: "New Cairo", model: "quote", from: null, to: null, years: 13, team: 20, about: "Hydraulic and machine-room-less home lifts for villas and duplexes, with a maintenance contract.", verified: true },
  { id: "sp-stair", name: "Mohamed Saeed", biz: "Al-Daraj Stairs & Railings", kind: "workers", core: "stairs", extra: ["marble"], areas: ["cairo", "giza", "qalyubia"], city: "Shubra El Kheima", model: "item", from: 18000, to: 120000, years: 17, team: 7, about: "Marble and granite stairs, wooden treads and glass or wrought-iron railings.", verified: false },
];

const CUSTOMERS: { id: string; name: string; city: string }[] = [
  { id: "sc-laila", name: "Laila M.", city: "New Cairo" },
  { id: "sc-omar", name: "Omar S.", city: "Sheikh Zayed" },
  { id: "sc-dina", name: "Dina R.", city: "Alexandria" },
];

const COMMENTS: [string, number][] = [
  ["Clean work and finished a day early. Would hire again.", 5],
  ["Good quality; the quote went up a little after the site visit but was explained.", 4],
  ["Very professional, sent photos of every stage.", 5],
  ["Work is fine but arrived late twice.", 3],
];

export function sampleMarket(): MarketData {
  const accounts: Account[] = [];
  const jobs: Job[] = [];
  const ratings: Rating[] = [];
  CUSTOMERS.forEach((c) => accounts.push({ id: c.id, role: "customer", name: c.name, email: demoEmail(c.id), phone: "0100000000" + CUSTOMERS.indexOf(c), city: c.city, area: c.id === "sc-dina" ? "alex" : c.id === "sc-omar" ? "giza" : "cairo", createdAt: NOW, contactPref: "phone", sample: true, ...DEMO_PASS, home: { type: "apartment", size: 140, stage: "core", moveIn: "" } }));
  SEEDS.forEach((s, i) => {
    const art = ART_FOR[s.core] ?? "sofa";
    accounts.push({
      id: s.id, role: "provider", name: s.name, email: demoEmail(s.id), phone: `0111000${String(i).padStart(4, "0")}`, city: s.city, area: s.areas[0], createdAt: NOW, contactPref: "phone", sample: true, ...DEMO_PASS,
      provider: {
        business: s.biz, kind: s.kind, core: s.core, extra: s.extra, areas: s.areas, address: s.city,
        pricing: { model: s.model, from: s.from, to: s.to, note: "" }, payments: i % 2 ? ["cash", "instapay"] : ["cash", "instapay", "bank"],
        years: s.years, team: s.team, about: s.about, license: "", whatsapp: "", website: "",
        gallery: [0, 1, 2].map((g) => ({ id: `${s.id}-g${g}`, src: sampleArt(i + g, g === 2 ? "plan" : art), caption: ["Recent project", "Detail", "Layout"][g] })),
        bundles: s.bundles ?? [], available: true, verified: s.verified, featured: !!s.featured,
        availability: sampleAvailability(i, s.kind, s.team),
      },
    });
    // Two to four completed sample jobs with ratings in both directions.
    const n = 2 + (i % 3);
    for (let k = 0; k < n; k++) {
      const c = CUSTOMERS[(i + k) % CUSTOMERS.length];
      const [text, stars] = COMMENTS[(i + k) % COMMENTS.length];
      const jid = `sj-${s.id}-${k}`;
      const at = day(-60 + i * 3 + k * 5);
      jobs.push({ id: jid, customerId: c.id, providerId: s.id, serviceId: s.core, stepId: "", bundleId: "", details: "Sample job", area: s.areas[0], startBy: "", budget: "", rooms: "", status: "completed", history: [{ status: "requested", at, by: c.id }, { status: "completed", at, by: s.id }], createdAt: at });
      ratings.push({ id: `sr-${jid}-c`, jobId: jid, from: c.id, to: s.id, dir: "c2p", stars, aspects: { quality: stars, time: Math.max(3, stars - (k % 2)), value: stars, comms: 5, clean: stars }, comment: text, reply: k === 0 ? "Thank you — glad the result met your expectations." : "", createdAt: at });
      ratings.push({ id: `sr-${jid}-p`, jobId: jid, from: s.id, to: c.id, dir: "p2c", stars: 5, aspects: { clarity: 5, payment: 5, respect: 5 }, comment: "Clear brief and paid on time.", reply: "", createdAt: at });
    }
  });
  const { requests, offers } = sampleRequests();
  const extra = sampleWork();
  return {
    version: MARKET_VERSION, cats: DEFAULT_CATS, services: DEFAULT_SERVICES, accounts, jobs: [...extra.jobs, ...jobs], ratings, requests, offers, templates: [],
    notifications: extra.notifications, merchants: [], products: [], settings: DEFAULT_SETTINGS,
  };
}

export const MARKET_VERSION = 2;
/** Every demo account signs in with this password (see Admin → Test accounts). */
export const DEMO_PASSWORD = "Demo1234";
const DEMO_PASS = { salt: "demo-salt", pass: "e10d31413b07bab2cd736e28201793f3b5a4c7289fbeafd7d95669a6d65bf246" };
export const demoEmail = (id: string) => `${id.replace(/^s[pc]-/, "")}@demo.architectly.app`;

/** Direct requests, visits, quotes and messages so test accounts have something to act on. */
function sampleWork(): { jobs: Job[]; notifications: AppNotification[] } {
  const at = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
  const base = { stepId: "", bundleId: "", budget: "", rooms: "", startBy: "" };
  const jobs: Job[] = [
    { ...base, id: "sjn-1", customerId: "sc-laila", providerId: "sp-hassan", serviceId: "plumber", stepId: "p3", details: "Two bathrooms: first fix for wall-hung toilets and concealed shower mixers.", area: "cairo", startBy: fromToday(10), status: "requested",
      visit: { date: fromToday(3), from: "10:00", to: "11:00", status: "requested" }, thread: [{ from: "sc-laila", text: "Is a Saturday morning visit possible?", at: at(5) }],
      history: [{ status: "requested", at: at(6), by: "sc-laila" }], createdAt: at(6) },
    { ...base, id: "sjn-2", customerId: "sc-omar", providerId: "sp-fannan", serviceId: "painter", stepId: "p11", details: "Final paint for a 140 m² apartment, Jotun matt, ceilings included.", area: "giza", status: "quoted",
      quote: { lines: [{ id: "l1", text: "Putty, sealer and two coats", qty: 380, unit: "m²", price: 95, kind: "labour" }], discount: 0, vat: "exempt", materials: "included", start: fromToday(9), days: 10, visitFirst: false,
        milestones: [{ label: "Advance", pct: 30 }, { label: "Halfway", pct: 40 }, { label: "Handover", pct: 30 }], warrantyMonths: 12, validUntil: fromToday(14), note: "Jotun Fenomastic matt, two coats.", exclusions: "", amount: 36100 },
      history: [{ status: "requested", at: at(30), by: "sc-omar" }, { status: "quoted", at: at(20), by: "sp-fannan" }], createdAt: at(30) },
    { ...base, id: "sjn-3", customerId: "sc-dina", providerId: "sp-delta", serviceId: "tiler", stepId: "p9", details: "Porcelain 60×60 for the living room and corridor, 45 m².", area: "alex", status: "accepted",
      schedule: { start: fromToday(6), days: 5 }, history: [{ status: "requested", at: at(80), by: "sc-dina" }, { status: "accepted", at: at(50), by: "sc-dina" }], createdAt: at(80) },
    { ...base, id: "sjn-4", customerId: "sc-laila", providerId: "sp-masaha", serviceId: "interior", stepId: "p1", details: "Concept and 3D renders for living, dining and master bedroom.", area: "cairo", status: "in_progress",
      schedule: { start: fromToday(-4), days: 12 }, thread: [{ from: "sp-masaha", text: "First 3D views are ready for review.", at: at(3) }],
      history: [{ status: "requested", at: at(200), by: "sc-laila" }, { status: "accepted", at: at(150), by: "sc-laila" }, { status: "in_progress", at: at(100), by: "sp-masaha" }], createdAt: at(200) },
  ];
  const n = (id: string, to: string, from: string, event: string, vars: Record<string, string | number>, tab: string, ref: AppNotification["ref"], hours: number, read = false): AppNotification => {
    const t = DEFAULT_TEMPLATES[event];
    return { id, to, from, event, title: fillTemplate(t.title, vars), body: fillTemplate(t.body, vars), link: { tab }, ref, at: at(hours), read, channels: { email: "simulated" } };
  };
  const notifications: AppNotification[] = [
    n("sn-1", "sp-hassan", "sc-laila", "request_new", { from: "Laila M.", service: "Plumber" }, "jobs", { kind: "job", id: "sjn-1" }, 6),
    n("sn-2", "sp-hassan", "sc-laila", "message_new", { from: "Laila M.", text: "Is a Saturday morning visit possible?" }, "jobs", { kind: "job", id: "sjn-1" }, 5),
    n("sn-3", "sc-omar", "sp-fannan", "quote_sent", { from: "El-Fannan Painting", amount: "36,100 EGP", service: "Painter" }, "jobs", { kind: "job", id: "sjn-2" }, 20),
    n("sn-4", "sp-fannan", "sc-laila", "open_request_match", { title: "Paint 3 bedrooms and the reception", area: "Cairo", service: "Painter", date: fromToday(12), closes: fromToday(4) }, "find", { kind: "request", id: "sq-paint" }, 20),
    n("sn-5", "sp-delta", "sc-dina", "quote_accepted", { from: "Dina R.", service: "Tiler" }, "jobs", { kind: "job", id: "sjn-3" }, 50, true),
  ];
  return { jobs, notifications };
}

/** Local calendar date (YYYY-MM-DD) n days from today. */
export function ymdLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const fromToday = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return ymdLocal(d); };

function sampleAvailability(i: number, kind: string, team: number): Availability {
  const friSatOff = i % 3 === 1;
  return {
    ...DEFAULT_AVAILABILITY,
    week: DEFAULT_AVAILABILITY.week.map((d, k) => ({ ...d, on: k !== 5 && !(friSatOff && k === 6), from: kind === "shops" ? "10:00" : "09:00", to: kind === "shops" ? "22:00" : "17:00" })),
    capacity: kind === "contractors" ? Math.max(2, Math.round(team / 8)) : kind === "shops" ? 10 : 1,
    instant: i % 2 === 0,
    visits: kind !== "shops",
    visitFee: kind === "engineers" ? 500 : null,
    blocked: i % 4 === 0 ? [{ id: `sb-${i}`, from: fromToday(9), to: fromToday(11), note: "Team leave" }] : [],
  };
}

/** Example open requests from sample homeowners, so providers can try "Find work". */
function sampleRequests(): { requests: OpenRequest[]; offers: Offer[] } {
  const at = new Date(Date.now() - 86400000).toISOString();
  const closes = (d: number) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(23, 59, 0, 0); return x.toISOString(); };
  const base = { stepId: "", rooms: "", photos: [], payment: "cash", verifiedOnly: false, status: "open" as const, createdAt: at, updatedAt: at, visitNeeded: true };
  const requests: OpenRequest[] = [
    { ...base, id: "sq-paint", customerId: "sc-laila", title: "Paint 3 bedrooms and the reception", serviceId: "painter", stepId: "p11", details: "Semi-finished flat, walls already plastered. Need putty, sealer and two coats. We move in next month.",
      answers: { wall: "260", putty: "3 coats", type: "Plastic matt", brand: "Jotun", ceil: "yes" }, sizeM2: 260, level: "standard", materials: "provider",
      property: { type: "apartment", stage: "semi", floor: 4, elevator: true }, area: "cairo", city: "New Cairo",
      dates: { start: fromToday(12), end: fromToday(26), flex: "1w", time: "morning" }, budget: { min: 25000, max: 40000 }, closesAt: closes(4), maxOffers: 5 },
    { ...base, id: "sq-tiles", customerId: "sc-omar", title: "Porcelain floors for a 120 m² apartment", serviceId: "tiler", stepId: "p9", details: "60×120 porcelain, already bought. Need levelling in two rooms and skirting everywhere.",
      answers: { area: "120", size: "60 × 120", supply: "Me (homeowner)", skirt: "yes", level: "yes" }, sizeM2: 120, level: "premium", materials: "customer",
      property: { type: "apartment", stage: "core", floor: 2, elevator: false }, area: "giza", city: "Sheikh Zayed",
      dates: { start: fromToday(20), end: fromToday(35), flex: "3d", time: "any" }, budget: { min: null, max: 30000 }, closesAt: closes(6), maxOffers: 5 },
    { ...base, id: "sq-bath", customerId: "sc-dina", title: "Bathroom first fix and waterproofing", serviceId: "plumber", stepId: "p3", details: "One bathroom 2.4 × 1.9 m, wall-hung toilet and concealed shower mixer.",
      answers: { baths: "1", kitchens: "0", points: "6", toilet: "Wall-hung", heater: "Electric", pipes: "The provider" }, sizeM2: 4.6, level: "standard", materials: "provider",
      property: { type: "apartment", stage: "core", floor: 6, elevator: true }, area: "alex", city: "Smouha",
      dates: { start: fromToday(8), end: "", flex: "exact", time: "morning" }, budget: { min: 8000, max: 14000 }, closesAt: closes(2), maxOffers: 3 },
  ];
  const offers: Offer[] = [{
    id: "so-fannan-paint", requestId: "sq-paint", providerId: "sp-fannan", customerId: "sc-laila", galleryIds: ["sp-fannan-g0"], status: "submitted", thread: [], createdAt: at, updatedAt: at,
    quote: {
      lines: [
        { id: "l1", text: "Putty (3 coats), sanding and sealer", qty: 260, unit: "m²", price: 45, kind: "labour" },
        { id: "l2", text: "Two finish coats, Jotun Fenomastic matt", qty: 260, unit: "m²", price: 55, kind: "material" },
      ],
      discount: 1000, vat: "exempt", materials: "included", start: fromToday(13), days: 12, visitFirst: true,
      milestones: [{ label: "Advance", pct: 30 }, { label: "After putty", pct: 40 }, { label: "On handover", pct: 30 }],
      warrantyMonths: 12, validUntil: fromToday(14), note: "Colours tinted by computer at the dealer.", exclusions: "Wallpaper and special effects.", amount: 25000,
    },
  }];
  return { requests, offers };
}

// ---------- helpers ----------

export interface Score { avg: number; count: number; dist: number[]; aspects: Record<string, number> }

export function scoreOf(ratings: Rating[], accountId: string, dir: RatingDir): Score {
  const rs = ratings.filter((r) => r.to === accountId && r.dir === dir && !r.hidden);
  const dist = [0, 0, 0, 0, 0];
  const sums: Record<string, [number, number]> = {};
  rs.forEach((r) => {
    dist[Math.min(5, Math.max(1, Math.round(r.stars))) - 1]++;
    Object.entries(r.aspects).forEach(([k, v]) => { const s = (sums[k] ??= [0, 0]); s[0] += v; s[1]++; });
  });
  const avg = rs.length ? rs.reduce((a, r) => a + r.stars, 0) / rs.length : 0;
  return { avg, count: rs.length, dist, aspects: Object.fromEntries(Object.entries(sums).map(([k, [s, n]]) => [k, s / n])) };
}

export const hiresOf = (jobs: Job[], providerId: string) => jobs.filter((j) => j.providerId === providerId && j.status === "completed").length;

export function providerServices(a: Account): string[] {
  return a.provider ? [a.provider.core, ...a.provider.extra.filter((x) => x !== a.provider!.core)] : [];
}

/** Providers listed in search: not suspended, available, with a business name. */
export function listedProviders(m: Pick<MarketData, "accounts">): Account[] {
  return m.accounts.filter((a) => a.role === "provider" && a.provider && !a.suspended && a.provider.business.trim());
}

/** 0–100 profile completeness for providers, with the missing parts. */
export function completeness(a: Account): { pct: number; missing: Bi[] } {
  const p = a.provider;
  if (!p) return { pct: 100, missing: [] };
  const checks: [boolean, Bi][] = [
    [!!a.phone, ["Phone number", "رقم الهاتف"]],
    [!!a.email, ["Email", "البريد الإلكتروني"]],
    [p.about.trim().length >= 40, ["About (40+ characters)", "نبذة (٤٠ حرفًا على الأقل)"]],
    [p.areas.length > 0, ["Areas you serve", "المناطق التي تخدمها"]],
    [p.pricing.model === "quote" || p.pricing.from !== null, ["Starting price", "السعر المبدئي"]],
    [p.gallery.length >= 3, ["3+ gallery photos", "٣ صور أعمال أو أكثر"]],
    [p.payments.length > 0, ["Payment methods", "طرق الدفع"]],
    [p.extra.length > 0 || p.bundles.length > 0, ["Extra services or a bundle", "خدمات إضافية أو باقة"]],
  ];
  const ok = checks.filter(([c]) => c).length;
  return { pct: Math.round((ok / checks.length) * 100), missing: checks.filter(([c]) => !c).map(([, l]) => l) };
}

/** Median time in hours from request to first provider response, if any. */
export function responseHours(jobs: Job[], providerId: string): number | null {
  const hrs = jobs
    .filter((j) => j.providerId === providerId)
    .map((j) => {
      const first = j.history.find((h) => h.by === providerId);
      return first ? (Date.parse(first.at) - Date.parse(j.createdAt)) / 3600000 : null;
    })
    .filter((h): h is number => h !== null && h >= 0)
    .sort((a, b) => a - b);
  return hrs.length ? hrs[Math.floor(hrs.length / 2)] : null;
}
