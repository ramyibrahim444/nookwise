// The merchant catalogue: what local merchants carry, as products the owner can
// place in a room or apply to a surface. Item products are product types each
// merchant sells (exact model names and prices vary by showroom); surface
// products come from the finishes list. Admins and shops add their own.
import { CATALOG, catalogItem, type Bi, type Swatch } from "@/lib/nook-catalog";
import { FINISHES, PROVIDERS, sectionForItem, type Section, type Surface } from "@/lib/nook-brands";
import type { TexKind } from "@/lib/nook-textures";
import type { Merchant, Product } from "@/lib/market-data";

export interface CatProduct {
  id: string;
  merchant: string;
  section: Section;
  /** A room-catalogue kind, or "surface" for paint and tiles. */
  kind: string;
  variant?: string;
  size?: string;
  name: Bi;
  colors: Swatch[];
  price: [number, number] | null;
  unit: Bi;
  note?: Bi;
  image?: string;
  surface?: Surface;
  finishId?: string;
  tex?: TexKind | "paint";
  /** Shop account that listed it, for quote requests through the portal. */
  owner?: string;
  custom?: boolean;
}

const PC: Bi = ["piece", "قطعة"], SET: Bi = ["set", "طقم"], RUN: Bi = ["per metre run", "للمتر الطولي"], STEP: Bi = ["per step", "للدرجة"], M2: Bi = ["m²", "م²"];
const UNIT: Record<string, Bi> = { baseCabinets: RUN, wallCabinets: RUN, island: SET, staircase: STEP, lawn: M2, hedge: ["per metre", "للمتر"], curtains: ["per window", "للشباك"] };

type Row = readonly [merchant: string, kind: string, variant: string, en: string, ar: string, lo: number, hi: number];
const R = (merchant: string, kind: string, variant: string, en: string, ar: string, lo: number, hi: number): Row => [merchant, kind, variant, en, ar, lo, hi];

