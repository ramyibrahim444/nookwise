// Item types (variants), standard sizes and colours for the room catalogue,
// plus items for gardens, roofs, laundries, stairs and elevators.
// Sizes are metres: w across, d deep, h the item's own height.
import type { Bi, CatalogItem, Part, StdSize, Swatch, Tone, Variant } from "@/lib/nook-catalog";

const B = (w: number, h: number, d: number, x: number, y: number, z: number, t: Tone, ry?: number): Part => (ry === undefined ? ["box", w, h, d, x, y, z, t] : ["box", w, h, d, x, y, z, t, ry]);
const C = (w: number, h: number, x: number, y: number, z: number, t: Tone): Part => ["cyl", w, h, w, x, y, z, t];
const S = (w: number, h: number, d: number, x: number, y: number, z: number, t: Tone): Part => ["ball", w, h, d, x, y, z, t];
const sz = (id: string, en: string, ar: string, w: number, d: number, h: number): StdSize => ({ id, label: [en, ar], w, d, h });
const sw = (hex: string, en: string, ar: string): Swatch => ({ hex, name: [en, ar] });

export const FABRIC: Swatch[] = [
  sw("#c9bfae", "Oatmeal", "شوفان"), sw("#e8e1d4", "Cream", "كريمي"), sw("#8c8f91", "Grey", "رمادي"), sw("#3e4247", "Charcoal", "فحمي"),
  sw("#2f4a6b", "Navy", "كحلي"), sw("#6b7a4f", "Olive", "زيتوني"), sw("#5f7f7a", "Teal", "تركواز غامق"), sw("#b5603e", "Terracotta", "طوبي"),
  sw("#c99a3c", "Mustard", "مسطردة"), sw("#a35d6a", "Dusty rose", "وردي داكن"), sw("#8a5a3b", "Cognac leather", "جلد كونياك"), sw("#2b2b2b", "Black leather", "جلد أسود"),
];
export const WOODS: Swatch[] = [
  sw("#b08560", "Oak", "بلوط"), sw("#d2b48c", "Beech", "زان"), sw("#6e4b33", "Walnut", "جوز"), sw("#f4f2ee", "White", "أبيض"),
  sw("#cfd0cf", "Light grey", "رمادي فاتح"), sw("#4a4c50", "Anthracite", "أنثراسايت"), sw("#2b2d31", "Black", "أسود"),
];
export const KITCHEN_COLORS: Swatch[] = [
  sw("#b08560", "Oak HPL", "HPL بلوط"), sw("#f4f2ee", "White gloss acrylic", "أكريليك أبيض لامع"), sw("#d9cfc1", "Cashmere", "كشمير"),
  sw("#cfd0cf", "Light grey", "رمادي فاتح"), sw("#4a4c50", "Anthracite", "أنثراسايت"), sw("#2f4a6b", "Navy", "كحلي"),
  sw("#8a9a7b", "Sage green", "أخضر مريمية"), sw("#6e4b33", "Walnut veneer", "قشرة جوز"),
];
export const APPLIANCE_COLORS: Swatch[] = [
  sw("#f4f2ee", "White", "أبيض"), sw("#c3c8cd", "Stainless steel", "ستانلس ستيل"), sw("#a9afb5", "Silver", "فضي"), sw("#2b2d31", "Black", "أسود"), sw("#e9dfcc", "Beige", "بيج"),
];
export const STONE_COLORS: Swatch[] = [
  sw("#f3f0ea", "White marble", "رخام أبيض"), sw("#e9dcc3", "Galala marble", "رخام جلالة"), sw("#d8c29c", "Sylvia marble", "رخام سيلفيا"),
  sw("#2e2f31", "Black granite", "جرانيت أسود"), sw("#6e4b33", "Walnut wood", "خشب جوز"), sw("#b08560", "Oak wood", "خشب بلوط"), sw("#b9b5ad", "Concrete", "خرسانة"),
];
const SANITARY_COLORS: Swatch[] = [sw("#f4f2ee", "White", "أبيض"), sw("#e9e3d6", "Ivory", "عاجي"), sw("#2b2d31", "Matt black", "أسود مط"), sw("#9a9c9e", "Matt grey", "رمادي مط")];
const METAL: Swatch[] = [sw("#c9a24a", "Brushed brass", "نحاسي مطفي"), sw("#c3c8cd", "Chrome", "كروم"), sw("#2b2d31", "Matt black", "أسود مط")];

