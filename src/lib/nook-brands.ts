// Local Egyptian providers and their finishes (paint, floor tiles, wall tiles),
// plus brand choices for furniture, carpets, kitchens, sanitaryware and
// appliances. Prices are rough 2026 guides for planning only; shades are the
// nearest on-screen tone — the exact code is matched at the store's tinting
// machine or showroom.
import type { Bi, ItemGroup, RoomType } from "@/lib/nook-catalog";
import type { TexKind } from "@/lib/nook-textures";

export type Section = "paint" | "floor" | "wallTile" | "furniture" | "carpet" | "kitchen" | "sanitary" | "appliance" | "lighting" | "outdoor" | "stairs" | "elevator";

export interface Provider { id: string; name: Bi; sections: Section[]; note: Bi }

export const PROVIDERS: Provider[] = [
  // Paint
  { id: "jotun", name: ["Jotun", "جوتن"], sections: ["paint"], note: ["Premium range (Fenomastic); wide dealer and tinting network.", "الفئة الأعلى (فينوماستيك)؛ شبكة موزعين وتلوين واسعة."] },
  { id: "glc", name: ["GLC", "جي إل سي GLC"], sections: ["paint"], note: ["Most common in mid-range flats (Super Dyton, Gltex).", "الأكثر انتشارًا في الشقق المتوسطة (سوبر دايتون، جلتكس)."] },
  { id: "scib", name: ["SCIB", "سكيب"], sections: ["paint"], note: ["Widely available with many ranges.", "متوفرة على نطاق واسع ولها تشكيلات متعددة."] },
  { id: "sipes", name: ["Sipes", "سايبس"], sections: ["paint"], note: ["Published factory price list (Sai Tone, Bond 2000).", "لها قائمة أسعار مصنع منشورة (ساي تون، بوند 2000)."] },
  // Tiles and stone
  { id: "cleopatra", name: ["Ceramica Cleopatra", "سيراميكا كليوباترا"], sections: ["floor", "wallTile"], note: ["Large range of ceramic and porcelain, all budgets.", "تشكيلة كبيرة من السيراميك والبورسلين لكل الميزانيات."] },
  { id: "royal", name: ["Royal Ceramica", "رويال سيراميكا"], sections: ["floor", "wallTile"], note: ["Large-format and marble-look porcelain.", "بورسلين مقاسات كبيرة وشكل رخام."] },
  { id: "gemma", name: ["Gemma", "جيما"], sections: ["floor", "wallTile"], note: ["Porcelain including wood-look planks.", "بورسلين منها شكل الخشب."] },
  { id: "prima", name: ["Ceramica Prima", "سيراميكا بريما"], sections: ["floor", "wallTile"], note: ["Good-value ceramic for floors and walls.", "سيراميك اقتصادي للأرضيات والحوائط."] },
  { id: "lecico", name: ["Lecico", "ليسيكو"], sections: ["wallTile", "sanitary"], note: ["Wall tiles and sanitaryware.", "سيراميك حوائط وأدوات صحية."] },
  { id: "marbleyard", name: ["Shaq El Thoban marble yards", "مصانع رخام شق الثعبان"], sections: ["floor"], note: ["Egyptian marble: Galala, Sylvia, Breccia.", "رخام مصري: جلالة، سيلفيا، بريشيا."] },
  { id: "flooring", name: ["HDF flooring showroom", "معرض أرضيات HDF"], sections: ["floor"], note: ["Click-fit laminate; ask for 8 mm AC4 or better.", "باركيه بالتعشيق؛ اطلب ٨ مم AC4 أو أعلى."] },
  // Furniture, carpets, kitchens
  { id: "ikea", name: ["IKEA Egypt", "إيكيا مصر"], sections: ["furniture", "kitchen", "lighting", "carpet"], note: ["Flat-pack furniture, kitchens and lighting.", "أثاث مفكك ومطابخ وإضاءة."] },
  { id: "homecentre", name: ["Home Centre", "هوم سنتر"], sections: ["furniture", "carpet", "lighting"], note: ["Ready furniture and décor in malls.", "أثاث جاهز وديكور في المولات."] },
  { id: "inandout", name: ["In & Out Furniture", "إن آند آوت"], sections: ["furniture"], note: ["Modern living and bedroom sets.", "أطقم معيشة ونوم مودرن."] },
  { id: "hub", name: ["Hub Furniture", "هب فرنيتشر"], sections: ["furniture", "kitchen"], note: ["Furniture and kitchens to order.", "أثاث ومطابخ حسب الطلب."] },
  { id: "damietta", name: ["Damietta workshops", "ورش دمياط"], sections: ["furniture", "kitchen"], note: ["Made-to-measure wood furniture; agree drawings and wood type in writing.", "أثاث خشب حسب المقاس؛ اتفق على الرسومات ونوع الخشب كتابةً."] },
  { id: "oriental", name: ["Oriental Weavers", "السجاد الشرقي (أوريينتال ويفرز)"], sections: ["carpet"], note: ["Rugs and wall-to-wall carpet.", "سجاد وموكيت."] },
  { id: "mac", name: ["MAC Carpet", "ماك للسجاد"], sections: ["carpet"], note: ["Rugs and carpets.", "سجاد وموكيت."] },
  { id: "workshop", name: ["Local kitchen workshop", "ورشة مطابخ محلية"], sections: ["kitchen"], note: ["MDF, HPL, acrylic or aluminium to measure.", "MDF أو HPL أو أكريليك أو ألوميتال حسب المقاس."] },
  // Sanitary
  { id: "ideal", name: ["Ideal Standard", "إيديال ستاندرد"], sections: ["sanitary"], note: ["Toilets, basins and mixers.", "قواعد وأحواض وخلاطات."] },
  { id: "duravit", name: ["Duravit", "دورافيت"], sections: ["sanitary"], note: ["Higher-end sanitaryware.", "أدوات صحية فئة أعلى."] },
  { id: "grohe", name: ["Grohe", "جروهي"], sections: ["sanitary", "kitchen"], note: ["Mixers and concealed cisterns.", "خلاطات وسيفونات مدفونة."] },
  // Appliances and lighting
  { id: "fresh", name: ["Fresh", "فريش"], sections: ["appliance"], note: ["Egyptian-made cookers, fridges and washers.", "بوتاجازات وثلاجات وغسالات صناعة مصرية."] },
  { id: "tornado", name: ["Tornado", "تورنيدو"], sections: ["appliance"], note: ["Appliances and air-conditioners.", "أجهزة منزلية وتكييفات."] },
  { id: "lg", name: ["LG", "إل جي"], sections: ["appliance"], note: ["Fridges, washers, TVs and ACs.", "ثلاجات وغسالات وشاشات وتكييفات."] },
  { id: "samsung", name: ["Samsung", "سامسونج"], sections: ["appliance"], note: ["Fridges, washers and TVs.", "ثلاجات وغسالات وشاشات."] },
  { id: "zanussi", name: ["Zanussi", "زانوسي"], sections: ["appliance"], note: ["Cookers, washers and built-in units.", "بوتاجازات وغسالات وأجهزة بلت إن."] },
  { id: "unionaire", name: ["Unionaire", "يونيون إير"], sections: ["appliance"], note: ["Air-conditioners and appliances.", "تكييفات وأجهزة."] },
  { id: "carrier", name: ["Carrier", "كاريير"], sections: ["appliance"], note: ["Air-conditioners.", "تكييفات."] },
  { id: "philips", name: ["Philips lighting", "إضاءة فيليبس"], sections: ["lighting"], note: ["LED spots, strips and bulbs.", "سبوتات وشرائط ولمبات LED."] },
  { id: "kiriazi", name: ["Kiriazi", "كريازي"], sections: ["appliance"], note: ["Egyptian-made fridges, freezers, cookers and washers.", "ثلاجات وديب فريزر وبوتاجازات وغسالات صناعة مصرية."] },
  { id: "olympic", name: ["Olympic Electric", "أوليمبيك إلكتريك"], sections: ["appliance"], note: ["Water heaters, washers and cookers.", "سخانات وغسالات وبوتاجازات."] },
  { id: "ariston", name: ["Ariston", "أريستون"], sections: ["appliance"], note: ["Electric and gas water heaters.", "سخانات كهرباء وغاز."] },
  { id: "sharp", name: ["Sharp El Araby", "شارب العربي"], sections: ["appliance"], note: ["ACs, fridges, washers, TVs and microwaves.", "تكييفات وثلاجات وغسالات وشاشات وميكروويف."] },
  { id: "bosch", name: ["Bosch", "بوش"], sections: ["appliance"], note: ["Built-in ovens and hobs, dishwashers, washers.", "أفران ومسطحات بلت إن، غسالات أطباق وملابس."] },
  { id: "beko", name: ["Beko", "بيكو"], sections: ["appliance"], note: ["Fridges, washers, dishwashers and cookers.", "ثلاجات وغسالات وغسالات أطباق وبوتاجازات."] },
  { id: "whitewhale", name: ["White Whale", "وايت ويل"], sections: ["appliance"], note: ["Egyptian fridges, washers and cookers.", "ثلاجات وغسالات وبوتاجازات مصرية."] },
  { id: "interlock", name: ["Interlock & paving supplier", "مورد إنترلوك وبلاط خارجي"], sections: ["floor", "outdoor"], note: ["Interlock pavers, kerbs and outdoor tiles.", "إنترلوك وبردورات وبلاط خارجي."] },
  { id: "wpc", name: ["WPC decking supplier", "مورد ديك WPC"], sections: ["floor", "outdoor"], note: ["Wood-plastic decking that doesn't rot or need oiling.", "ديك خشب بلاستيك لا يتعفن ولا يحتاج زيت."] },
  // Garden, stairs and elevators
  { id: "nursery", name: ["Local plant nursery", "مشتل محلي"], sections: ["outdoor"], note: ["Plants, natural grass and trees; ask about irrigation.", "نباتات ونجيل طبيعي وأشجار؛ اسأل عن الري."] },
  { id: "artgrass", name: ["Artificial grass supplier", "مورد نجيل صناعي"], sections: ["outdoor"], note: ["Artificial turf 20–40 mm; ask for UV-stable yarn.", "نجيل صناعي ٢٠–٤٠ مم؛ اطلب خيوطًا مقاومة للشمس."] },
  { id: "pergola", name: ["Pergola & outdoor furniture workshop", "ورشة برجولات وأثاث خارجي"], sections: ["outdoor", "furniture"], note: ["Wood or aluminium pergolas, rattan seating.", "برجولات خشب أو ألوميتال وجلسات راتان."] },
  { id: "pools", name: ["Pool builder", "شركة حمامات سباحة"], sections: ["outdoor"], note: ["Small plunge pools and jacuzzis; needs structural approval.", "حمامات صغيرة وجاكوزي؛ تحتاج موافقة إنشائية."] },
  { id: "stairco", name: ["Marble & wood stair makers", "ورش سلالم رخام وخشب"], sections: ["stairs"], note: ["Marble, granite or wood treads; glass or metal handrails.", "درجات رخام أو جرانيت أو خشب؛ دربزين زجاج أو حديد."] },
  { id: "ironwork", name: ["Ironwork & handrail workshop", "ورشة حدادة ودرابزين"], sections: ["stairs"], note: ["Steel handrails and balustrades to measure.", "درابزين حديد ومشغولات حسب المقاس."] },
  { id: "schindler", name: ["Schindler Egypt", "شندلر مصر"], sections: ["elevator"], note: ["Home lifts; price on quotation.", "مصاعد منزلية؛ السعر بعرض."] },
  { id: "kone", name: ["KONE Egypt", "كوني مصر"], sections: ["elevator"], note: ["Passenger and home lifts.", "مصاعد ركاب ومنزلية."] },
  { id: "otis", name: ["Otis Egypt", "أوتيس مصر"], sections: ["elevator"], note: ["Passenger and home lifts.", "مصاعد ركاب ومنزلية."] },
  { id: "locallift", name: ["Local lift installer", "مركّب مصاعد محلي"], sections: ["elevator"], note: ["Hydraulic home lifts; check maintenance contract.", "مصاعد منزلية هيدروليك؛ اسأل عن عقد الصيانة."] },
];