/** Typical ranges per merchant. Prices are rough 2026 guides in EGP — confirm with a written quote. */
const ROWS: Row[] = [
  // IKEA Egypt
  R("ikea", "sofa", "straight", "KIVIK 3-seat sofa", "كنبة KIVIK ٣ مقاعد", 30000, 42000), R("ikea", "sofa", "corner", "FRIHETEN corner sofa-bed with storage", "ركنة FRIHETEN سرير بتخزين", 38000, 52000),
  R("ikea", "sofa", "straight", "EKTORP 3-seat sofa", "كنبة EKTORP ٣ مقاعد", 24000, 34000), R("ikea", "sofa", "corner", "VIMLE corner sofa", "ركنة VIMLE", 60000, 85000),
  R("ikea", "sofa", "sofabed", "GRÄLVIKEN sofa-bed", "كنبة سرير GRÄLVIKEN", 26000, 36000), R("ikea", "armchair", "", "POÄNG armchair", "كرسي POÄNG", 6500, 9500),
  R("ikea", "armchair", "", "STRANDMON wing chair", "كرسي STRANDMON", 13000, 17000), R("ikea", "coffeeTable", "rect", "LACK coffee table", "ترابيزة LACK", 1500, 2500),
  R("ikea", "coffeeTable", "rect", "HEMNES coffee table", "ترابيزة HEMNES", 7500, 10000), R("ikea", "coffeeTable", "round", "LISTERBY round coffee table", "ترابيزة LISTERBY دائرية", 6000, 9000),
  R("ikea", "tvUnit", "floor", "BESTÅ TV bench", "وحدة تلفزيون BESTÅ", 9000, 18000), R("ikea", "tvUnit", "floating", "BESTÅ wall-mounted TV unit", "وحدة BESTÅ معلقة", 11000, 20000),
  R("ikea", "tvUnit", "floor", "HEMNES TV bench", "وحدة تلفزيون HEMNES", 9000, 13000), R("ikea", "diningTable", "rect", "EKEDALEN extendable table (6–8)", "سفرة EKEDALEN قابلة للتطويل", 14000, 19000),
  R("ikea", "diningTable", "rect", "LISABO table", "سفرة LISABO", 9000, 14000), R("ikea", "diningTable", "round", "INGATORP round extendable table", "سفرة INGATORP دائرية", 16000, 22000),
  R("ikea", "chair", "", "TEODORES chair", "كرسي TEODORES", 1200, 1800), R("ikea", "chair", "", "LISABO chair", "كرسي LISABO", 3500, 4800),
  R("ikea", "bedDouble", "wood", "MALM bed frame", "سرير MALM", 12000, 18000), R("ikea", "bedDouble", "storage", "BRIMNES bed with storage", "سرير BRIMNES بتخزين", 14000, 20000),
  R("ikea", "bedDouble", "wood", "HEMNES bed frame", "سرير HEMNES", 16000, 23000), R("ikea", "bedDouble", "upholstered", "SLATTUM upholstered bed", "سرير SLATTUM منجد", 9000, 13000),
  R("ikea", "bedSingle", "single", "NEIDEN single bed", "سرير NEIDEN فردي", 3500, 5000), R("ikea", "bedSingle", "bunk", "MYDAL bunk bed", "سرير MYDAL دورين", 11000, 15000),
  R("ikea", "nightstand", "", "MALM bedside table", "كومودينو MALM", 2800, 4000), R("ikea", "nightstand", "", "HEMNES bedside table", "كومودينو HEMNES", 4200, 5800),
  R("ikea", "wardrobe", "hinged", "PAX wardrobe, hinged doors", "دولاب PAX ضلف مفصلات", 22000, 60000), R("ikea", "wardrobe", "sliding", "PAX wardrobe, sliding doors", "دولاب PAX ضلف سحاب", 30000, 70000),
  R("ikea", "wardrobe", "hinged", "BRIMNES wardrobe", "دولاب BRIMNES", 9000, 15000), R("ikea", "wardrobe", "open", "BOAXEL open dressing system", "نظام دريسنج BOAXEL", 9000, 25000),
  R("ikea", "desk", "", "MICKE desk", "مكتب MICKE", 3500, 5000), R("ikea", "desk", "", "ALEX desk", "مكتب ALEX", 8000, 11000),
  R("ikea", "bookshelf", "", "BILLY bookcase", "مكتبة BILLY", 2800, 4500), R("ikea", "bookshelf", "", "KALLAX shelving unit", "رف KALLAX", 3500, 6000),
  R("ikea", "dresser", "", "MALM chest of drawers", "تسريحة MALM", 7000, 11000), R("ikea", "shoeCabinet", "", "HEMNES shoe cabinet", "جزامة HEMNES", 6000, 8500),
  R("ikea", "shoeCabinet", "", "TRONES shoe cabinet", "جزامة TRONES", 1800, 2600), R("ikea", "rug", "rect", "STOENSE rug, low pile", "سجادة STOENSE", 6000, 9000),
  R("ikea", "rug", "round", "VINDUM round rug, high pile", "سجادة VINDUM دائرية", 5000, 8000), R("ikea", "curtains", "curtain", "HILJA curtains (pair)", "ستائر HILJA (زوج)", 1300, 2000),
  R("ikea", "curtains", "blackout", "MAJGULL blackout curtains", "ستائر MAJGULL بلاك أوت", 2200, 3200), R("ikea", "curtains", "roller", "TRETUR blackout roller blind", "ستارة رول TRETUR", 1500, 2500),
  R("ikea", "mirror", "full", "NISSEDAL full-length mirror", "مرآة NISSEDAL طولية", 2500, 3500), R("ikea", "mirror", "round", "LINDBYN round mirror", "مرآة LINDBYN دائرية", 2800, 4000),
  R("ikea", "pendant", "dome", "HEKTAR pendant lamp", "إضاءة HEKTAR معلقة", 1500, 2500), R("ikea", "floorLamp", "", "HEKTAR floor lamp", "أباجورة HEKTAR", 2800, 3800),
  R("ikea", "baseCabinets", "", "METOD base cabinets, VOXTORP fronts", "وحدات METOD سفلية واجهة VOXTORP", 12000, 18000), R("ikea", "wallCabinets", "", "METOD wall cabinets", "وحدات METOD علوية", 8000, 13000),
  R("ikea", "island", "", "METOD kitchen island", "جزيرة METOD", 30000, 55000), R("ikea", "shelving", "", "IVAR / BROR shelving", "أرفف IVAR / BROR", 4000, 9000),
  R("ikea", "plant", "", "FEJKA artificial plant", "نبتة FEJKA صناعية", 600, 2500), R("ikea", "ottoman", "", "Pouffe / footstool", "بوف", 1500, 3500),
  // Home Centre
  R("homecentre", "sofa", "straight", "Modern 3-seat fabric sofa", "كنبة قماش مودرن ٣ مقاعد", 22000, 45000), R("homecentre", "sofa", "corner", "Corner sofa with chaise", "ركنة بشيزلونج", 35000, 70000),
  R("homecentre", "armchair", "", "Accent armchair", "كرسي فوتيه", 7000, 15000), R("homecentre", "coffeeTable", "round", "Marble-top round coffee table", "ترابيزة دائرية سطح رخام", 6000, 14000),
  R("homecentre", "tvUnit", "floor", "TV unit with drawers", "وحدة تلفزيون بأدراج", 8000, 18000), R("homecentre", "diningTable", "rect", "6-seat dining set", "سفرة ٦ أفراد", 25000, 55000),
  R("homecentre", "bedDouble", "upholstered", "Upholstered queen bed", "سرير منجد كوين", 15000, 35000), R("homecentre", "nightstand", "", "Bedside table", "كومودينو", 3000, 7000),
  R("homecentre", "dresser", "", "Dresser with mirror", "تسريحة بمرآة", 9000, 18000), R("homecentre", "rug", "rect", "Area rug", "سجادة", 3500, 12000),
  R("homecentre", "curtains", "curtain", "Ready-made curtains", "ستائر جاهزة", 1800, 5000), R("homecentre", "mirror", "round", "Decorative round mirror", "مرآة دائرية ديكور", 2500, 7000),
  R("homecentre", "wallArt", "", "Framed wall art", "لوحة بإطار", 1500, 6000), R("homecentre", "pendant", "chandelier", "Chandelier", "نجفة", 5000, 20000),
  R("homecentre", "floorLamp", "", "Floor lamp", "أباجورة أرضية", 2500, 6000), R("homecentre", "console", "", "Entrance console + mirror", "كونسول مدخل + مرآة", 7000, 16000),
  R("homecentre", "sideTable", "", "Side table", "ترابيزة جانبية", 2000, 5000), R("homecentre", "plant", "", "Artificial plant in pot", "نبتة صناعية بأصيص", 1200, 4000),
  // In & Out, Hub, Damietta
  R("inandout", "sofa", "straight", "Modern living sofa", "كنبة معيشة مودرن", 25000, 55000), R("inandout", "sofa", "corner", "Modular corner sofa", "ركنة مودولار", 45000, 90000),
  R("inandout", "armchair", "", "Lounge chair", "كرسي استرخاء", 8000, 18000), R("inandout", "diningTable", "rect", "Dining table (6–8)", "سفرة (٦–٨)", 25000, 60000),
  R("inandout", "bedDouble", "upholstered", "Bedroom set — king bed", "غرفة نوم — سرير كينج", 30000, 70000), R("inandout", "wardrobe", "sliding", "Sliding wardrobe", "دولاب سحاب", 25000, 60000),
  R("inandout", "tvUnit", "floating", "Floating TV wall unit", "وحدة تلفزيون معلقة", 12000, 30000), R("inandout", "console", "", "Console table", "كونسول", 8000, 18000),
  R("hub", "sofa", "corner", "Corner sofa to order", "ركنة حسب الطلب", 40000, 85000), R("hub", "bedDouble", "upholstered", "Bed to order", "سرير حسب الطلب", 20000, 45000),
  R("hub", "wardrobe", "hinged", "Wardrobe to measure", "دولاب حسب المقاس", 30000, 80000), R("hub", "baseCabinets", "", "Kitchen base units (HPL / acrylic)", "وحدات مطبخ سفلية (HPL / أكريليك)", 12000, 28000),
  R("hub", "wallCabinets", "", "Kitchen wall units", "وحدات مطبخ علوية", 9000, 20000), R("hub", "island", "", "Kitchen island", "جزيرة مطبخ", 35000, 75000),
  R("damietta", "sofa", "straight", "Classic salon (sofa + 2 chairs)", "صالون كلاسيك (كنبة + كرسيين)", 35000, 90000), R("damietta", "bedDouble", "wood", "Beech-wood bedroom set", "غرفة نوم خشب زان", 45000, 120000),
  R("damietta", "wardrobe", "hinged", "Wardrobe in beech or MDF to measure", "دولاب زان أو MDF حسب المقاس", 25000, 70000), R("damietta", "diningTable", "rect", "Dining room set (table + 8 chairs + buffet)", "سفرة كاملة (ترابيزة + ٨ كراسي + بوفيه)", 45000, 130000),
  R("damietta", "dresser", "", "Dresser with carved mirror", "تسريحة بمرآة محفورة", 12000, 30000), R("damietta", "nightstand", "", "Bedside table (pair)", "كومودينو (زوج)", 6000, 15000),
  R("damietta", "tvUnit", "floor", "TV unit", "وحدة تلفزيون", 9000, 25000), R("damietta", "desk", "", "Study desk", "مكتب مذاكرة", 6000, 15000),
  R("damietta", "bookshelf", "", "Bookcase", "مكتبة", 6000, 16000), R("damietta", "console", "", "Entrance console", "كونسول مدخل", 7000, 18000),
  // Carpets
  R("oriental", "rug", "rect", "Machine-made classic rug", "سجادة كلاسيك ماكينة", 2500, 12000), R("oriental", "rug", "rect", "Modern shaggy rug", "سجادة شاجي مودرن", 3000, 10000),
  R("oriental", "rug", "round", "Round modern rug", "سجادة دائرية مودرن", 2500, 8000), R("oriental", "rug", "runner", "Corridor runner", "سجادة ممر", 1200, 4000),
  R("oriental", "rug", "rect", "Flat-weave kilim", "كليم", 2000, 7000), R("mac", "rug", "rect", "Classic rug", "سجادة كلاسيك", 2500, 10000),
  R("mac", "rug", "rect", "Kids' play rug", "سجادة أطفال", 1500, 4000), R("mac", "rug", "runner", "Hallway runner", "سجادة طرقة", 1000, 3500),
  // Kitchens
  R("workshop", "baseCabinets", "", "MDF + HPL base units with granite", "وحدات سفلية MDF + HPL مع جرانيت", 9000, 16000), R("workshop", "baseCabinets", "", "Acrylic high-gloss base units", "وحدات سفلية أكريليك لامع", 14000, 24000),
  R("workshop", "baseCabinets", "", "Aluminium (alumetal) base units", "وحدات سفلية ألوميتال", 8000, 14000), R("workshop", "wallCabinets", "", "MDF + HPL wall units", "وحدات علوية MDF + HPL", 7000, 12000),
  R("workshop", "sinkUnit", "single", "Sink unit with stainless sink", "وحدة حوض بحوض ستانلس", 7000, 14000), R("workshop", "sinkUnit", "double", "Double-bowl sink unit", "وحدة حوضين", 9000, 18000),
  R("workshop", "island", "", "Island with breakfast bar", "جزيرة ببار إفطار", 30000, 70000), R("workshop", "ovenTower", "", "Tall oven unit", "دولاب فرن طولي", 9000, 18000),
  // Sanitaryware
  R("ideal", "toilet", "coupled", "Close-coupled floor toilet", "قاعدة أرضية بسيفون ظاهر", 6000, 12000), R("ideal", "toilet", "btw", "Back-to-wall toilet", "قاعدة ملاصقة للحائط", 8000, 15000),
  R("ideal", "toilet", "hung", "Wall-hung toilet (pan only)", "قاعدة معلقة (القاعدة فقط)", 7000, 14000), R("ideal", "bidet", "floor", "Floor bidet", "بيديه أرضي", 3500, 7000),
  R("ideal", "vanity", "deck", "Basin + vanity unit", "حوض + وحدة", 9000, 22000), R("ideal", "vanity", "pedestal", "Pedestal basin", "حوض بعمود", 2500, 5500),
  R("ideal", "vanity", "hung", "Wall-hung basin", "حوض معلق", 3000, 7000), R("ideal", "bathtub", "builtin", "Acrylic built-in bathtub", "بانيو أكريليك مبني", 7000, 15000),
  R("ideal", "shower", "exposed", "Shower enclosure + tray", "كابينة شاور + قاعدة", 9000, 22000),
  R("duravit", "toilet", "hung", "Rimless wall-hung toilet", "قاعدة معلقة بدون حافة", 15000, 30000), R("duravit", "toilet", "btw", "Back-to-wall rimless toilet", "قاعدة ملاصقة بدون حافة", 17000, 32000),
  R("duravit", "vanity", "bowl", "Countertop bowl + console", "حوض فوق رخامة + كونسول", 25000, 60000), R("duravit", "vanity", "double", "Double vanity", "وحدة بحوضين", 45000, 110000),
  R("duravit", "bathtub", "free", "Freestanding bathtub", "بانيو حر", 60000, 160000), R("duravit", "bidet", "hung", "Wall-hung bidet", "بيديه معلق", 12000, 24000),
  R("grohe", "shower", "concealed", "Concealed thermostatic + rain shower set", "طقم دش مطري بخلاط ترموستاتيك مدفون", 25000, 60000), R("grohe", "shower", "exposed", "Exposed thermostatic shower system", "نظام دش ترموستاتيك ظاهر", 15000, 35000),
  R("grohe", "shower", "walkin", "Walk-in rain shower set (concealed)", "طقم دش مطري مفتوح (مدفون)", 30000, 70000), R("grohe", "toilet", "hung", "Rapid SL concealed frame + flush plate", "شاسيه Rapid SL مدفون + زر طرد", 12000, 22000),
  R("grohe", "vanity", "wall", "Concealed wall basin mixer", "خلاط حوض مدفون", 9000, 20000), R("grohe", "sinkUnit", "single", "Kitchen mixer with pull-out spray", "خلاط مطبخ بدش سحب", 5000, 14000),
  R("grohe", "bathtub", "concealed", "Concealed bath mixer + spout", "خلاط بانيو مدفون + مصب", 9000, 22000),
  R("lecico", "toilet", "coupled", "Floor toilet with cistern", "قاعدة أرضية بصندوق طرد", 3500, 7500), R("lecico", "toilet", "hung", "Wall-hung toilet", "قاعدة معلقة", 5000, 10000),
  R("lecico", "bidet", "floor", "Floor bidet", "بيديه أرضي", 2500, 5000), R("lecico", "vanity", "pedestal", "Pedestal basin", "حوض بعمود", 1800, 4000),
  R("lecico", "vanity", "hung", "Wall-hung basin", "حوض معلق", 2000, 4500),
  // Appliances
  R("fresh", "cooker", "free60", "Gas cooker 60 cm, 4 burners", "بوتاجاز ٦٠ سم ٤ شعلات", 12000, 19000), R("fresh", "cooker", "free90", "Gas cooker 90 cm, 5 burners", "بوتاجاز ٩٠ سم ٥ شعلات", 20000, 32000),
  R("fresh", "fridge", "top", "No-frost fridge 16 ft", "ثلاجة نوفروست ١٦ قدم", 24000, 32000), R("fresh", "washer", "front", "Front-load washer 8 kg", "غسالة أوتوماتيك ٨ كجم", 20000, 28000),
  R("fresh", "washer", "twin", "Half-automatic washer 10 kg", "غسالة نصف أوتوماتيك ١٠ كجم", 8000, 12000), R("fresh", "waterHeater", "storage", "Electric water heater 50 L", "سخان كهرباء ٥٠ لتر", 5000, 7500),
  R("fresh", "waterHeater", "gas", "Gas water heater 10 L", "سخان غاز ١٠ لتر", 6000, 9000), R("fresh", "ac", "split", "Split AC 1.5 HP, cool/heat", "تكييف سبليت ١٫٥ حصان بارد/ساخن", 26000, 34000),
  R("fresh", "tv", "wall", "LED smart TV 55 inch", "شاشة سمارت ٥٥ بوصة", 16000, 24000), R("fresh", "microwave", "counter", "Microwave 25 L", "ميكروويف ٢٥ لتر", 4500, 7000),
  R("fresh", "hood", "chimney", "Chimney hood 60 cm", "شفاط مدخنة ٦٠ سم", 5000, 9000), R("fresh", "freezer", "upright", "Upright freezer", "ديب فريزر رأسي", 16000, 24000),
  R("tornado", "ac", "split", "Split AC 1.5 HP", "تكييف سبليت ١٫٥ حصان", 25000, 33000), R("tornado", "ac", "split", "Split AC 2.25 HP inverter", "تكييف سبليت ٢٫٢٥ حصان إنفرتر", 34000, 46000),
  R("tornado", "waterHeater", "storage", "Electric heater 80 L", "سخان كهرباء ٨٠ لتر", 6500, 9500), R("tornado", "waterHeater", "instant", "Instant electric heater", "سخان كهرباء فوري", 3000, 5500),
  R("tornado", "microwave", "counter", "Microwave with grill", "ميكروويف بالشواية", 5000, 8000), R("tornado", "tv", "wall", "Smart TV 50 inch", "شاشة سمارت ٥٠ بوصة", 14000, 20000),
  R("tornado", "fridge", "top", "Fridge 16 ft", "ثلاجة ١٦ قدم", 23000, 31000), R("tornado", "washer", "front", "Automatic washer 7 kg", "غسالة أوتوماتيك ٧ كجم", 17000, 24000),
  R("lg", "fridge", "sbs", "Side-by-side fridge", "ثلاجة سايد باي سايد", 75000, 120000), R("lg", "fridge", "french", "French-door fridge", "ثلاجة فرنش دور", 95000, 160000),
  R("lg", "fridge", "top", "Inverter fridge 18 ft", "ثلاجة إنفرتر ١٨ قدم", 35000, 50000), R("lg", "washer", "front", "AI Direct Drive washer 9 kg", "غسالة دايركت درايف ٩ كجم", 30000, 45000),
  R("lg", "washer", "combo", "Washer-dryer 10/6 kg", "غسالة ومجففة ١٠/٦ كجم", 45000, 65000), R("lg", "dryer", "heatpump", "Heat-pump dryer 9 kg", "مجفف بمضخة حرارية ٩ كجم", 45000, 65000),
  R("lg", "dishwasher", "free60", "QuadWash dishwasher", "غسالة أطباق QuadWash", 30000, 45000), R("lg", "microwave", "counter", "NeoChef microwave", "ميكروويف NeoChef", 6000, 10000),
  R("lg", "tv", "wall", "OLED TV 65 inch", "شاشة OLED ٦٥ بوصة", 60000, 110000), R("lg", "ac", "split", "Dual Inverter split AC 2.25 HP", "تكييف سبليت دوال إنفرتر ٢٫٢٥ حصان", 38000, 52000),
  R("samsung", "fridge", "sbs", "Side-by-side fridge", "ثلاجة سايد باي سايد", 70000, 115000), R("samsung", "fridge", "bottom", "Bottom-freezer fridge", "ثلاجة فريزر سفلي", 38000, 60000),
  R("samsung", "fridge", "french", "French-door fridge", "ثلاجة فرنش دور", 90000, 150000), R("samsung", "washer", "front", "EcoBubble washer 8 kg", "غسالة EcoBubble ٨ كجم", 25000, 38000),
  R("samsung", "dryer", "heatpump", "Heat-pump dryer", "مجفف بمضخة حرارية", 40000, 60000), R("samsung", "microwave", "builtin", "Built-in microwave", "ميكروويف بلت إن", 15000, 25000),
  R("samsung", "tv", "wall", "QLED TV 65 inch", "شاشة QLED ٦٥ بوصة", 45000, 80000), R("samsung", "dishwasher", "builtin", "Built-in dishwasher", "غسالة أطباق بلت إن", 32000, 48000),
  R("zanussi", "cooker", "free60", "Gas cooker 60 cm", "بوتاجاز ٦٠ سم", 13000, 20000), R("zanussi", "cooker", "free90", "Gas cooker 90 cm", "بوتاجاز ٩٠ سم", 22000, 34000),
  R("zanussi", "washer", "front", "Front-load washer 8 kg", "غسالة أوتوماتيك ٨ كجم", 21000, 30000), R("zanussi", "washer", "top", "Top-load washer 7 kg", "غسالة تحميل علوي ٧ كجم", 18000, 26000),
  R("zanussi", "fridge", "top", "Fridge 14 ft", "ثلاجة ١٤ قدم", 21000, 28000), R("zanussi", "dishwasher", "free60", "Dishwasher 60 cm", "غسالة أطباق ٦٠ سم", 22000, 32000),
  R("zanussi", "hood", "builtin", "Telescopic hood", "شفاط تلسكوبي", 6000, 10000),
  R("unionaire", "ac", "split", "Split AC 1.5 HP", "تكييف سبليت ١٫٥ حصان", 24000, 32000), R("unionaire", "ac", "floor", "Floor-standing AC 5 HP", "تكييف دولابي ٥ حصان", 90000, 130000),
  R("unionaire", "fridge", "top", "Fridge 16 ft", "ثلاجة ١٦ قدم", 22000, 30000), R("unionaire", "cooker", "free60", "Gas cooker 60 cm", "بوتاجاز ٦٠ سم", 11000, 17000),
  R("unionaire", "waterHeater", "storage", "Electric water heater 50 L", "سخان كهرباء ٥٠ لتر", 4800, 7000), R("unionaire", "tv", "wall", "Smart TV 43 inch", "شاشة سمارت ٤٣ بوصة", 10000, 15000),
  R("carrier", "ac", "split", "Optimax split AC 1.5 HP", "تكييف سبليت أوبتيماكس ١٫٥ حصان", 27000, 35000), R("carrier", "ac", "split", "Inverter split AC 3 HP", "تكييف سبليت إنفرتر ٣ حصان", 48000, 65000),
  R("carrier", "ac", "floor", "Floor-standing AC 5 HP", "تكييف دولابي ٥ حصان", 95000, 140000), R("carrier", "ac", "ducted", "Concealed ducted AC (per room)", "تكييف كونسيلد (لكل غرفة)", 60000, 110000),
  R("carrier", "ac", "window", "Window AC 1.5 HP", "تكييف شباك ١٫٥ حصان", 20000, 27000),
  R("kiriazi", "fridge", "top", "No-frost fridge 16 ft", "ثلاجة نوفروست ١٦ قدم", 22000, 30000), R("kiriazi", "freezer", "upright", "Upright freezer", "ديب فريزر رأسي", 15000, 22000),
  R("kiriazi", "freezer", "chest", "Chest freezer", "ديب فريزر أفقي", 14000, 20000), R("kiriazi", "cooker", "free60", "Gas cooker 60 cm", "بوتاجاز ٦٠ سم", 10000, 16000),
  R("kiriazi", "washer", "front", "Front-load washer 8 kg", "غسالة أوتوماتيك ٨ كجم", 18000, 25000),
  R("olympic", "waterHeater", "storage", "Electric heater 50 L", "سخان كهرباء ٥٠ لتر", 5000, 7500), R("olympic", "waterHeater", "instant", "Instant electric heater", "سخان كهرباء فوري", 2800, 5000),
  R("olympic", "waterHeater", "gas", "Gas water heater 6 L", "سخان غاز ٦ لتر", 5000, 8000), R("olympic", "washer", "twin", "Half-automatic washer", "غسالة نصف أوتوماتيك", 7500, 11000),
  R("olympic", "cooker", "free60", "Gas cooker 60 cm", "بوتاجاز ٦٠ سم", 10000, 15000),
  R("ariston", "waterHeater", "storage", "Electric heater 80 L", "سخان كهرباء ٨٠ لتر", 8000, 12000), R("ariston", "waterHeater", "storage", "Slim electric heater 30 L", "سخان كهرباء رفيع ٣٠ لتر", 6000, 9000),
  R("ariston", "waterHeater", "gas", "Gas water heater 12 L", "سخان غاز ١٢ لتر", 9000, 14000), R("ariston", "waterHeater", "instant", "Instant electric heater", "سخان كهرباء فوري", 4000, 7000),
  R("sharp", "ac", "split", "Split AC 1.5 HP plasma cluster", "تكييف سبليت ١٫٥ حصان بلازما كلاستر", 27000, 36000), R("sharp", "fridge", "top", "Fridge 18 ft", "ثلاجة ١٨ قدم", 28000, 40000),
  R("sharp", "washer", "front", "Automatic washer 8 kg", "غسالة أوتوماتيك ٨ كجم", 20000, 28000), R("sharp", "tv", "wall", "4K TV 55 inch", "شاشة 4K ٥٥ بوصة", 18000, 28000),
  R("sharp", "microwave", "counter", "Microwave 25 L", "ميكروويف ٢٥ لتر", 4500, 7500),
  R("bosch", "cooker", "builtin", "Built-in oven + gas hob", "فرن بلت إن + مسطح غاز", 45000, 90000), R("bosch", "cooker", "hob", "Built-in gas hob", "مسطح غاز بلت إن", 12000, 30000),
  R("bosch", "dishwasher", "builtin", "Fully integrated dishwasher", "غسالة أطباق بلت إن بالكامل", 35000, 55000), R("bosch", "washer", "front", "Front-load washer 9 kg", "غسالة أوتوماتيك ٩ كجم", 30000, 45000),
  R("bosch", "fridge", "builtin", "Built-in fridge-freezer", "ثلاجة بلت إن", 60000, 110000), R("bosch", "hood", "chimney", "Chimney hood 90 cm", "شفاط مدخنة ٩٠ سم", 15000, 30000),
  R("bosch", "microwave", "builtin", "Built-in microwave", "ميكروويف بلت إن", 18000, 30000),
  R("beko", "fridge", "top", "No-frost fridge", "ثلاجة نوفروست", 25000, 36000), R("beko", "washer", "front", "Automatic washer 8 kg", "غسالة أوتوماتيك ٨ كجم", 20000, 30000),
  R("beko", "dishwasher", "slim", "Slim dishwasher 45 cm", "غسالة أطباق رفيعة ٤٥ سم", 20000, 28000), R("beko", "cooker", "free60", "Gas cooker 60 cm", "بوتاجاز ٦٠ سم", 13000, 20000),
  R("whitewhale", "fridge", "top", "Fridge 16 ft", "ثلاجة ١٦ قدم", 21000, 28000), R("whitewhale", "washer", "front", "Automatic washer 7 kg", "غسالة أوتوماتيك ٧ كجم", 16000, 22000),
  R("whitewhale", "cooker", "free60", "Gas cooker 60 cm", "بوتاجاز ٦٠ سم", 10000, 15000),
  // Lighting
  R("philips", "spotLights", "3", "LED downlights (set of 3)", "سبوتات LED (٣)", 600, 1500), R("philips", "spotLights", "5", "LED downlights (set of 5)", "سبوتات LED (٥)", 1000, 2500),
  R("philips", "spotLights", "strip", "LED strip for gypsum cove", "شريط LED لبيت النور", 800, 2000), R("philips", "pendant", "linear", "Linear LED pendant", "إضاءة معلقة LED طولية", 3500, 9000),
  R("philips", "ceilingFan", "", "Ceiling fan with light", "مروحة سقف بإضاءة", 4000, 9000),
  // Outdoor, stairs, elevators
  R("nursery", "lawn", "natural", "Paspalum grass rolls (per m²)", "نجيل باسبالم رولات (للمتر)", 70, 160), R("nursery", "tree", "shade", "Shade tree (Ficus) installed", "شجرة ظل (فيكس) مزروعة", 1500, 6000),
  R("nursery", "tree", "palm", "Washingtonia palm", "نخلة واشنطونيا", 3000, 12000), R("nursery", "tree", "olive", "Olive tree", "شجرة زيتون", 2500, 9000),
  R("nursery", "planter", "", "Planter box with plants", "حوض زرع بنباتات", 2500, 8000), R("nursery", "hedge", "hedge", "Hedge (Ficus / Duranta) per metre", "سياج نباتي (فيكس / ديورانتا) للمتر", 400, 1200),
  R("artgrass", "lawn", "artificial", "Artificial turf 30–40 mm (per m²)", "نجيل صناعي ٣٠–٤٠ مم (للمتر)", 280, 750),
  R("pergola", "pergola", "wood", "Wooden pergola 3 × 3 m", "برجولة خشب ٣ × ٣ م", 25000, 60000), R("pergola", "pergola", "alu", "Aluminium louvred pergola", "برجولة ألوميتال بشرائح متحركة", 70000, 160000),
  R("pergola", "outdoorSofa", "", "Rattan outdoor seating set", "جلسة راتان خارجية", 15000, 45000), R("pergola", "outdoorDining", "", "Outdoor dining set (4)", "سفرة خارجية (٤)", 12000, 35000),
  R("pergola", "swing", "", "Hanging swing chair", "مرجيحة معلقة", 6000, 15000), R("pergola", "umbrella", "", "Garden umbrella", "شمسية حديقة", 4000, 15000),
  R("pergola", "bbq", "charcoal", "Built-in BBQ counter", "ركن شواء مبني", 18000, 45000), R("pergola", "hedge", "wood", "Wooden fence per metre", "سور خشب للمتر", 1500, 3500),
  R("pools", "pool", "plunge", "Plunge pool 3 × 2 m", "حمام سباحة صغير ٣ × ٢ م", 250000, 600000), R("pools", "pool", "jacuzzi", "Outdoor jacuzzi", "جاكوزي خارجي", 120000, 350000),
  R("stairco", "staircase", "straight", "Marble treads + glass handrail (per step)", "درج رخام + درابزين زجاج (للدرجة)", 2500, 6000), R("stairco", "staircase", "l", "L-shaped stair in granite (per step)", "سلم L جرانيت (للدرجة)", 2800, 6500),
  R("stairco", "staircase", "u", "U-shaped stair in wood (per step)", "سلم U خشب (للدرجة)", 3500, 8000), R("ironwork", "staircase", "spiral", "Steel spiral staircase", "سلم حلزوني حديد", 45000, 120000),
  R("ironwork", "staircase", "straight", "Steel stringer stair with wood treads (per step)", "سلم حديد بدرج خشب (للدرجة)", 3000, 7000),
];