/** Options for existing catalogue items. `main` is the tone a chosen colour replaces. */
export const ITEM_OPTIONS: Record<string, { sizes?: StdSize[]; variants?: Variant[]; colors?: Swatch[]; main?: Tone; parts?: Part[] }> = {
  sofa: {
    main: "accent", colors: FABRIC,
    sizes: [sz("2", "2 seats · 160 cm", "مقعدين · ١٦٠ سم", 1.6, 0.9, 0.85), sz("3", "3 seats · 210 cm", "٣ مقاعد · ٢١٠ سم", 2.1, 0.9, 0.85), sz("4", "4 seats · 260 cm", "٤ مقاعد · ٢٦٠ سم", 2.6, 0.95, 0.85)],
    variants: [
      { id: "straight", label: ["Straight sofa", "كنبة مستقيمة"] },
      { id: "corner", label: ["L-shaped corner sofa", "ركنة على شكل L"], w: 2.6, d: 1.7, sizes: [sz("m", "260 × 170 cm", "٢٦٠ × ١٧٠ سم", 2.6, 1.7, 0.85), sz("l", "300 × 200 cm", "٣٠٠ × ٢٠٠ سم", 3.0, 2.0, 0.85), sz("xl", "340 × 220 cm", "٣٤٠ × ٢٢٠ سم", 3.4, 2.2, 0.85)],
        parts: [B(2.6, 0.2, 0.9, 0, 0.18, -0.4, "accent"), B(0.9, 0.2, 0.8, 0.85, 0.18, 0.45, "accent"), B(1.6, 0.16, 0.66, -0.45, 0.36, -0.32, "accent"), B(0.82, 0.16, 1.4, 0.85, 0.36, 0.1, "accent"), B(2.5, 0.45, 0.2, 0, 0.55, -0.75, "accent"), B(0.18, 0.62, 0.9, -1.21, 0.33, -0.4, "accent"), B(0.42, 0.35, 0.12, -0.6, 0.6, -0.58, "linen"), B(0.42, 0.35, 0.12, 0.3, 0.6, -0.58, "linen")] },
      { id: "sofabed", label: ["Sofa bed", "كنبة سرير"] },
    ],
  },
  armchair: { main: "fabric", colors: FABRIC },
  ottoman: { main: "leather", colors: FABRIC },
  chair: { main: "fabric", colors: FABRIC },
  coffeeTable: {
    main: "marble", colors: STONE_COLORS,
    sizes: [sz("s", "90 × 50 cm", "٩٠ × ٥٠ سم", 0.9, 0.5, 0.44), sz("m", "110 × 60 cm", "١١٠ × ٦٠ سم", 1.1, 0.6, 0.44), sz("l", "130 × 70 cm", "١٣٠ × ٧٠ سم", 1.3, 0.7, 0.44)],
    variants: [{ id: "rect", label: ["Rectangular", "مستطيلة"] }, { id: "round", label: ["Round", "دائرية"], w: 0.9, d: 0.9, sizes: [sz("80", "Ø 80 cm", "قطر ٨٠ سم", 0.8, 0.8, 0.42), sz("90", "Ø 90 cm", "قطر ٩٠ سم", 0.9, 0.9, 0.42), sz("110", "Ø 110 cm", "قطر ١١٠ سم", 1.1, 1.1, 0.42)], parts: [C(0.9, 0.04, 0, 0.42, 0, "marble"), C(0.3, 0.4, 0, 0.2, 0, "brass")] }],
  },
  tvUnit: {
    main: "walnut", colors: WOODS,
    sizes: [sz("150", "150 cm", "١٥٠ سم", 1.5, 0.4, 0.5), sz("180", "180 cm", "١٨٠ سم", 1.8, 0.4, 0.5), sz("220", "220 cm", "٢٢٠ سم", 2.2, 0.42, 0.5), sz("260", "260 cm", "٢٦٠ سم", 2.6, 0.42, 0.5)],
    variants: [{ id: "floor", label: ["Floor-standing", "أرضية"] }, { id: "floating", label: ["Wall-hung (floating)", "معلقة على الحائط"], parts: [B(1.8, 0.36, 0.4, 0, 0.55, 0, "walnut"), B(0.88, 0.3, 0.01, -0.45, 0.55, 0.2, "wood"), B(0.88, 0.3, 0.01, 0.45, 0.55, 0.2, "wood")] }],
  },
  diningTable: {
    main: "walnut", colors: WOODS,
    sizes: [sz("4", "4 seats · 120 × 80", "٤ أفراد · ١٢٠ × ٨٠", 1.2, 0.8, 0.75), sz("6", "6 seats · 160 × 90", "٦ أفراد · ١٦٠ × ٩٠", 1.6, 0.9, 0.75), sz("8", "8 seats · 200 × 100", "٨ أفراد · ٢٠٠ × ١٠٠", 2.0, 1.0, 0.75), sz("10", "10 seats · 240 × 105", "١٠ أفراد · ٢٤٠ × ١٠٥", 2.4, 1.05, 0.75)],
    variants: [{ id: "rect", label: ["Rectangular", "مستطيلة"] }, { id: "round", label: ["Round", "دائرية"], w: 1.2, d: 1.2, sizes: [sz("4", "Ø 110 cm · 4 seats", "قطر ١١٠ · ٤ أفراد", 1.1, 1.1, 0.75), sz("6", "Ø 130 cm · 6 seats", "قطر ١٣٠ · ٦ أفراد", 1.3, 1.3, 0.75)], parts: [C(1.2, 0.05, 0, 0.73, 0, "walnut"), C(0.14, 0.7, 0, 0.35, 0, "dark"), C(0.6, 0.04, 0, 0.02, 0, "dark")] }],
  },
  bedDouble: {
    main: "accent", colors: FABRIC,
    sizes: [sz("140", "Mattress 140 × 190", "مرتبة ١٤٠ × ١٩٠", 1.5, 2.0, 1.1), sz("160", "Queen 160 × 200", "كوين ١٦٠ × ٢٠٠", 1.7, 2.1, 1.1), sz("180", "King 180 × 200", "كينج ١٨٠ × ٢٠٠", 1.9, 2.1, 1.1), sz("200", "Super king 200 × 200", "سوبر كينج ٢٠٠ × ٢٠٠", 2.1, 2.1, 1.1)],
    variants: [
      { id: "upholstered", label: ["Upholstered headboard", "ظهر منجد"] },
      { id: "wood", label: ["Wooden platform bed", "سرير خشب منخفض"], parts: [B(1.7, 0.22, 2.1, 0, 0.11, 0, "walnut"), B(1.55, 0.22, 1.9, 0, 0.33, 0.08, "white"), B(1.58, 0.06, 1.2, 0, 0.47, 0.45, "linen"), B(1.7, 0.75, 0.08, 0, 0.375, -1.0, "walnut"), B(0.65, 0.14, 0.38, -0.38, 0.51, -0.72, "white"), B(0.65, 0.14, 0.38, 0.38, 0.51, -0.72, "white")] },
      { id: "storage", label: ["Storage bed (lift-up)", "سرير بصندوق تخزين"] },
    ],
  },
  bedSingle: {
    main: "accent", colors: FABRIC,
    sizes: [sz("90", "90 × 190", "٩٠ × ١٩٠", 1.0, 2.0, 0.95), sz("100", "100 × 200", "١٠٠ × ٢٠٠", 1.1, 2.1, 0.95), sz("120", "120 × 200", "١٢٠ × ٢٠٠", 1.3, 2.1, 0.95)],
    variants: [
      { id: "single", label: ["Single bed", "سرير فردي"] },
      { id: "bunk", label: ["Bunk bed", "سرير دورين"], parts: [B(0.06, 1.7, 0.06, -0.47, 0.85, -1.0, "wood"), B(0.06, 1.7, 0.06, 0.47, 0.85, -1.0, "wood"), B(0.06, 1.7, 0.06, -0.47, 0.85, 1.0, "wood"), B(0.06, 1.7, 0.06, 0.47, 0.85, 1.0, "wood"), B(0.95, 0.15, 2.0, 0, 0.3, 0, "wood"), B(0.9, 0.18, 1.9, 0, 0.46, 0.02, "white"), B(0.95, 0.15, 2.0, 0, 1.2, 0, "wood"), B(0.9, 0.16, 1.9, 0, 1.35, 0.02, "accent"), B(0.95, 0.2, 0.04, 0, 1.55, 0.98, "wood")] },
    ],
  },
  nightstand: { main: "walnut", colors: WOODS },
  wardrobe: {
    main: "wood", colors: WOODS,
    sizes: [sz("2", "2 doors · 100 cm", "ضلفتين · ١٠٠ سم", 1.0, 0.6, 2.2), sz("3", "3 doors · 150 cm", "٣ ضلف · ١٥٠ سم", 1.5, 0.6, 2.2), sz("4", "4 doors · 180 cm", "٤ ضلف · ١٨٠ سم", 1.8, 0.6, 2.3), sz("6", "6 doors · 270 cm", "٦ ضلف · ٢٧٠ سم", 2.7, 0.62, 2.4)],
    variants: [
      { id: "hinged", label: ["Hinged doors", "ضلف مفصلات"] },
      { id: "sliding", label: ["Sliding doors (one mirrored)", "ضلف سحاب (واحدة مرآة)"], parts: [B(1.8, 2.3, 0.6, 0, 1.15, 0, "wood"), B(0.9, 2.2, 0.02, -0.44, 1.15, 0.31, "wood"), B(0.88, 2.1, 0.02, 0.44, 1.15, 0.33, "mirror"), B(1.8, 0.04, 0.04, 0, 2.28, 0.3, "steel")] },
      { id: "open", label: ["Open dressing system", "نظام دريسنج مفتوح"], parts: [B(1.8, 0.03, 0.5, 0, 0.3, 0, "wood"), B(1.8, 0.03, 0.5, 0, 2.0, 0, "wood"), B(0.03, 2.1, 0.5, -0.89, 1.05, 0, "wood"), B(0.03, 2.1, 0.5, 0.89, 1.05, 0, "wood"), B(0.03, 2.1, 0.5, 0, 1.05, 0, "wood"), C(0.025, 0.86, -0.45, 1.75, 0, "brass"), B(0.8, 0.6, 0.12, -0.45, 1.4, 0.05, "fabric"), B(0.85, 0.03, 0.5, 0.45, 1.3, 0, "wood"), B(0.85, 0.03, 0.5, 0.45, 0.9, 0, "wood"), B(0.7, 0.25, 0.4, 0.45, 1.45, 0, "linen")] },
    ],
  },
  desk: {
    main: "wood", colors: WOODS,
    sizes: [sz("100", "100 × 60 cm", "١٠٠ × ٦٠ سم", 1.0, 0.6, 0.76), sz("120", "120 × 60 cm", "١٢٠ × ٦٠ سم", 1.2, 0.6, 0.76), sz("140", "140 × 70 cm", "١٤٠ × ٧٠ سم", 1.4, 0.7, 0.76), sz("160", "160 × 80 cm", "١٦٠ × ٨٠ سم", 1.6, 0.8, 0.76)],
  },
  bookshelf: { main: "walnut", colors: WOODS, sizes: [sz("60", "60 cm wide", "عرض ٦٠ سم", 0.6, 0.35, 1.9), sz("90", "90 cm wide", "عرض ٩٠ سم", 0.9, 0.35, 1.9), sz("120", "120 cm wide", "عرض ١٢٠ سم", 1.2, 0.35, 1.9)] },
  dresser: { main: "walnut", colors: WOODS },
  console: { main: "walnut", colors: WOODS },
  shoeCabinet: { main: "white", colors: WOODS },
  sideTable: { main: "marble", colors: STONE_COLORS },
  rug: {
    main: "fabric", colors: FABRIC,
    sizes: [sz("120", "120 × 170 cm", "١٢٠ × ١٧٠ سم", 1.7, 1.2, 0.02), sz("140", "140 × 200 cm", "١٤٠ × ٢٠٠ سم", 2.0, 1.4, 0.02), sz("160", "160 × 230 cm", "١٦٠ × ٢٣٠ سم", 2.3, 1.6, 0.02), sz("200", "200 × 300 cm", "٢٠٠ × ٣٠٠ سم", 3.0, 2.0, 0.02), sz("250", "250 × 350 cm", "٢٥٠ × ٣٥٠ سم", 3.5, 2.5, 0.02)],
    variants: [{ id: "rect", label: ["Rectangular", "مستطيلة"] }, { id: "round", label: ["Round", "دائرية"], w: 2.0, d: 2.0, sizes: [sz("150", "Ø 150 cm", "قطر ١٥٠ سم", 1.5, 1.5, 0.02), sz("200", "Ø 200 cm", "قطر ٢٠٠ سم", 2.0, 2.0, 0.02)], parts: [C(2.0, 0.015, 0, 0.008, 0, "fabric"), C(1.8, 0.016, 0, 0.009, 0, "linen")] }, { id: "runner", label: ["Runner", "سجادة ممر"], w: 0.8, d: 3.0, parts: [B(0.8, 0.015, 3.0, 0, 0.008, 0, "fabric"), B(0.7, 0.016, 2.9, 0, 0.009, 0, "linen")] }],
  },
  plant: { sizes: [sz("s", "Small (60 cm)", "صغيرة (٦٠ سم)", 0.35, 0.35, 0.6), sz("m", "Medium (1.2 m)", "متوسطة (١٫٢ م)", 0.45, 0.45, 1.2), sz("l", "Large (1.8 m)", "كبيرة (١٫٨ م)", 0.6, 0.6, 1.8)] },
  curtains: {
    main: "linen", colors: FABRIC,
    sizes: [sz("140", "140 cm wide", "عرض ١٤٠ سم", 1.4, 0.15, 2.6), sz("200", "200 cm wide", "عرض ٢٠٠ سم", 2.0, 0.15, 2.6), sz("300", "300 cm wide", "عرض ٣٠٠ سم", 3.0, 0.15, 2.6), sz("400", "400 cm wide", "عرض ٤٠٠ سم", 4.0, 0.15, 2.6)],
    variants: [{ id: "curtain", label: ["Curtains", "ستائر"] }, { id: "blackout", label: ["Blackout curtains", "ستائر بلاك أوت"] }, { id: "roller", label: ["Roller blind", "ستارة رول"], parts: [B(2.0, 0.1, 0.1, 0, 2.5, 0, "white"), B(1.9, 1.6, 0.01, 0, 1.65, 0.02, "linen")] }],
  },
  wallArt: { sizes: [sz("s", "60 × 40 cm", "٦٠ × ٤٠ سم", 0.6, 0.05, 0.4), sz("m", "100 × 70 cm", "١٠٠ × ٧٠ سم", 1.0, 0.05, 0.7), sz("l", "140 × 100 cm", "١٤٠ × ١٠٠ سم", 1.4, 0.05, 1.0)] },
  mirror: {
    main: "brass", colors: METAL,
    variants: [{ id: "round", label: ["Round mirror", "مرآة دائرية"] }, { id: "full", label: ["Full-length mirror", "مرآة طولية"], w: 0.6, parts: [B(0.64, 1.74, 0.03, 0, 0.95, 0, "brass"), B(0.58, 1.68, 0.035, 0, 0.95, 0, "mirror")] }],
  },
  pendant: {
    main: "brass", colors: METAL,
    variants: [
      { id: "dome", label: ["Dome pendant", "إضاءة معلقة قبة"] },
      { id: "chandelier", label: ["Chandelier", "نجفة"], parts: [C(0.01, 0.5, 0, 2.5, 0, "dark"), C(0.5, 0.04, 0, 2.2, 0, "brass"), S(0.12, 0.12, 0.12, 0.25, 2.12, 0, "light"), S(0.12, 0.12, 0.12, -0.25, 2.12, 0, "light"), S(0.12, 0.12, 0.12, 0, 2.12, 0.25, "light"), S(0.12, 0.12, 0.12, 0, 2.12, -0.25, "light"), S(0.14, 0.14, 0.14, 0, 2.05, 0, "light")] },
      { id: "linear", label: ["Linear pendant", "إضاءة معلقة طولية"], w: 1.2, d: 0.15, parts: [C(0.01, 0.6, -0.5, 2.45, 0, "dark"), C(0.01, 0.6, 0.5, 2.45, 0, "dark"), B(1.2, 0.06, 0.1, 0, 2.12, 0, "dark"), B(1.15, 0.02, 0.06, 0, 2.08, 0, "light")] },
    ],
  },
  spotLights: {
    variants: [
      { id: "3", label: ["Row of 3 spots", "٣ سبوتات"] },
      { id: "5", label: ["Row of 5 spots", "٥ سبوتات"], w: 2.6, parts: [C(0.09, 0.02, -1.2, 2.69, 0, "light"), C(0.09, 0.02, -0.6, 2.69, 0, "light"), C(0.09, 0.02, 0, 2.69, 0, "light"), C(0.09, 0.02, 0.6, 2.69, 0, "light"), C(0.09, 0.02, 1.2, 2.69, 0, "light")] },
      { id: "strip", label: ["LED strip in gypsum cove", "شريط LED في بيت نور"], w: 2.4, parts: [B(2.4, 0.02, 0.05, 0, 2.62, 0, "light")] },
    ],
  },
  floorLamp: { main: "dark", colors: METAL },
  towelRail: { variants: [{ id: "rail", label: ["Towel rail", "شماعة فوط"] }, { id: "heated", label: ["Heated towel radiator (electric)", "مدفأة فوط كهربائية"], socket: true, parts: [B(0.03, 1.0, 0.03, -0.24, 1.1, 0.04, "steel"), B(0.03, 1.0, 0.03, 0.24, 1.1, 0.04, "steel"), B(0.5, 0.02, 0.02, 0, 0.7, 0.04, "steel"), B(0.5, 0.02, 0.02, 0, 0.9, 0.04, "steel"), B(0.5, 0.02, 0.02, 0, 1.1, 0.04, "steel"), B(0.5, 0.02, 0.02, 0, 1.3, 0.04, "steel"), B(0.5, 0.02, 0.02, 0, 1.5, 0.04, "steel"), B(0.4, 0.35, 0.03, 0, 1.25, 0.06, "linen")] }] },
  // Kitchen
  baseCabinets: { main: "wood", colors: KITCHEN_COLORS, sizes: [sz("60", "60 cm run", "طول ٦٠ سم", 0.6, 0.6, 0.9), sz("120", "120 cm run", "طول ١٢٠ سم", 1.2, 0.6, 0.9), sz("180", "180 cm run", "طول ١٨٠ سم", 1.8, 0.6, 0.9), sz("240", "240 cm run", "طول ٢٤٠ سم", 2.4, 0.6, 0.9), sz("300", "300 cm run", "طول ٣٠٠ سم", 3.0, 0.6, 0.9)] },
  wallCabinets: { main: "wood", colors: KITCHEN_COLORS, sizes: [sz("60", "60 cm run", "طول ٦٠ سم", 0.6, 0.35, 0.7), sz("120", "120 cm run", "طول ١٢٠ سم", 1.2, 0.35, 0.7), sz("180", "180 cm run", "طول ١٨٠ سم", 1.8, 0.35, 0.7), sz("240", "240 cm run", "طول ٢٤٠ سم", 2.4, 0.35, 0.7), sz("300", "300 cm run", "طول ٣٠٠ سم", 3.0, 0.35, 0.7)] },
  sinkUnit: {
    main: "wood", colors: KITCHEN_COLORS,
    variants: [{ id: "single", label: ["Single bowl", "حوض واحد"] }, { id: "double", label: ["Double bowl", "حوضين"], w: 1.2, parts: [B(1.2, 0.86, 0.58, 0, 0.43, -0.01, "wood"), B(1.2, 0.04, 0.62, 0, 0.88, 0, "marble"), B(0.45, 0.03, 0.4, -0.25, 0.905, 0, "steel"), B(0.45, 0.03, 0.4, 0.25, 0.905, 0, "steel"), C(0.03, 0.3, 0, 1.05, -0.24, "steel"), B(0.03, 0.03, 0.18, 0, 1.19, -0.16, "steel")] }, { id: "drainer", label: ["Bowl + drainer", "حوض + مصفاة"], w: 1.2, parts: [B(1.2, 0.86, 0.58, 0, 0.43, -0.01, "wood"), B(1.2, 0.04, 0.62, 0, 0.88, 0, "marble"), B(0.5, 0.03, 0.4, -0.3, 0.905, 0, "steel"), B(0.5, 0.01, 0.4, 0.3, 0.905, 0, "steel"), C(0.03, 0.3, -0.3, 1.05, -0.24, "steel")] }],
  },
  island: { main: "wood", colors: KITCHEN_COLORS, sizes: [sz("120", "120 × 90 cm", "١٢٠ × ٩٠ سم", 1.2, 0.9, 0.9), sz("180", "180 × 90 cm", "١٨٠ × ٩٠ سم", 1.8, 0.9, 0.9), sz("240", "240 × 100 cm", "٢٤٠ × ١٠٠ سم", 2.4, 1.0, 0.9)] },
  cooker: {
    main: "steel", colors: APPLIANCE_COLORS,
    parts: [B(0.6, 0.86, 0.6, 0, 0.43, 0, "steel"), B(0.6, 0.03, 0.6, 0, 0.875, 0, "dark"), B(0.5, 0.42, 0.01, 0, 0.4, 0.3, "dark"), B(0.4, 0.02, 0.03, 0, 0.66, 0.31, "steel"), C(0.12, 0.02, -0.15, 0.9, -0.12, "dark"), C(0.12, 0.02, 0.15, 0.9, -0.12, "dark"), C(0.12, 0.02, -0.15, 0.9, 0.12, "dark"), C(0.12, 0.02, 0.15, 0.9, 0.12, "dark")],
    variants: [
      { id: "free60", label: ["Freestanding gas cooker · 60 cm (4 burners)", "بوتاجاز غاز قائم · ٦٠ سم (٤ شعلات)"], gas: true, socket: true },
      { id: "free90", label: ["Freestanding gas cooker · 90 cm (5 burners)", "بوتاجاز غاز قائم · ٩٠ سم (٥ شعلات)"], gas: true, socket: true, w: 0.9, parts: [B(0.9, 0.86, 0.6, 0, 0.43, 0, "steel"), B(0.9, 0.03, 0.6, 0, 0.875, 0, "dark"), B(0.8, 0.42, 0.01, 0, 0.4, 0.3, "dark"), B(0.7, 0.02, 0.03, 0, 0.66, 0.31, "steel"), C(0.12, 0.02, -0.3, 0.9, -0.12, "dark"), C(0.12, 0.02, 0.3, 0.9, -0.12, "dark"), C(0.16, 0.02, 0, 0.9, 0, "dark"), C(0.12, 0.02, -0.3, 0.9, 0.12, "dark"), C(0.12, 0.02, 0.3, 0.9, 0.12, "dark")] },
      { id: "builtin", label: ["Built-in gas hob + electric oven", "مسطح غاز بلت إن + فرن كهربائي"], gas: true, socket: true, parts: [B(0.6, 0.86, 0.58, 0, 0.43, -0.01, "wood"), B(0.6, 0.04, 0.62, 0, 0.88, 0, "marble"), B(0.56, 0.58, 0.02, 0, 0.45, 0.29, "dark"), B(0.56, 0.01, 0.5, 0, 0.905, 0, "dark")] },
      { id: "electric", label: ["Electric ceramic cooker · 60 cm", "بوتاجاز كهربائي سيراميك · ٦٠ سم"], socket: true, parts: [B(0.6, 0.86, 0.6, 0, 0.43, 0, "white"), B(0.6, 0.02, 0.6, 0, 0.87, 0, "dark"), B(0.5, 0.42, 0.01, 0, 0.4, 0.3, "dark")] },
      { id: "hob", label: ["Built-in hob only (on the counter)", "مسطح بلت إن فقط (على الرخامة)"], gas: true, socket: true, d: 0.52, parts: [B(0.6, 0.02, 0.52, 0, 0.91, 0, "dark"), C(0.12, 0.02, -0.15, 0.93, -0.12, "steel"), C(0.12, 0.02, 0.15, 0.93, 0.12, "steel")] },
    ],
  },
  hood: {
    main: "steel", colors: APPLIANCE_COLORS,
    sizes: [sz("60", "60 cm", "٦٠ سم", 0.6, 0.5, 0.62), sz("90", "90 cm", "٩٠ سم", 0.9, 0.5, 0.62)],
    variants: [
      { id: "chimney", label: ["Chimney hood", "شفاط مدخنة"] },
      { id: "builtin", label: ["Built-in / telescopic (under the cabinet)", "شفاط بلت إن تلسكوبي (تحت الدولاب)"], d: 0.3, parts: [B(0.6, 0.06, 0.3, 0, 1.5, 0, "steel"), B(0.56, 0.02, 0.02, 0, 1.47, 0.14, "dark")] },
      { id: "island", label: ["Island hood (ceiling)", "شفاط جزيرة (معلق)"], d: 0.6, parts: [B(0.9, 0.1, 0.6, 0, 1.75, 0, "steel"), B(0.3, 0.8, 0.3, 0, 2.2, 0, "steel")] },
    ],
  },
  fridge: {
    main: "white", colors: APPLIANCE_COLORS,
    sizes: [sz("12", "12 ft · 60 × 160 cm", "١٢ قدم · ٦٠ × ١٦٠ سم", 0.6, 0.65, 1.6), sz("16", "16 ft · 70 × 180 cm", "١٦ قدم · ٧٠ × ١٨٠ سم", 0.7, 0.7, 1.8), sz("18", "18 ft · 75 × 185 cm", "١٨ قدم · ٧٥ × ١٨٥ سم", 0.75, 0.73, 1.85)],
    variants: [
      { id: "top", label: ["Top freezer (2 doors)", "فريزر علوي (بابين)"] },
      { id: "bottom", label: ["Bottom freezer", "فريزر سفلي"], parts: [B(0.7, 1.8, 0.68, 0, 0.9, 0, "white"), B(0.68, 0.01, 0.01, 0, 0.62, 0.345, "dark"), B(0.02, 0.6, 0.03, 0.28, 1.2, 0.35, "steel"), B(0.4, 0.02, 0.03, 0, 0.55, 0.35, "steel")] },
      { id: "sbs", label: ["Side-by-side", "سايد باي سايد"], w: 0.91, d: 0.73, sizes: [sz("22", "22 ft · 91 × 178 cm", "٢٢ قدم · ٩١ × ١٧٨ سم", 0.91, 0.73, 1.78), sz("26", "26 ft · 91 × 179 cm", "٢٦ قدم · ٩١ × ١٧٩ سم", 0.91, 0.76, 1.79)], parts: [B(0.91, 1.78, 0.71, 0, 0.89, 0, "white"), B(0.005, 1.7, 0.01, 0, 0.9, 0.36, "dark"), B(0.02, 0.6, 0.03, -0.04, 1.1, 0.37, "steel"), B(0.02, 0.6, 0.03, 0.04, 1.1, 0.37, "steel"), B(0.22, 0.3, 0.01, -0.2, 1.25, 0.36, "dark")] },
      { id: "french", label: ["French door (3–4 doors)", "فرنش دور (٣–٤ أبواب)"], w: 0.9, d: 0.73, parts: [B(0.9, 1.8, 0.71, 0, 0.9, 0, "white"), B(0.005, 1.1, 0.01, 0, 1.25, 0.36, "dark"), B(0.88, 0.01, 0.01, 0, 0.68, 0.36, "dark"), B(0.02, 0.5, 0.03, -0.04, 1.2, 0.37, "steel"), B(0.02, 0.5, 0.03, 0.04, 1.2, 0.37, "steel"), B(0.5, 0.02, 0.03, 0, 0.6, 0.37, "steel")] },
      { id: "single", label: ["Under-counter / single door", "ثلاجة صغيرة تحت الرخامة"], w: 0.6, d: 0.6, parts: [B(0.6, 0.85, 0.6, 0, 0.425, 0, "white"), B(0.02, 0.3, 0.03, 0.24, 0.6, 0.31, "steel")] },
      { id: "builtin", label: ["Built-in (behind cabinet doors)", "بلت إن (خلف ضلف المطبخ)"], w: 0.6, d: 0.6, parts: [B(0.6, 2.2, 0.6, 0, 1.1, 0, "wood"), B(0.005, 2.1, 0.01, 0, 1.1, 0.3, "dark"), B(0.58, 0.005, 0.01, 0, 1.4, 0.3, "dark")] },
    ],
  },
  dishwasher: {
    main: "steel", colors: APPLIANCE_COLORS,
    variants: [{ id: "free60", label: ["Freestanding · 60 cm", "قائمة · ٦٠ سم"] }, { id: "builtin", label: ["Fully built-in · 60 cm (cabinet front)", "بلت إن بالكامل · ٦٠ سم (بواجهة المطبخ)"], parts: [B(0.6, 0.86, 0.58, 0, 0.43, 0, "wood"), B(0.6, 0.04, 0.62, 0, 0.88, 0, "marble")] }, { id: "slim", label: ["Slim · 45 cm", "صغيرة · ٤٥ سم"], w: 0.45 }],
  },
  // Bathroom
  toilet: {
    main: "white", colors: SANITARY_COLORS,
    variants: [
      { id: "coupled", label: ["Floor-standing · exposed cistern", "قاعدة أرضية · سيفون ظاهر"] },
      { id: "btw", label: ["Floor-standing back-to-wall · in-wall cistern", "قاعدة أرضية ملاصقة · سيفون مدفون في الحائط"], concealed: true, parts: [B(0.36, 0.4, 0.55, 0, 0.2, 0.05, "white"), B(0.38, 0.03, 0.52, 0, 0.415, 0.06, "white"), B(0.24, 0.16, 0.02, 0, 1.0, -0.33, "white"), B(0.06, 0.06, 0.005, -0.04, 1.0, -0.32, "steel"), B(0.06, 0.06, 0.005, 0.04, 1.0, -0.32, "steel")] },
      { id: "hung", label: ["Wall-hung · in-wall cistern (concealed frame)", "معلقة · سيفون مدفون (شاسيه مدفون)"], wallHung: true, concealed: true, parts: [B(0.36, 0.3, 0.52, 0, 0.4, 0.06, "white"), B(0.37, 0.03, 0.5, 0, 0.565, 0.07, "white"), B(0.24, 0.16, 0.02, 0, 1.0, -0.33, "white"), B(0.06, 0.06, 0.005, -0.04, 1.0, -0.32, "steel"), B(0.06, 0.06, 0.005, 0.04, 1.0, -0.32, "steel")] },
    ],
  },
  vanity: {
    main: "wood", colors: KITCHEN_COLORS,
    sizes: [sz("60", "60 cm", "٦٠ سم", 0.6, 0.46, 1.95), sz("80", "80 cm", "٨٠ سم", 0.8, 0.48, 1.95), sz("100", "100 cm", "١٠٠ سم", 1.0, 0.48, 1.95), sz("120", "120 cm", "١٢٠ سم", 1.2, 0.5, 1.95)],
    variants: [
      { id: "deck", label: ["Vanity unit · deck-mounted mixer", "وحدة حوض · خلاط على الحوض"] },
      { id: "wall", label: ["Vanity unit · in-wall (concealed) mixer", "وحدة حوض · خلاط مدفون في الحائط"], concealed: true, parts: [B(0.8, 0.6, 0.45, 0, 0.5, -0.01, "wood"), B(0.8, 0.12, 0.48, 0, 0.86, 0, "white"), B(0.7, 0.8, 0.02, 0, 1.55, -0.23, "mirror"), B(0.03, 0.03, 0.16, 0, 1.08, -0.16, "steel"), C(0.06, 0.01, 0.12, 1.08, -0.235, "steel")] },
      { id: "hung", label: ["Wall-hung basin (no cabinet)", "حوض معلق (بدون وحدة)"], parts: [B(0.6, 0.15, 0.45, 0, 0.82, 0, "white"), C(0.04, 0.3, 0, 0.55, -0.15, "steel"), B(0.55, 0.75, 0.02, 0, 1.5, -0.23, "mirror"), C(0.03, 0.15, 0, 0.97, -0.17, "steel")] },
      { id: "pedestal", label: ["Pedestal basin", "حوض بعمود"], parts: [B(0.56, 0.16, 0.45, 0, 0.82, 0, "white"), C(0.18, 0.74, 0, 0.37, -0.08, "white"), B(0.55, 0.75, 0.02, 0, 1.5, -0.23, "mirror"), C(0.03, 0.15, 0, 0.97, -0.17, "steel")] },
      { id: "bowl", label: ["Countertop bowl on a shelf", "حوض فوق الرخامة"], parts: [B(0.8, 0.05, 0.48, 0, 0.8, 0, "marble"), B(0.8, 0.35, 0.45, 0, 0.6, -0.01, "wood"), S(0.42, 0.16, 0.36, 0, 0.9, 0.02, "white"), C(0.03, 0.3, 0, 1.0, -0.18, "steel"), B(0.7, 0.8, 0.02, 0, 1.6, -0.23, "mirror")] },
      { id: "double", label: ["Double vanity (two basins)", "وحدة بحوضين"], w: 1.4, water: 4, drain: 2, parts: [B(1.4, 0.6, 0.45, 0, 0.5, -0.01, "wood"), B(1.4, 0.12, 0.48, 0, 0.86, 0, "white"), B(1.3, 0.8, 0.02, 0, 1.55, -0.23, "mirror"), C(0.03, 0.18, -0.35, 1.0, -0.17, "steel"), C(0.03, 0.18, 0.35, 1.0, -0.17, "steel")] },
    ],
  },
  shower: {
    main: "glass",
    sizes: [sz("80", "80 × 80 cm", "٨٠ × ٨٠ سم", 0.8, 0.8, 2.0), sz("90", "90 × 90 cm", "٩٠ × ٩٠ سم", 0.9, 0.9, 2.0), sz("120", "120 × 80 cm", "١٢٠ × ٨٠ سم", 1.2, 0.8, 2.0), sz("140", "140 × 90 cm", "١٤٠ × ٩٠ سم", 1.4, 0.9, 2.0)],
    variants: [
      { id: "concealed", label: ["Glass enclosure · concealed mixer + rain head", "كابينة زجاج · خلاط مدفون + دش مطري"], concealed: true },
      { id: "exposed", label: ["Glass enclosure · exposed mixer + slide rail", "كابينة زجاج · خلاط ظاهر + عمود دش"], parts: [B(0.9, 0.06, 0.9, 0, 0.03, 0, "white"), B(0.9, 1.95, 0.02, 0, 1.0, 0.44, "glass"), B(0.02, 1.95, 0.9, -0.44, 1.0, 0, "glass"), C(0.025, 0.9, 0.2, 1.45, -0.43, "steel"), B(0.16, 0.06, 0.06, 0.2, 1.05, -0.42, "steel"), C(0.1, 0.02, 0.2, 1.92, -0.4, "steel")] },
      { id: "walkin", label: ["Walk-in glass panel · concealed rain shower", "شاور مفتوح بلوح زجاج · دش مطري مدفون"], concealed: true, parts: [B(0.9, 0.01, 0.9, 0, 0.005, 0, "stone"), B(0.02, 1.95, 0.9, -0.44, 1.0, 0, "glass"), B(0.6, 0.01, 0.05, 0, 0.012, 0.35, "steel"), C(0.25, 0.02, 0, 2.15, -0.1, "steel"), B(0.02, 0.02, 0.35, 0, 2.18, -0.27, "steel"), B(0.14, 0.14, 0.01, 0.25, 1.15, -0.44, "steel")] },
      { id: "curtain", label: ["Shower tray + curtain · exposed mixer", "قاعدة دش + ستارة · خلاط ظاهر"], parts: [B(0.9, 0.06, 0.9, 0, 0.03, 0, "white"), B(0.9, 0.02, 0.02, 0, 2.0, 0.44, "steel"), B(0.9, 1.75, 0.03, 0, 1.1, 0.44, "linen"), C(0.025, 0.9, 0.2, 1.45, -0.43, "steel"), C(0.1, 0.02, 0.2, 1.92, -0.4, "steel")] },
    ],
  },
  bathtub: {
    main: "white", colors: SANITARY_COLORS,
    sizes: [sz("150", "150 × 70 cm", "١٥٠ × ٧٠ سم", 1.5, 0.7, 0.58), sz("160", "160 × 70 cm", "١٦٠ × ٧٠ سم", 1.6, 0.7, 0.58), sz("170", "170 × 75 cm", "١٧٠ × ٧٥ سم", 1.7, 0.75, 0.58), sz("180", "180 × 80 cm", "١٨٠ × ٨٠ سم", 1.8, 0.8, 0.58)],
    parts: [B(1.7, 0.55, 0.75, 0, 0.275, 0, "white"), B(1.5, 0.02, 0.55, 0, 0.56, 0, "water"), B(0.2, 0.06, 0.06, 0, 0.75, -0.36, "steel")],
    variants: [
      { id: "builtin", label: ["Built-in tub · exposed mixer", "بانيو مبني · خلاط ظاهر"] },
      { id: "concealed", label: ["Built-in tub · concealed mixer", "بانيو مبني · خلاط مدفون"], concealed: true, parts: [B(1.7, 0.55, 0.75, 0, 0.275, 0, "white"), B(1.5, 0.02, 0.55, 0, 0.56, 0, "water"), B(0.03, 0.03, 0.15, 0.5, 0.75, -0.3, "steel"), C(0.08, 0.01, 0.3, 0.8, -0.37, "steel")] },
      { id: "free", label: ["Freestanding tub · floor mixer", "بانيو حر · خلاط أرضي"], parts: [S(1.7, 1.1, 0.78, 0, 0.0, 0, "white"), B(1.4, 0.02, 0.5, 0, 0.5, 0, "water"), C(0.04, 1.0, 0.95, 0.5, 0, "steel")] },
      { id: "jacuzzi", label: ["Corner whirlpool (jacuzzi)", "جاكوزي ركنة"], w: 1.5, d: 1.5, socket: true, parts: [B(1.5, 0.55, 1.5, 0, 0.275, 0, "white"), C(1.2, 0.02, 0.05, 0.56, 0.05, "water")] },
    ],
  },
  waterHeater: {
    main: "white", colors: APPLIANCE_COLORS,
    variants: [
      { id: "storage", label: ["Electric storage heater (tank)", "سخان كهرباء بخزان"], socket: true, water: 2,
        sizes: [sz("30", "30 litres", "٣٠ لتر", 0.36, 0.36, 0.55), sz("50", "50 litres", "٥٠ لتر", 0.42, 0.42, 0.8), sz("80", "80 litres", "٨٠ لتر", 0.45, 0.45, 1.0), sz("100", "100 litres", "١٠٠ لتر", 0.48, 0.48, 1.1)] },
      { id: "instant", label: ["Electric instant (tankless)", "سخان كهرباء فوري"], socket: true, water: 2, d: 0.12, w: 0.24, parts: [B(0.24, 0.36, 0.1, 0, 1.6, 0, "white"), B(0.12, 0.05, 0.005, 0, 1.68, 0.05, "dark"), C(0.015, 0.12, -0.05, 1.36, 0, "steel"), C(0.015, 0.12, 0.05, 1.36, 0, "steel")] },
      { id: "gas", label: ["Gas instant heater (with flue)", "سخان غاز فوري (بمدخنة)"], gas: true, water: 2, w: 0.35, d: 0.22,
        sizes: [sz("6", "6 litres/min", "٦ لتر/دقيقة", 0.3, 0.2, 0.55), sz("10", "10 litres/min", "١٠ لتر/دقيقة", 0.35, 0.22, 0.6), sz("12", "12 litres/min", "١٢ لتر/دقيقة", 0.38, 0.22, 0.65), sz("16", "16 litres/min", "١٦ لتر/دقيقة", 0.42, 0.24, 0.7)],
        parts: [B(0.35, 0.6, 0.2, 0, 1.55, 0, "white"), B(0.2, 0.08, 0.005, 0, 1.45, 0.1, "dark"), C(0.1, 0.55, 0, 2.1, 0, "steel")] },
      { id: "solar", label: ["Solar water heater (roof)", "سخان شمسي (على السطح)"], water: 2, w: 2.0, d: 1.6,
        parts: [B(2.0, 0.05, 1.2, 0, 0.75, 0.15, "glass", 0), B(2.0, 0.05, 1.2, 0, 0.72, 0.15, "dark"), C(0.5, 1.9, 0, 1.35, -0.55, "white"), B(0.05, 0.9, 0.05, -0.95, 0.45, -0.5, "steel"), B(0.05, 0.9, 0.05, 0.95, 0.45, -0.5, "steel"), B(0.05, 0.5, 0.05, -0.95, 0.25, 0.7, "steel"), B(0.05, 0.5, 0.05, 0.95, 0.25, 0.7, "steel")] },
    ],
  },
  washer: {
    main: "white", colors: APPLIANCE_COLORS,
    sizes: [sz("7", "7 kg", "٧ كجم", 0.6, 0.5, 0.85), sz("8", "8 kg", "٨ كجم", 0.6, 0.55, 0.85), sz("9", "9 kg", "٩ كجم", 0.6, 0.6, 0.85), sz("10", "10 kg", "١٠ كجم", 0.6, 0.62, 0.85)],
    variants: [
      { id: "front", label: ["Front-load automatic", "أوتوماتيك تحميل أمامي"] },
      { id: "top", label: ["Top-load automatic", "أوتوماتيك تحميل علوي"], parts: [B(0.56, 0.9, 0.58, 0, 0.45, 0, "white"), B(0.5, 0.02, 0.4, 0, 0.91, 0.05, "glass"), B(0.5, 0.1, 0.12, 0, 0.95, -0.22, "white")] },
      { id: "twin", label: ["Half-automatic twin tub", "غسالة نصف أوتوماتيك (حوضين)"], w: 0.78, d: 0.46, parts: [B(0.78, 0.9, 0.46, 0, 0.45, 0, "white"), B(0.36, 0.02, 0.36, -0.18, 0.91, 0.03, "glass"), B(0.3, 0.02, 0.3, 0.22, 0.91, 0.03, "glass"), B(0.7, 0.1, 0.06, 0, 0.95, -0.2, "white")] },
      { id: "combo", label: ["Washer-dryer", "غسالة ومجففة"] },
    ],
  },
  ac: {
    main: "white", colors: APPLIANCE_COLORS,
    sizes: [sz("15", "1.5 HP", "١٫٥ حصان", 0.8, 0.25, 0.28), sz("225", "2.25 HP", "٢٫٢٥ حصان", 0.95, 0.25, 0.3), sz("3", "3 HP", "٣ حصان", 1.05, 0.27, 0.32), sz("4", "4 HP", "٤ حصان", 1.2, 0.3, 0.33)],
    variants: [
      { id: "split", label: ["Split wall unit", "سبليت حائطي"] },
      { id: "floor", label: ["Floor-standing", "دولابي (أرضي)"], w: 0.5, d: 0.35, sizes: [sz("3", "3 HP", "٣ حصان", 0.5, 0.35, 1.8), sz("5", "5 HP", "٥ حصان", 0.55, 0.38, 1.9)], parts: [B(0.5, 1.8, 0.35, 0, 0.9, 0, "white"), B(0.4, 0.5, 0.01, 0, 1.4, 0.175, "dark")] },
      { id: "ducted", label: ["Concealed ducted (ceiling grille)", "كونسيلد مخفي (فتحة سقف)"], d: 0.2, parts: [B(1.2, 0.04, 0.2, 0, 2.64, 0, "white"), B(1.1, 0.01, 0.14, 0, 2.62, 0, "dark")] },
      { id: "window", label: ["Window unit", "تكييف شباك"], w: 0.6, d: 0.5, parts: [B(0.6, 0.42, 0.5, 0, 1.4, -0.1, "white"), B(0.5, 0.3, 0.01, 0, 1.4, 0.15, "dark")] },
    ],
  },
  tv: {
    sizes: [sz("43", "43 inch", "٤٣ بوصة", 0.96, 0.08, 0.56), sz("50", "50 inch", "٥٠ بوصة", 1.12, 0.08, 0.65), sz("55", "55 inch", "٥٥ بوصة", 1.23, 0.08, 0.71), sz("65", "65 inch", "٦٥ بوصة", 1.45, 0.08, 0.83), sz("75", "75 inch", "٧٥ بوصة", 1.67, 0.08, 0.96), sz("85", "85 inch", "٨٥ بوصة", 1.9, 0.08, 1.09)],
    variants: [{ id: "wall", label: ["Wall-mounted", "معلقة"] }, { id: "stand", label: ["On a stand", "على حامل"], parts: [B(1.3, 0.75, 0.05, 0, 0.95, 0, "dark"), B(0.4, 0.02, 0.25, 0, 0.51, 0, "dark"), B(0.06, 0.2, 0.04, 0, 0.6, 0, "dark")] }],
  },
};