export const provider = (id: string | undefined) => PROVIDERS.find((p) => p.id === id);
export const providersFor = (s: Section) => PROVIDERS.filter((p) => p.sections.includes(s));

/** Where a store search opens (works in any browser, no partner API needed). */
export const shopLink = (p: Provider, what: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(`${p.name[0]} ${what} Egypt`)}`;

// ---------- Surface finishes ----------

export type Surface = "wall" | "floor" | "tile";
export interface Shade { name: Bi; hex: string }
export interface Finish {
  id: string;
  provider: string;
  surface: Surface;
  line: Bi;
  /** Texture style used in 3D, and the real tile size in centimetres (long side). */
  tex: TexKind | "paint";
  sizeCm?: [number, number];
  shades: Shade[];
  /** Rough price range in EGP per unit; null means "ask the store". */
  price: [number, number] | null;
  unit: Bi;
  /** Paint: m² a unit covers in two coats. Tiles: unit is m². */
  cover?: number;
  wet?: boolean;
}

// Neutral paint tones that every brand tints; the exact code is chosen on the fan deck.
const PAINT_SHADES: Shade[] = [
  { name: ["Warm white", "أبيض دافئ"], hex: "#f4efe6" },
  { name: ["Ivory", "عاجي"], hex: "#efe6d2" },
  { name: ["Sand beige", "بيج رملي"], hex: "#e6d6bd" },
  { name: ["Greige", "رمادي بيج"], hex: "#d4cdc2" },
  { name: ["Soft grey", "رمادي فاتح"], hex: "#d9dcdc" },
  { name: ["Sage green", "أخضر مريمية"], hex: "#c9d3c0" },
  { name: ["Mist blue", "أزرق ضبابي"], hex: "#cdd9e0" },
  { name: ["Terracotta", "طوبي"], hex: "#c98a6b" },
  { name: ["Blush", "وردي هادئ"], hex: "#ead3cb" },
  { name: ["Olive", "زيتوني"], hex: "#9c9a73" },
  { name: ["Navy", "كحلي"], hex: "#3d4a5c" },
  { name: ["Charcoal", "فحمي"], hex: "#4a4a48" },
  { name: ["Pure white", "أبيض ناصع"], hex: "#f8f8f5" }, { name: ["Linen", "كتاني"], hex: "#ede4d3" }, { name: ["Mushroom", "مشروم"], hex: "#c8bba8" },
  { name: ["Taupe", "توب"], hex: "#a89a89" }, { name: ["Latte", "لاتيه"], hex: "#c9a98a" }, { name: ["Camel", "جملي"], hex: "#b88a5c" },
  { name: ["Dove grey", "رمادي حمامي"], hex: "#c4c4c0" }, { name: ["Slate", "أردوازي"], hex: "#6f7a80" }, { name: ["Graphite", "جرافيت"], hex: "#555a5e" },
  { name: ["Mint", "نعناعي"], hex: "#cfe3d4" }, { name: ["Eucalyptus", "أوكالبتوس"], hex: "#a6b8a0" }, { name: ["Forest green", "أخضر غابات"], hex: "#4f6b4f" },
  { name: ["Emerald", "زمردي"], hex: "#2f6b5a" }, { name: ["Sky blue", "أزرق سماوي"], hex: "#bfd8e8" }, { name: ["Powder blue", "أزرق بودرة"], hex: "#a9bfd1" },
  { name: ["Denim", "دنيم"], hex: "#5d7894" }, { name: ["Petrol", "بترولي"], hex: "#2f5961" }, { name: ["Peach", "خوخي"], hex: "#f1cdb3" },
  { name: ["Apricot", "مشمشي"], hex: "#e8b48a" }, { name: ["Coral", "مرجاني"], hex: "#e0907a" }, { name: ["Clay", "طيني"], hex: "#b77b62" },
  { name: ["Rust", "صدئي"], hex: "#9c4f33" }, { name: ["Mustard", "مسطردة"], hex: "#cc9f3f" }, { name: ["Butter yellow", "أصفر زبدي"], hex: "#f2e2a6" },
  { name: ["Lavender", "لافندر"], hex: "#cbc3dc" }, { name: ["Mauve", "موف"], hex: "#a88a9b" }, { name: ["Dusty pink", "وردي مطفي"], hex: "#d8b2ad" },
  { name: ["Chocolate", "شوكولاتة"], hex: "#5b4033" }, { name: ["Burgundy", "نبيتي"], hex: "#6e2f3a" }, { name: ["Soft black", "أسود ناعم"], hex: "#2d2d2c" },
];
const CEILING: Shade[] = [{ name: ["Ceiling white", "أبيض أسقف"], hex: "#fbfaf6" }, { name: ["Soft white", "أبيض ناعم"], hex: "#f5f2ea" }];
const TILE_LIGHT: Shade[] = [
  { name: ["White", "أبيض"], hex: "#f1efeb" }, { name: ["Cream", "كريمي"], hex: "#e9dfcc" },
  { name: ["Beige", "بيج"], hex: "#d9c8ad" }, { name: ["Light grey", "رمادي فاتح"], hex: "#cfcfcc" },
  { name: ["Dark grey", "رمادي غامق"], hex: "#7b7c7d" },
];
const MARBLE: Shade[] = [
  { name: ["Calacatta white", "أبيض كالاكاتا"], hex: "#f3f0ea" }, { name: ["Crema", "كريما"], hex: "#e8dcc6" },
  { name: ["Grey vein", "رمادي معرّق"], hex: "#cfcdc9" },
];
const WOOD: Shade[] = [
  { name: ["Natural oak", "بلوط طبيعي"], hex: "#c9a77c" }, { name: ["Honey", "عسلي"], hex: "#b98b5a" },
  { name: ["Walnut", "جوز"], hex: "#7a5236" }, { name: ["Ash grey", "رمادي رماد"], hex: "#a39b90" },
];
const TILE_MORE: Shade[] = [...TILE_LIGHT_BASE(), { name: ["Ivory", "عاجي"], hex: "#ece3cf" }, { name: ["Sand", "رملي"], hex: "#d6c3a3" }, { name: ["Taupe", "توب"], hex: "#a99c8c" }, { name: ["Anthracite", "أنثراسايت"], hex: "#4b4d50" }, { name: ["Black", "أسود"], hex: "#2b2b2b" }];
const COLOUR_TILES: Shade[] = [
  { name: ["White", "أبيض"], hex: "#f3f2ee" }, { name: ["Sage", "مريمية"], hex: "#a9b8a0" }, { name: ["Navy", "كحلي"], hex: "#33465c" }, { name: ["Terracotta", "طوبي"], hex: "#c07a5a" },
  { name: ["Blush", "وردي"], hex: "#e3c2b8" }, { name: ["Emerald", "زمردي"], hex: "#2f6b5a" }, { name: ["Black", "أسود"], hex: "#2b2b2b" }, { name: ["Sky", "سماوي"], hex: "#b8d2e0" },
];
const CONCRETE: Shade[] = [{ name: ["Light grey", "رمادي فاتح"], hex: "#cfcdc8" }, { name: ["Mid grey", "رمادي متوسط"], hex: "#a6a39d" }, { name: ["Anthracite", "أنثراسايت"], hex: "#5b5c5d" }, { name: ["Warm beige", "بيج دافئ"], hex: "#cbbfae" }];
const TERRAZZO: Shade[] = [{ name: ["White chips", "أبيض مع حبيبات"], hex: "#ece9e3" }, { name: ["Grey", "رمادي"], hex: "#c5c4c0" }, { name: ["Pink", "وردي"], hex: "#e6cfc6" }, { name: ["Green", "أخضر"], hex: "#c9d3c3" }];
const OUTDOOR: Shade[] = [{ name: ["Sand", "رملي"], hex: "#d6c6a8" }, { name: ["Grey", "رمادي"], hex: "#a9a7a2" }, { name: ["Terracotta", "طوبي"], hex: "#b8714f" }, { name: ["Charcoal", "فحمي"], hex: "#56585a" }];
const GRASS: Shade[] = [{ name: ["Fresh green", "أخضر طازج"], hex: "#6f9e4f" }, { name: ["Deep green", "أخضر غامق"], hex: "#4f7d3a" }, { name: ["Olive green", "أخضر زيتوني"], hex: "#7d8f4a" }];
const DECK: Shade[] = [{ name: ["Teak", "تيك"], hex: "#9a6b45" }, { name: ["Walnut", "جوز"], hex: "#6e4b33" }, { name: ["Grey", "رمادي"], hex: "#8d8a84" }];
function TILE_LIGHT_BASE(): Shade[] {
  return [
    { name: ["White", "أبيض"], hex: "#f1efeb" }, { name: ["Cream", "كريمي"], hex: "#e9dfcc" },
    { name: ["Beige", "بيج"], hex: "#d9c8ad" }, { name: ["Light grey", "رمادي فاتح"], hex: "#cfcfcc" },
    { name: ["Dark grey", "رمادي غامق"], hex: "#7b7c7d" },
  ];
}
const EG_MARBLE: Shade[] = [
  { name: ["Galala (cream)", "جلالة (كريمي)"], hex: "#e9dcc3" }, { name: ["Sylvia (beige)", "سيلفيا (بيج)"], hex: "#d8c29c" },
  { name: ["Breccia (brown)", "بريشيا (بني)"], hex: "#a9846a" },
];

const M2: Bi = ["m²", "م²"];
const BUCKET: Bi = ["bucket (≈9 L)", "بستلة (≈٩ لتر)"];

export const FINISHES: Finish[] = [
  // Wall paint — prices from published 2026 lists and market reports (per large bucket).
  { id: "jotun-feno-matt", provider: "jotun", surface: "wall", line: ["Fenomastic — matt emulsion", "فينوماستيك — بلاستيك مط"], tex: "paint", shades: PAINT_SHADES, price: [1800, 2000], unit: BUCKET, cover: 45 },
  { id: "jotun-feno-silk", provider: "jotun", surface: "wall", line: ["Fenomastic Silk — washable, semi-gloss", "فينوماستيك حرير — قابل للغسيل نصف لامع"], tex: "paint", shades: PAINT_SHADES, price: [2100, 2200], unit: BUCKET, cover: 45, wet: true },
  { id: "glc-3030", provider: "glc", surface: "wall", line: ["Super Dyton 3030 — interior matt", "سوبر دايتون 3030 — مطفي داخلي"], tex: "paint", shades: PAINT_SHADES, price: [350, 450], unit: BUCKET, cover: 40 },
  { id: "glc-7070", provider: "glc", surface: "wall", line: ["Dyton 7070 — acrylic semi-gloss", "دايتون 7070 — أكريليك نصف لمعة"], tex: "paint", shades: PAINT_SHADES, price: [1200, 1350], unit: BUCKET, cover: 45, wet: true },
  { id: "scib-plastic", provider: "scib", surface: "wall", line: ["Plastic emulsion — matt", "بلاستيك — مط"], tex: "paint", shades: PAINT_SHADES, price: null, unit: BUCKET, cover: 40 },
  { id: "scib-washable", provider: "scib", surface: "wall", line: ["Washable acrylic — semi-gloss", "أكريليك قابل للغسيل — نصف لمعة"], tex: "paint", shades: PAINT_SHADES, price: null, unit: BUCKET, cover: 45, wet: true },
  { id: "sipes-700", provider: "sipes", surface: "wall", line: ["Sai Tone 700 — premium matt", "ساي تون 700 — مط فائق الجودة"], tex: "paint", shades: PAINT_SHADES, price: [1040, 1100], unit: BUCKET, cover: 45 },
  { id: "sipes-bond", provider: "sipes", surface: "wall", line: ["Bond 2000 — acrylic semi-gloss", "بوند 2000 — أكريليك نصف لمعة"], tex: "paint", shades: PAINT_SHADES, price: [1400, 1450], unit: BUCKET, cover: 42, wet: true },
  // Floors
  { id: "cleo-porc-60", provider: "cleopatra", surface: "floor", line: ["Porcelain matt 60×60", "بورسلين مط 60×60"], tex: "tiles", sizeCm: [60, 60], shades: TILE_LIGHT, price: [450, 750], unit: M2 },
  { id: "cleo-cer-40", provider: "cleopatra", surface: "floor", line: ["Floor ceramic 40×40", "سيراميك أرضيات 40×40"], tex: "tiles", sizeCm: [40, 40], shades: TILE_LIGHT, price: [250, 400], unit: M2, wet: true },
  { id: "royal-marble-120", provider: "royal", surface: "floor", line: ["Marble-look porcelain 60×120", "بورسلين شكل رخام 60×120"], tex: "marble", sizeCm: [120, 60], shades: MARBLE, price: [900, 1500], unit: M2 },
  { id: "royal-porc-60", provider: "royal", surface: "floor", line: ["Glossy porcelain 60×60", "بورسلين لامع 60×60"], tex: "tiles", sizeCm: [60, 60], shades: TILE_LIGHT, price: [500, 850], unit: M2 },
  { id: "gemma-wood", provider: "gemma", surface: "floor", line: ["Wood-look porcelain 20×120", "بورسلين شكل خشب 20×120"], tex: "planks", sizeCm: [120, 20], shades: WOOD, price: [600, 1000], unit: M2, wet: true },
  { id: "prima-cer-45", provider: "prima", surface: "floor", line: ["Anti-slip ceramic 45×45", "سيراميك مانع للانزلاق 45×45"], tex: "tiles", sizeCm: [45, 45], shades: TILE_LIGHT, price: [220, 380], unit: M2, wet: true },
  { id: "yard-marble", provider: "marbleyard", surface: "floor", line: ["Egyptian marble slabs", "رخام مصري"], tex: "marble", sizeCm: [60, 60], shades: EG_MARBLE, price: [600, 1400], unit: M2 },
  { id: "hdf-8", provider: "flooring", surface: "floor", line: ["HDF laminate 8 mm", "باركيه HDF ٨ مم"], tex: "planks", sizeCm: [120, 20], shades: WOOD, price: [350, 700], unit: M2 },
  // Wall tiles (bathroom walls, kitchen splash-back)
  { id: "cleo-wall-30", provider: "cleopatra", surface: "tile", line: ["Wall ceramic 30×60", "سيراميك حوائط 30×60"], tex: "tiles", sizeCm: [60, 30], shades: TILE_LIGHT, price: [260, 420], unit: M2, wet: true },
  { id: "royal-wall-marble", provider: "royal", surface: "tile", line: ["Marble-look wall porcelain 60×120", "بورسلين حوائط شكل رخام 60×120"], tex: "marble", sizeCm: [120, 60], shades: MARBLE, price: [900, 1500], unit: M2, wet: true },
  { id: "gemma-subway", provider: "gemma", surface: "tile", line: ["Subway tile 7.5×15", "سيراميك ساب واي 7.5×15"], tex: "subway", sizeCm: [15, 7.5], shades: TILE_LIGHT, price: [450, 800], unit: M2, wet: true },
  { id: "prima-wall-25", provider: "prima", surface: "tile", line: ["Wall ceramic 25×40", "سيراميك حوائط 25×40"], tex: "tiles", sizeCm: [40, 25], shades: TILE_LIGHT, price: [200, 350], unit: M2, wet: true },
  { id: "lecico-wall", provider: "lecico", surface: "tile", line: ["Bathroom wall tile 30×60", "سيراميك حمامات 30×60"], tex: "tiles", sizeCm: [60, 30], shades: TILE_LIGHT, price: [280, 450], unit: M2, wet: true },
  ...moreFinishes(),
];

/** The wider range each merchant carries (line names are descriptive; showrooms name their series differently). */
function moreFinishes(): Finish[] {
  const out: Finish[] = [];
  const paint = (prov: string, id: string, en: string, ar: string, price: [number, number] | null, cover: number, wet = false, shades = PAINT_SHADES) =>
    out.push({ id: `${prov}-${id}`, provider: prov, surface: "wall", line: [en, ar], tex: "paint", shades, price, unit: BUCKET, cover, wet });
  for (const [prov, lo] of [["jotun", 1.0], ["glc", 0.45], ["scib", 0.5], ["sipes", 0.6]] as const) {
    const pr = (a: number, b: number): [number, number] => [Math.round(a * lo / 10) * 10, Math.round(b * lo / 10) * 10];
    paint(prov, "ceiling", "Ceiling white — flat", "أبيض أسقف — مط", pr(1100, 1400), 45, false, CEILING);
    paint(prov, "kb", "Kitchen & bath — anti-mould, washable", "مطابخ وحمامات — مضاد للعفن قابل للغسيل", pr(2000, 2400), 42, true);
    paint(prov, "velvet", "Velvet-touch — low sheen", "ملمس قطيفة — لمعة خفيفة", pr(2300, 2700), 44);
    paint(prov, "effect", "Decorative effect (stone or metallic look)", "دهانات ديكورية (شكل حجر أو معدني)", null, 20);
    paint(prov, "sealer", "Water-based sealer / primer", "سيلر مائي / برايمر", pr(700, 900), 60, false, CEILING);
  }
  const tile = (prov: string, id: string, surface: Surface, en: string, ar: string, tex: TexKind, sizeCm: [number, number], shades: Shade[], price: [number, number], wet = true) =>
    out.push({ id: `${prov}-${id}`, provider: prov, surface, line: [en, ar], tex, sizeCm, shades, price, unit: M2, wet });
  const tierOf: Record<string, number> = { cleopatra: 1, royal: 1.2, gemma: 1.05, prima: 0.8, lecico: 0.95 };
  for (const prov of ["cleopatra", "royal", "gemma", "prima", "lecico"]) {
    const k = tierOf[prov];
    const pr = (a: number, b: number): [number, number] => [Math.round(a * k / 10) * 10, Math.round(b * k / 10) * 10];
    if (prov !== "lecico") {
      tile(prov, "porc-matt-60", "floor", "Porcelain matt 60×60", "بورسلين مط 60×60", "tiles", [60, 60], TILE_MORE, pr(450, 750), false);
      tile(prov, "porc-gloss-60", "floor", "Polished porcelain 60×60", "بورسلين مصقول لامع 60×60", "tiles", [60, 60], TILE_MORE, pr(520, 850), false);
      tile(prov, "marble-60120", "floor", "Marble-look porcelain 60×120", "بورسلين شكل رخام 60×120", "marble", [120, 60], [...MARBLE, ...EG_MARBLE], pr(900, 1500), false);
      tile(prov, "wood-20120", "floor", "Wood-look porcelain plank 20×120", "بورسلين شكل خشب 20×120", "planks", [120, 20], WOOD, pr(600, 1000));
      tile(prov, "cement-60", "floor", "Cement-look porcelain 60×60", "بورسلين شكل أسمنت 60×60", "concrete", [60, 60], CONCRETE, pr(500, 850));
      tile(prov, "cer-40", "floor", "Floor ceramic 40×40", "سيراميك أرضيات 40×40", "tiles", [40, 40], TILE_MORE, pr(230, 380));
      tile(prov, "anti-45", "floor", "Anti-slip floor ceramic 45×45 (wet rooms)", "سيراميك مانع للانزلاق 45×45 (للأماكن الرطبة)", "tiles", [45, 45], TILE_MORE, pr(240, 400));
      tile(prov, "outdoor-3060", "floor", "Outdoor anti-slip porcelain 30×60 (R11)", "بورسلين خارجي مانع للانزلاق 30×60 (R11)", "pavers", [60, 30], OUTDOOR, pr(450, 800));
    }
    if (prov === "royal" || prov === "cleopatra") {
      tile(prov, "slab-120", "floor", "Large slab porcelain 120×120", "بورسلين بلاطات كبيرة 120×120", "marble", [120, 120], [...MARBLE, ...TILE_LIGHT], pr(1300, 2200), false);
      tile(prov, "terrazzo-60", "floor", "Terrazzo-look porcelain 60×60", "بورسلين شكل تيرازو 60×60", "terrazzo", [60, 60], TERRAZZO, pr(650, 1100), false);
    }
    tile(prov, "wall-3060", "tile", "Wall ceramic 30×60", "سيراميك حوائط 30×60", "tiles", [60, 30], TILE_MORE, pr(260, 420));
    tile(prov, "wall-2540", "tile", "Wall ceramic 25×40", "سيراميك حوائط 25×40", "tiles", [40, 25], TILE_MORE, pr(200, 340));
    tile(prov, "wall-3090", "tile", "Rectified wall tile 30×90", "سيراميك حوائط مشطوف 30×90", "tiles", [90, 30], TILE_MORE, pr(420, 700));
    tile(prov, "subway", "tile", "Subway tile 7.5×15", "سيراميك ساب واي 7.5×15", "subway", [15, 7.5], COLOUR_TILES, pr(450, 800));
    tile(prov, "hex", "tile", "Hexagon mosaic", "موزاييك سداسي", "hex", [10, 10], COLOUR_TILES, pr(700, 1300));
    tile(prov, "decor-20", "tile", "Patterned decor tile 20×20", "سيراميك ديكور منقوش 20×20", "smallTiles", [20, 20], COLOUR_TILES, pr(550, 950));
    tile(prov, "marble-wall", "tile", "Marble-look wall porcelain 60×120", "بورسلين حوائط شكل رخام 60×120", "marble", [120, 60], [...MARBLE, ...EG_MARBLE], pr(900, 1500));
  }
  tile("marbleyard", "granite", "floor", "Granite (Halayeb, Rosa, black)", "جرانيت (حلايب، روزا، أسود)", "marble", [60, 60], [{ name: ["Halayeb grey", "حلايب رمادي"], hex: "#9a9a98" }, { name: ["Rosa pink", "روزا"], hex: "#c9a59a" }, { name: ["Black", "أسود"], hex: "#2e2f31" }], [900, 1800], false);
  tile("marbleyard", "imported", "floor", "Imported marble (Carrara, Emperador)", "رخام مستورد (كرارة، إمبرادور)", "marble", [60, 60], [{ name: ["Carrara white", "أبيض كرارة"], hex: "#ecebe7" }, { name: ["Emperador brown", "إمبرادور بني"], hex: "#7a5a46" }], [2500, 6000], false);
  tile("flooring", "hdf-12", "floor", "HDF laminate 12 mm, AC5", "باركيه HDF ١٢ مم AC5", "planks", [120, 20], WOOD, [600, 1000], false);
  tile("flooring", "spc", "floor", "SPC vinyl plank (waterproof)", "أرضيات SPC فينيل (مقاومة للمياه)", "planks", [120, 18], WOOD, [700, 1200]);
  tile("flooring", "engineered", "floor", "Engineered oak parquet", "باركيه خشب طبيعي هندسي", "planks", [120, 19], WOOD, [2200, 4500], false);
  tile("interlock", "pavers", "floor", "Interlock pavers 6 cm", "إنترلوك ٦ سم", "pavers", [20, 10], OUTDOOR, [220, 380]);
  tile("interlock", "stone", "floor", "Outdoor stone tiles 40×40", "بلاط حجر خارجي 40×40", "pavers", [40, 40], OUTDOOR, [300, 600]);
  tile("wpc", "deck", "floor", "WPC decking boards", "ألواح ديك WPC", "deck", [220, 14], DECK, [1200, 2200]);
  tile("artgrass", "turf-30", "floor", "Artificial grass 30 mm", "نجيل صناعي ٣٠ مم", "grass", [200, 200], GRASS, [280, 550]);
  tile("artgrass", "turf-40", "floor", "Artificial grass 40 mm (dense)", "نجيل صناعي ٤٠ مم (كثيف)", "grass", [200, 200], GRASS, [450, 750]);
  tile("nursery", "lawn", "floor", "Natural grass rolls (Paspalum)", "نجيل طبيعي رولات (باسبالم)", "grass", [100, 100], GRASS, [70, 160]);
  return out;
}

export const finish = (id: string | undefined) => FINISHES.find((f) => f.id === id);
export const finishesFor = (s: Surface, prov?: string) => FINISHES.filter((f) => f.surface === s && (!prov || f.provider === prov));
export const surfaceProviders = (s: Surface) => PROVIDERS.filter((p) => FINISHES.some((f) => f.surface === s && f.provider === p.id));

/** A room's chosen finish for one surface: a product (or the owner's tile photo) and a shade. */
export interface Pick { p: string; c: string }
export interface RoomFinish { wall?: Pick; floor?: Pick; tile?: Pick }

export function cleanFinish(v: unknown): RoomFinish | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const ok = (x: unknown): x is Pick => !!x && typeof x === "object" && typeof (x as Pick).p === "string" && typeof (x as Pick).c === "string" && /^#[0-9a-f]{6}$/i.test((x as Pick).c);
  const f: RoomFinish = {};
  if (ok(o.wall)) f.wall = { p: o.wall.p, c: o.wall.c };
  if (ok(o.floor)) f.floor = { p: o.floor.p, c: o.floor.c };
  if (ok(o.tile)) f.tile = { p: o.tile.p, c: o.tile.c };
  return Object.keys(f).length ? f : undefined;
}

/** Which surfaces get wall tiles: whole bathroom walls, the kitchen splash-back. */
export const hasWallTiles = (t: RoomType) => t === "bathroom" || t === "kitchen";

// ---------- Brands for placed items ----------

export function sectionForItem(group: ItemGroup, kind: string): Section {
  if (kind === "rug" || kind === "curtains") return "carpet";
  if (kind === "pendant" || kind === "spotLights" || kind === "floorLamp") return "lighting";
  if (["cooker", "hood", "fridge", "dishwasher", "washer", "waterHeater", "ac", "tv", "microwave", "freezer", "dryer", "ceilingFan"].includes(kind)) return "appliance";
  if (kind === "staircase") return "stairs";
  if (kind === "elevator") return "elevator";
  if (group === "outdoor" || kind === "outdoorSofa") return "outdoor";
  if (group === "kitchen") return "kitchen";
  if (group === "bathroom") return "sanitary";
  if (group === "appliance") return "appliance";
  return "furniture";
}

export const sectionLabel: Record<Section, Bi> = {
  paint: ["Wall paint", "دهانات الحوائط"], floor: ["Floor", "الأرضيات"], wallTile: ["Wall tiles", "سيراميك الحوائط"],
  furniture: ["Furniture", "الأثاث"], carpet: ["Carpets & textiles", "السجاد والمفروشات"], kitchen: ["Kitchen units", "وحدات المطبخ"],
  sanitary: ["Sanitaryware", "الأدوات الصحية"], appliance: ["Appliances", "الأجهزة"], lighting: ["Lighting", "الإضاءة"],
  outdoor: ["Garden & outdoor", "الحديقة والخارج"], stairs: ["Stairs & handrails", "السلالم والدرابزين"], elevator: ["Elevators", "المصاعد"],
};
export const SECTIONS: { id: Section; label: Bi }[] = (Object.keys(sectionLabel) as Section[]).map((id) => ({ id, label: sectionLabel[id] }));

// ---------- Quantities and cost ----------

export interface FinishLine { room: string; surface: Surface; product: string; provider: string; shade: string; area: number; qty: number; unit: string; low: number | null; high: number | null }

const WINDOW_DOOR_DEDUCT = 0.12; // share of wall area taken by doors and windows

export function surfaceArea(s: Surface, r: { type: RoomType; width: number; length: number; height: number }) {
  const per = 2 * (r.width + r.length);
  if (s === "floor") return r.width * r.length;
  if (s === "tile") return r.type === "bathroom" ? per * r.height * (1 - WINDOW_DOOR_DEDUCT) : r.type === "kitchen" ? r.width * 0.65 : 0;
  const tiled = r.type === "bathroom" ? per * r.height : 0;
  return Math.max(0, (per * r.height - tiled) * (1 - WINDOW_DOOR_DEDUCT) + r.width * r.length); // walls + ceiling
}

/** How much of a finish a room needs, and roughly what it costs. */
export function finishNeed(f: Finish | undefined, s: Surface, room: { type: RoomType; width: number; length: number; height: number }) {
  const area = surfaceArea(s, room);
  if (!f) return { area, qty: Math.ceil(area * 1.1), unitIsBucket: false, low: null as number | null, high: null as number | null };
  if (f.cover) {
    const qty = Math.max(1, Math.ceil(area / f.cover));
    return { area, qty, unitIsBucket: true, low: f.price ? qty * f.price[0] : null, high: f.price ? qty * f.price[1] : null };
  }
  const qty = Math.ceil(area * 1.1 * 10) / 10; // +10% cuts and breakage
  return { area, qty, unitIsBucket: false, low: f.price ? qty * f.price[0] : null, high: f.price ? qty * f.price[1] : null };
}


const SURF_LABEL: Record<Surface, Bi> = { wall: ["Wall paint", "دهان الحوائط"], floor: ["Floor", "الأرضية"], tile: ["Wall tiles", "سيراميك الحوائط"] };

/** One shopping line per chosen finish, for the plan's tables and Excel export. */
export function finishLines(
  rooms: { name: string; type: RoomType; width: number; length: number; height: number; finish?: RoomFinish }[],
  lang: "en" | "ar",
  tileName: (id: string) => string | undefined,
): FinishLine[] {
  const L = (b: Bi) => b[lang === "ar" ? 1 : 0];
  const out: FinishLine[] = [];
  for (const r of rooms) {
    for (const s of ["wall", "floor", "tile"] as Surface[]) {
      const p = r.finish?.[s];
      if (!p || (s === "tile" && !hasWallTiles(r.type))) continue;
      const f = finish(p.p);
      const need = finishNeed(f, s, r);
      const mine = p.p.startsWith("mine:") ? tileName(p.p.slice(5)) : undefined;
      if (!f && !mine) continue;
      out.push({
        room: r.name, surface: s,
        product: f ? L(f.line) : (mine ?? ""),
        provider: f ? L(provider(f.provider)!.name) : L(["Your own tile", "بلاطتك الخاصة"]),
        shade: f ? L(f.shades.find((x) => x.hex === p.c)?.name ?? [p.c, p.c]) : "—",
        area: Math.round(need.area * 10) / 10, qty: need.qty,
        unit: need.unitIsBucket ? L(["buckets", "بستلة"]) : L(["m²", "م²"]),
        low: need.low, high: need.high,
      });
    }
  }
  return out;
}
export const surfaceLabel = (s: Surface, lang: "en" | "ar") => SURF_LABEL[s][lang === "ar" ? 1 : 0];