/** Products for room items, from the merchant table. */
function itemProducts(): CatProduct[] {
  const out: CatProduct[] = [];
  ROWS.forEach(([merchant, kind, variant, en, ar, lo, hi], i) => {
    const c = catalogItem(kind);
    if (!c) return;
    out.push({
      id: `p-${merchant}-${kind}-${i}`, merchant, section: sectionForItem(c.group, kind), kind, variant: variant || undefined,
      name: [en, ar], colors: c.colors ?? [], price: [lo, hi], unit: UNIT[kind] ?? (kind === "sofa" || kind === "bedDouble" ? SET : PC),
    });
  });
  // Elevator companies quote per project.
  for (const m of ["schindler", "kone", "otis", "locallift"]) {
    out.push({ id: `p-${m}-elevator-shaft`, merchant: m, section: "elevator", kind: "elevator", variant: "shaft", name: ["Home elevator, enclosed shaft", "مصعد منزلي ببئر مغلق"], colors: [], price: null, unit: SET, note: ["Price by quotation after a site survey", "السعر بعرض بعد المعاينة"] });
    out.push({ id: `p-${m}-elevator-glass`, merchant: m, section: "elevator", kind: "elevator", variant: "glass", name: ["Panoramic glass home elevator", "مصعد منزلي زجاج بانوراما"], colors: [], price: null, unit: SET, note: ["Price by quotation after a site survey", "السعر بعرض بعد المعاينة"] });
  }
  return out;
}