const OUT: Bi = ["Garden centre or outdoor shop", "مشتل أو محل مستلزمات خارجية"];
const STAIR: Bi = ["Stair and handrail workshop", "ورشة سلالم ودرابزين"];
const LIFT: Bi = ["Elevator company (quotation)", "شركة مصاعد (بعرض سعر)"];
const APPL: Bi = ["Appliance store", "معرض أجهزة منزلية"];
const KITCH: Bi = ["Kitchen workshop or showroom", "ورشة أو معرض مطابخ"];
const SANI: Bi = ["Sanitaryware showroom", "معرض أدوات صحية"];

/** Straight flight rising towards the back (-z). */
function flight(n: number, rise: number, run: number, width: number, x: number, z0: number, dir: 1 | -1, axis: "z" | "x", startStep: number, t: Tone): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < n; i++) {
    const top = (startStep + i + 1) * rise;
    const c = z0 - dir * (i + 0.5) * run;
    out.push(axis === "z" ? B(width, top, run, x, top / 2, c, "stone") : B(run, top, width, c, top / 2, x, "stone"));
    out.push(axis === "z" ? B(width + 0.02, 0.03, run + 0.03, x, top + 0.015, c, t) : B(run + 0.03, 0.03, width + 0.02, c, top + 0.015, x, t));
  }
  return out;
}
function stairParts(kind: "straight" | "l" | "u", t: Tone = "marble"): Part[] {
  const rise = 0.18, run = 0.28, width = 1.0;
  if (kind === "straight") {
    const n = 16, len = n * run;
    const rail = Array.from({ length: n }, (_, i) => B(0.02, 0.9, run, width / 2, (i + 1) * rise + 0.45, len / 2 - (i + 0.5) * run, "glass"));
    return [...flight(n, rise, run, width, 0, len / 2, 1, "z", 0, t), ...rail];
  }
  if (kind === "l") {
    const W = 2.4, D = 2.6;
    const n1 = 6, l1 = n1 * run;
    const a = flight(n1, rise, run, width, -W / 2 + width / 2, D / 2, 1, "z", 0, t);
    const landTop = (n1 + 1) * rise;
    const land = [B(width, landTop, width, -W / 2 + width / 2, landTop / 2, -D / 2 + width / 2, "stone"), B(width + 0.02, 0.03, width + 0.02, -W / 2 + width / 2, landTop + 0.015, -D / 2 + width / 2, t)];
    const b = flight(8, rise, run, width, -D / 2 + width / 2, -W / 2 + width, -1, "x", n1 + 1, t);
    void l1;
    return [...a, ...land, ...b];
  }
  const W = 2.2, D = 2.6;
  const a = flight(7, rise, run, width, -W / 2 + width / 2, D / 2, 1, "z", 0, t);
  const landTop = 8 * rise;
  const land = [B(W, landTop, width, 0, landTop / 2, -D / 2 + width / 2, "stone"), B(W + 0.02, 0.03, width + 0.02, 0, landTop + 0.015, -D / 2 + width / 2, t)];
  const b = flight(7, rise, run, width, W / 2 - width / 2, -D / 2 + width, -1, "z", 8, t);
  return [...a, ...land, ...b];
}
function spiralParts(t: Tone = "walnut"): Part[] {
  const out: Part[] = [C(0.12, 3.0, 0, 1.5, 0, "steel")];
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 1.7;
    const y = (i + 1) * 0.19;
    out.push(B(0.8, 0.04, 0.32, Math.cos(a) * 0.45, y, Math.sin(a) * 0.45, t, -a));
    out.push(C(0.02, 0.9, Math.cos(a) * 0.86, y + 0.45, Math.sin(a) * 0.86, "dark"));
  }
  return out;
}
function liftParts(glass: boolean, w = 1.4, d = 1.4, h = 2.7): Part[] {
  const wall: Tone = glass ? "glass" : "stone";
  const out: Part[] = [
    B(w, 0.06, d, 0, 0.03, 0, "steel"),
    B(w, h, 0.05, 0, h / 2, -d / 2 + 0.025, wall),
    B(0.05, h, d, -w / 2 + 0.025, h / 2, 0, wall),
    B(0.05, h, d, w / 2 - 0.025, h / 2, 0, wall),
    B(w / 2 - 0.05, 2.1, 0.04, -w / 4 - 0.01, 1.05, d / 2 - 0.02, "steel"),
    B(w / 2 - 0.05, 2.1, 0.04, w / 4 + 0.01, 1.05, d / 2 - 0.02, "steel"),
    B(w, h - 2.1, 0.06, 0, 2.1 + (h - 2.1) / 2, d / 2 - 0.03, glass ? "dark" : "stone"),
    B(0.08, 0.2, 0.02, w / 2 + 0.06, 1.1, d / 2, "light"),
    B(w - 0.2, 0.04, 0.04, 0, 0.95, -d / 2 + 0.1, "steel"),
  ];
  if (glass) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) out.push(B(0.06, h, 0.06, (x * w) / 2, h / 2, (z * d) / 2, "dark"));
  return out;
}