/** Products for surfaces (paint, floors, wall tiles), from the finishes list. */
function surfaceProducts(): CatProduct[] {
  return FINISHES.map((f) => ({
    id: `f-${f.id}`, merchant: f.provider, section: f.surface === "wall" ? "paint" as const : f.surface === "floor" ? "floor" as const : "wallTile" as const,
    kind: "surface", surface: f.surface, finishId: f.id, tex: f.tex, name: f.line,
    colors: f.shades.map((x) => ({ hex: x.hex, name: x.name })), price: f.price, unit: f.unit,
    ...(f.sizeCm ? { note: [`${f.sizeCm[0]} × ${f.sizeCm[1]} cm`, `${f.sizeCm[0]} × ${f.sizeCm[1]} سم`] as Bi } : {}),
  }));
}

let BUILT: CatProduct[] | null = null;
/** Every built-in product. */
export function builtInProducts(): CatProduct[] {
  BUILT ??= [...itemProducts(), ...surfaceProducts()];
  return BUILT;
}

/** Built-in products plus those admins and shops added, minus the ones admins hid. */
export function allProducts(extra: Product[], hidden: string[] = []): CatProduct[] {
  const hide = new Set(hidden);
  const added: CatProduct[] = extra.map((p) => {
    const c = p.kind.startsWith("surface:") ? undefined : catalogItem(p.kind);
    const surface = p.kind.startsWith("surface:") ? (p.kind.slice(8) as Surface) : undefined;
    return {
      id: p.id, merchant: p.merchant, kind: surface ? "surface" : p.kind, variant: p.variant, surface,
      section: surface ? (surface === "wall" ? "paint" : surface === "floor" ? "floor" : "wallTile") : c ? sectionForItem(c.group, p.kind) : "furniture",
      name: p.name, colors: [{ hex: p.color, name: p.colorName ?? ["Colour", "اللون"] }], price: p.price, unit: p.unit, image: p.image,
      tex: p.finish?.tex as TexKind | undefined, owner: p.owner, custom: true,
    };
  });
  return [...added, ...builtInProducts()].filter((p) => !hide.has(p.id));
}

/** Merchant name from the built-in list or an admin-added merchant. */
export function merchantName(id: string, extra: Merchant[]): Bi {
  const p = PROVIDERS.find((x) => x.id === id);
  if (p) return p.name;
  const m = extra.find((x) => x.id === id);
  return m ? m.name : [id, id];
}

/** Sections in the order the catalogue shows them. */
export const CATALOG_SECTIONS: Section[] = ["furniture", "kitchen", "appliance", "sanitary", "lighting", "carpet", "paint", "floor", "wallTile", "outdoor", "stairs", "elevator"];

/** Kinds that appear in a section (for the type filter). */
export function kindsIn(section: Section): string[] {
  return CATALOG.filter((c) => c.group !== "mine" && sectionForItem(c.group, c.id) === section).map((c) => c.id);
}