/** New catalogue items: appliances, laundry, garden, roof, stairs and elevator. */
export const EXTRA_ITEMS: CatalogItem[] = [
  { id: "microwave", group: "kitchen", label: ["Microwave", "ميكروويف"], w: 0.5, d: 0.4, socket: true, buy: APPL,
    parts: [B(0.5, 0.3, 0.4, 0, 1.06, 0, "steel"), B(0.32, 0.22, 0.01, -0.06, 1.06, 0.2, "dark"), B(0.08, 0.22, 0.01, 0.18, 1.06, 0.2, "dark")],
    variants: [{ id: "counter", label: ["Countertop", "على الرخامة"] }, { id: "builtin", label: ["Built-in (in a tall unit)", "بلت إن (في دولاب طولي)"], w: 0.6, d: 0.6, parts: [B(0.6, 2.2, 0.6, 0, 1.1, 0, "wood"), B(0.56, 0.38, 0.02, 0, 1.45, 0.3, "dark"), B(0.56, 0.58, 0.02, 0, 0.85, 0.3, "dark")] }],
    colors: APPLIANCE_COLORS },
  { id: "ovenTower", group: "kitchen", label: ["Tall oven unit (built-in oven + microwave)", "دولاب طولي (فرن + ميكروويف بلت إن)"], w: 0.6, d: 0.6, socket: true, buy: KITCH,
    parts: [B(0.6, 2.2, 0.6, 0, 1.1, 0, "wood"), B(0.56, 0.58, 0.02, 0, 0.85, 0.3, "dark"), B(0.56, 0.38, 0.02, 0, 1.45, 0.3, "dark"), B(0.4, 0.02, 0.03, 0, 1.11, 0.32, "steel")], colors: KITCHEN_COLORS },
  { id: "freezer", group: "kitchen", label: ["Freezer", "ديب فريزر"], w: 0.6, d: 0.65, socket: true, buy: APPL,
    parts: [B(0.6, 1.6, 0.65, 0, 0.8, 0, "white"), B(0.02, 0.4, 0.03, 0.24, 1.1, 0.33, "steel")],
    variants: [{ id: "upright", label: ["Upright freezer", "ديب فريزر رأسي"] }, { id: "chest", label: ["Chest freezer", "ديب فريزر أفقي"], w: 1.0, d: 0.6, parts: [B(1.0, 0.85, 0.6, 0, 0.425, 0, "white"), B(1.0, 0.04, 0.6, 0, 0.87, 0, "white"), B(0.2, 0.03, 0.02, 0, 0.8, 0.31, "steel")] }],
    colors: APPLIANCE_COLORS },
  { id: "dryer", group: "bathroom", label: ["Tumble dryer", "مجفف ملابس"], w: 0.6, d: 0.6, socket: true, buy: APPL,
    parts: [B(0.6, 0.85, 0.6, 0, 0.425, 0, "white"), C(0.36, 0.02, 0, 0.5, 0.3, "dark")],
    variants: [{ id: "condenser", label: ["Condenser dryer", "مجفف بالتكثيف"] }, { id: "heatpump", label: ["Heat-pump dryer", "مجفف بمضخة حرارية"] }, { id: "vented", label: ["Vented dryer (needs an outlet)", "مجفف بفتحة تهوية"] }],
    colors: APPLIANCE_COLORS },
  { id: "bidet", group: "bathroom", label: ["Bidet", "بيديه"], w: 0.38, d: 0.55, water: 2, drain: 1, buy: SANI,
    parts: [B(0.36, 0.4, 0.5, 0, 0.2, 0.05, "white"), C(0.03, 0.08, 0, 0.44, -0.12, "steel")],
    variants: [{ id: "floor", label: ["Floor-standing", "أرضي"] }, { id: "hung", label: ["Wall-hung (concealed frame)", "معلق (شاسيه مدفون)"], wallHung: true, concealed: true, parts: [B(0.36, 0.3, 0.5, 0, 0.4, 0.05, "white"), C(0.03, 0.08, 0, 0.59, -0.12, "steel")] }],
    colors: SANITARY_COLORS },
  { id: "ceilingFan", group: "appliance", label: ["Ceiling fan", "مروحة سقف"], w: 1.3, d: 1.3, socket: true, buy: APPL,
    parts: [C(0.03, 0.35, 0, 2.55, 0, "dark"), C(0.2, 0.15, 0, 2.32, 0, "dark"), B(0.55, 0.01, 0.12, 0.33, 2.3, 0, "walnut", 0), B(0.55, 0.01, 0.12, -0.17, 2.3, 0.29, "walnut", -2.094), B(0.55, 0.01, 0.12, -0.17, 2.3, -0.29, "walnut", 2.094), S(0.16, 0.1, 0.16, 0, 2.2, 0, "light")],
    colors: METAL, sizes: [sz("42", "42 inch", "٤٢ بوصة", 1.07, 1.07, 0.45), sz("52", "52 inch", "٥٢ بوصة", 1.32, 1.32, 0.45), sz("56", "56 inch", "٥٦ بوصة", 1.42, 1.42, 0.45)] },
  { id: "shelving", group: "furniture", label: ["Storage shelving", "أرفف تخزين"], w: 1.2, d: 0.5, buy: ["Hardware or furniture store", "محل أدوات أو أثاث"],
    parts: [B(0.04, 2.0, 0.04, -0.58, 1.0, -0.23, "steel"), B(0.04, 2.0, 0.04, 0.58, 1.0, -0.23, "steel"), B(0.04, 2.0, 0.04, -0.58, 1.0, 0.23, "steel"), B(0.04, 2.0, 0.04, 0.58, 1.0, 0.23, "steel"), B(1.2, 0.02, 0.5, 0, 0.2, 0, "steel"), B(1.2, 0.02, 0.5, 0, 0.8, 0, "steel"), B(1.2, 0.02, 0.5, 0, 1.4, 0, "steel"), B(1.2, 0.02, 0.5, 0, 1.98, 0, "steel"), B(0.4, 0.3, 0.35, -0.3, 0.37, 0, "linen"), B(0.45, 0.25, 0.35, 0.25, 0.95, 0, "wood")] },
  // Garden and roof
  { id: "lawn", group: "outdoor", label: ["Lawn (grass)", "نجيلة"], w: 3, d: 3, water: 1, buy: OUT,
    parts: [B(3, 0.03, 3, 0, 0.015, 0, "green")],
    variants: [{ id: "natural", label: ["Natural grass", "نجيل طبيعي"] }, { id: "artificial", label: ["Artificial turf", "نجيل صناعي"], water: 0 }],
    sizes: [sz("2", "2 × 2 m", "٢ × ٢ م", 2, 2, 0.03), sz("3", "3 × 3 m", "٣ × ٣ م", 3, 3, 0.03), sz("4", "4 × 4 m", "٤ × ٤ م", 4, 4, 0.03), sz("5", "5 × 5 m", "٥ × ٥ م", 5, 5, 0.03)] },
  { id: "pergola", group: "outdoor", label: ["Pergola", "برجولة"], w: 3, d: 3, buy: OUT,
    parts: [B(0.12, 2.5, 0.12, -1.44, 1.25, -1.44, "wood"), B(0.12, 2.5, 0.12, 1.44, 1.25, -1.44, "wood"), B(0.12, 2.5, 0.12, -1.44, 1.25, 1.44, "wood"), B(0.12, 2.5, 0.12, 1.44, 1.25, 1.44, "wood"), B(3, 0.15, 0.1, 0, 2.55, -1.44, "wood"), B(3, 0.15, 0.1, 0, 2.55, 1.44, "wood"),
      ...Array.from({ length: 9 }, (_, i) => B(0.06, 0.12, 3.05, -1.4 + i * 0.35, 2.68, 0, "wood"))],
    variants: [{ id: "wood", label: ["Wooden pergola", "برجولة خشب"] }, { id: "alu", label: ["Aluminium louvred pergola", "برجولة ألوميتال بشرائح"] }],
    colors: WOODS, main: "wood", sizes: [sz("3", "3 × 3 m", "٣ × ٣ م", 3, 3, 2.75), sz("4", "4 × 3 m", "٤ × ٣ م", 4, 3, 2.75), sz("5", "5 × 4 m", "٥ × ٤ م", 5, 4, 2.75)] },
  { id: "outdoorSofa", group: "outdoor", label: ["Outdoor rattan seating", "جلسة راتان خارجية"], w: 2.0, d: 0.85, buy: OUT,
    parts: [B(2.0, 0.35, 0.85, 0, 0.2, 0, "rattan"), B(1.9, 0.12, 0.7, 0, 0.42, 0.05, "linen"), B(2.0, 0.4, 0.15, 0, 0.55, -0.35, "rattan"), B(0.12, 0.3, 0.85, -0.94, 0.5, 0, "rattan"), B(0.12, 0.3, 0.85, 0.94, 0.5, 0, "rattan"), B(0.45, 0.35, 0.12, -0.5, 0.62, -0.22, "accent"), B(0.45, 0.35, 0.12, 0.5, 0.62, -0.22, "accent")],
    colors: FABRIC, main: "accent" },
  { id: "outdoorDining", group: "outdoor", label: ["Outdoor dining set (4)", "سفرة خارجية (٤)"], w: 1.8, d: 1.8, buy: OUT,
    parts: [C(1.0, 0.04, 0, 0.73, 0, "rattan"), C(0.1, 0.7, 0, 0.36, 0, "dark"), ...[[0, -0.75], [0, 0.75], [-0.75, 0], [0.75, 0]].flatMap(([x, z]) => [B(0.45, 0.06, 0.45, x, 0.45, z, "rattan"), B(0.45, 0.06, 0.45, x, 0.5, z, "linen")])] },
  { id: "bbq", group: "outdoor", label: ["Built-in BBQ counter", "ركن شواء مبني"], w: 1.6, d: 0.6, buy: OUT,
    parts: [B(1.6, 0.86, 0.6, 0, 0.43, 0, "stone"), B(1.65, 0.05, 0.65, 0, 0.885, 0, "marble"), B(0.7, 0.25, 0.5, -0.3, 1.03, 0, "steel"), B(0.75, 0.02, 0.55, -0.3, 1.17, 0, "dark")],
    variants: [{ id: "charcoal", label: ["Charcoal grill", "شواية فحم"] }, { id: "gas", label: ["Gas grill", "شواية غاز"], gas: true }] },
  { id: "pool", group: "outdoor", label: ["Plunge pool / jacuzzi", "حمام سباحة صغير / جاكوزي"], w: 3.0, d: 2.0, water: 2, drain: 1, socket: true, buy: ["Pool builder", "شركة حمامات سباحة"],
    parts: [B(3.0, 0.3, 2.0, 0, 0.15, 0, "stone"), B(2.7, 0.02, 1.7, 0, 0.29, 0, "water"), B(3.1, 0.04, 0.15, 0, 0.32, -1.0, "marble"), B(3.1, 0.04, 0.15, 0, 0.32, 1.0, "marble"), B(0.15, 0.04, 2.0, -1.5, 0.32, 0, "marble"), B(0.15, 0.04, 2.0, 1.5, 0.32, 0, "marble")],
    variants: [{ id: "plunge", label: ["Plunge pool", "حمام سباحة صغير"] }, { id: "jacuzzi", label: ["Outdoor jacuzzi", "جاكوزي خارجي"], w: 2.0, d: 2.0, parts: [B(2.0, 0.85, 2.0, 0, 0.425, 0, "wood"), C(1.7, 0.02, 0, 0.84, 0, "water"), B(2.05, 0.04, 2.05, 0, 0.87, 0, "dark")] }],
    sizes: [sz("3", "3 × 2 m", "٣ × ٢ م", 3, 2, 0.34), sz("4", "4 × 2.5 m", "٤ × ٢٫٥ م", 4, 2.5, 0.34), sz("5", "5 × 3 m", "٥ × ٣ م", 5, 3, 0.34)] },
  { id: "planter", group: "outdoor", label: ["Planter box", "حوض زرع"], w: 1.2, d: 0.4, water: 1, buy: OUT,
    parts: [B(1.2, 0.5, 0.4, 0, 0.25, 0, "stone"), S(0.5, 0.45, 0.35, -0.3, 0.65, 0, "green"), S(0.55, 0.5, 0.35, 0.3, 0.68, 0, "green")],
    sizes: [sz("80", "80 cm", "٨٠ سم", 0.8, 0.4, 0.9), sz("120", "120 cm", "١٢٠ سم", 1.2, 0.4, 0.9), sz("200", "200 cm", "٢٠٠ سم", 2.0, 0.45, 0.9)] },
  { id: "tree", group: "outdoor", label: ["Tree", "شجرة"], w: 1.6, d: 1.6, water: 1, buy: OUT,
    parts: [C(0.18, 1.6, 0, 0.8, 0, "walnut"), S(1.6, 1.4, 1.6, 0, 2.2, 0, "green"), S(1.0, 0.9, 1.0, 0.35, 2.75, 0.2, "green")],
    variants: [{ id: "shade", label: ["Shade tree", "شجرة ظل"] }, { id: "palm", label: ["Palm", "نخلة"], w: 1.8, d: 1.8, parts: [C(0.22, 3.0, 0, 1.5, 0, "walnut"), B(1.6, 0.03, 0.3, 0.6, 3.0, 0, "green", 0.3), B(1.6, 0.03, 0.3, -0.6, 3.0, 0, "green", -0.3), B(0.3, 0.03, 1.6, 0, 3.0, 0.6, "green", 0.2), B(0.3, 0.03, 1.6, 0, 3.0, -0.6, "green", -0.2)] }, { id: "olive", label: ["Olive tree", "شجرة زيتون"], parts: [C(0.14, 1.1, 0, 0.55, 0, "walnut"), S(1.3, 1.0, 1.3, 0, 1.6, 0, "green")] }] },
  { id: "umbrella", group: "outdoor", label: ["Garden umbrella", "شمسية حديقة"], w: 2.5, d: 2.5, buy: OUT,
    parts: [C(0.05, 2.4, 0, 1.2, 0, "steel"), S(2.5, 0.5, 2.5, 0, 2.35, 0, "linen"), C(0.5, 0.06, 0, 0.03, 0, "dark")], colors: FABRIC, main: "linen" },
  { id: "swing", group: "outdoor", label: ["Swing chair", "مرجيحة"], w: 1.1, d: 1.1, buy: OUT,
    parts: [C(0.06, 2.0, 0, 1.0, -0.45, "dark"), B(0.06, 0.06, 0.55, 0, 1.97, -0.2, "dark"), C(0.01, 0.7, 0, 1.6, 0.05, "dark"), S(0.9, 0.9, 0.8, 0, 0.95, 0.08, "rattan"), B(0.6, 0.1, 0.5, 0, 0.75, 0.12, "linen"), C(0.6, 0.04, 0, 0.02, -0.45, "dark")] },
  { id: "gardenLights", group: "outdoor", label: ["Bollard lights (3)", "أعمدة إنارة حديقة (٣)"], w: 2.0, d: 0.2, socket: true, buy: OUT,
    parts: [-0.8, 0, 0.8].flatMap((x) => [C(0.1, 0.6, x, 0.3, 0, "dark"), C(0.11, 0.08, x, 0.5, 0, "light")]) },
  { id: "hedge", group: "outdoor", label: ["Hedge / fence", "سياج نباتي / سور"], w: 3.0, d: 0.4, water: 1, buy: OUT,
    parts: [B(3.0, 1.2, 0.4, 0, 0.6, 0, "green")],
    variants: [{ id: "hedge", label: ["Hedge", "سياج نباتي"] }, { id: "wood", label: ["Wooden fence", "سور خشب"], d: 0.1, parts: Array.from({ length: 10 }, (_, i) => B(0.26, 1.5, 0.03, -1.35 + i * 0.3, 0.75, 0, "wood")) }],
    sizes: [sz("2", "2 m", "٢ م", 2, 0.4, 1.2), sz("3", "3 m", "٣ م", 3, 0.4, 1.2), sz("5", "5 m", "٥ م", 5, 0.4, 1.2)] },
  { id: "waterTank", group: "outdoor", label: ["Water tank", "خزان مياه"], w: 1.1, d: 1.1, water: 1, buy: ["Plumbing supplier", "مورد سباكة"],
    parts: [C(1.1, 1.3, 0, 0.75, 0, "white"), C(0.3, 0.08, 0, 1.44, 0, "white"), B(1.2, 0.1, 1.2, 0, 0.05, 0, "stone")],
    sizes: [sz("500", "500 litres", "٥٠٠ لتر", 0.9, 0.9, 1.1), sz("1000", "1,000 litres", "١٠٠٠ لتر", 1.1, 1.1, 1.5), sz("2000", "2,000 litres", "٢٠٠٠ لتر", 1.4, 1.4, 1.7)] },
  // Stairs and elevator
  { id: "staircase", group: "structure", label: ["Internal staircase", "سلم داخلي"], w: 1.0, d: 4.48, buy: STAIR,
    parts: stairParts("straight"), main: "marble", colors: STONE_COLORS,
    variants: [
      { id: "straight", label: ["Straight flight", "سلم مستقيم"] },
      { id: "l", label: ["L-shaped with landing", "سلم على شكل L ببسطة"], w: 2.4, d: 2.6, parts: stairParts("l") },
      { id: "u", label: ["U-shaped (two flights)", "سلم على شكل U (قلبتين)"], w: 2.2, d: 2.6, parts: stairParts("u") },
      { id: "spiral", label: ["Spiral", "سلم حلزوني"], w: 1.8, d: 1.8, parts: spiralParts() },
    ],
    sizes: [sz("90", "90 cm wide", "عرض ٩٠ سم", 0.9, 4.48, 2.9), sz("100", "100 cm wide", "عرض ١٠٠ سم", 1.0, 4.48, 2.9), sz("120", "120 cm wide", "عرض ١٢٠ سم", 1.2, 4.48, 2.9)] },
  { id: "elevator", group: "structure", label: ["Home elevator", "مصعد منزلي"], w: 1.4, d: 1.4, socket: true, buy: LIFT,
    parts: liftParts(false),
    variants: [{ id: "shaft", label: ["Enclosed shaft · steel doors", "بئر مغلق · أبواب ستانلس"] }, { id: "glass", label: ["Panoramic glass cabin", "كابينة زجاج بانوراما"], parts: liftParts(true) }],
    sizes: [sz("2", "2 people · cabin 80 × 80", "شخصين · كابينة ٨٠ × ٨٠", 1.2, 1.2, 2.7), sz("4", "4 people · cabin 100 × 120", "٤ أشخاص · كابينة ١٠٠ × ١٢٠", 1.4, 1.6, 2.7), sz("6", "6 people · cabin 110 × 140", "٦ أشخاص · كابينة ١١٠ × ١٤٠", 1.6, 1.8, 2.7)] },
];
