// Rule-based answers for the in-window assistant. Used when no AI endpoint is
// available, or when the AI call fails. Never presented as AI.
import type { Room } from "@/lib/nook-data";
import { CONCEPTS, guideReply } from "@/lib/nook-data";
import { GUIDE_FALLBACK_AR, guideReplyAr, type Lang } from "@/lib/nook-i18n";
import { defaultItems, roomTypeLabel, type RoomType } from "@/lib/nook-catalog";
import { budgetOf, stepMaterials, type Answers, type Qty, type Step } from "@/lib/nook-plan";
import type { DockActions } from "@/lib/nook-ai";

export interface RuleAnswer { reply: string; actions: DockActions }

const L = (lang: Lang, en: string, ar: string) => (lang === "ar" ? ar : en);
const fmt = (n: number, lang: Lang) => Math.round(n).toLocaleString(lang === "ar" ? "ar-EG" : "en-US");

const ROOM_TIPS: Record<RoomType, [string, string]> = {
  living: ["Keep a 90 cm walkway from the door, face the sofa to the TV wall, and plan sockets and a data point behind the TV unit before plastering.", "اترك ممرًا ٩٠ سم من الباب، اجعل الكنبة مواجهة لحائط التلفزيون، وخطط للبرايز ونقطة الإنترنت خلف وحدة التلفزيون قبل المحارة."],
  bedroom: ["Leave 60–70 cm on both sides of the bed, put switches by the bed for the main light, and keep the wardrobe away from the AC's airflow.", "اترك ٦٠–٧٠ سم على جانبي السرير، ضع مفاتيح الإضاءة بجوار السرير، وابعد الدولاب عن اتجاه هواء التكييف."],
  kitchen: ["Keep sink, cooker and fridge in a working triangle, add a socket every 60–90 cm along the worktop, and never put the cooker under a window.", "اجعل الحوض والبوتاجاز والثلاجة في مثلث عمل، أضف بريزة كل ٦٠–٩٠ سم على الرخامة، ولا تضع البوتاجاز تحت شباك."],
  bathroom: ["Slope the floor towards the drain, waterproof up the walls, keep the heater outside the shower zone, and leave a maintenance hatch.", "اعمل ميول للأرضية نحو الصفاية، اعزل الحوائط لارتفاع مناسب، ابعد السخان عن منطقة الدش، واترك فتحة صيانة."],
  dining: ["Allow about 90 cm behind each chair and centre a pendant light over the table; plan its point before the ceiling closes.", "اترك حوالي ٩٠ سم خلف كل كرسي، وضع النجفة في منتصف السفرة؛ حدد مكان نقطتها قبل قفل السقف."],
  corridor: ["Use two-way switches at each end, a durable floor, and keep at least 1 m clear width.", "استخدم مفاتيح ديفيرتير عند الطرفين، وأرضية متينة، واترك عرضًا لا يقل عن متر."],
  balcony: ["Slope the floor outwards to the drain, use anti-slip outdoor tiles, and add a waterproof socket and light.", "اعمل ميول للخارج نحو الصفاية، استخدم بلاط خارجي مانع للانزلاق، وأضف بريزة وإضاءة مقاومة للمياه."],
};

export function spaceRules(msg: string, hasImage: boolean, room: Room | undefined, lang: Lang): RuleAnswer {
  if (!room) return { reply: L(lang, "Add a room first, then ask me about it.", "أضف غرفة أولًا ثم اسألني عنها."), actions: {} };
  const s = msg.toLowerCase();
  if (hasImage) {
    return {
      reply: L(lang,
        "Reading photos and drawings needs the AI assistant, which isn't connected here. Use \"Measure from a photo or video\" on the left: draw a line over something you know (a door is about 0.9 m wide), then measure the walls.",
        "قراءة الصور والرسومات تحتاج مساعد الذكاء الاصطناعي، وهو غير متصل هنا. استخدم \"القياس من صورة أو فيديو\": ارسم خطًا على شيء معروف المقاس (الباب حوالي ٠٫٩ م) ثم قِس الحوائط."),
      actions: {},
    };
  }
  if (/(layout|arrange|furnish|design|place|suggest|ترتيب|رتب|صمم|تصميم|توزيع|فرش)/.test(s)) {
    const items = defaultItems(room.type, room.width, room.length);
    return {
      reply: L(lang,
        `Here is a starter layout for a ${roomTypeLabel(room.type, "en").toLowerCase()} of ${room.width} × ${room.length} m (${items.length} items). Apply it, then drag pieces to fine-tune.`,
        `هذا توزيع مبدئي لـ${roomTypeLabel(room.type, "ar")} مقاس ${room.width} × ${room.length} م (${items.length} قطع). طبّقه ثم اسحب القطع لضبطها.`),
      actions: { layout: items },
    };
  }
  if (/(size|area|big|small|مساحة|مقاس|كبير|صغير)/.test(s)) {
    const floor = room.width * room.length, walls = 2 * (room.width + room.length) * room.height;
    return { reply: L(lang, `${room.name}: floor ${floor.toFixed(1)} m², walls about ${walls.toFixed(1)} m² before openings, ceiling height ${room.height} m.`, `${room.name}: الأرضية ${floor.toFixed(1)} م²، الحوائط حوالي ${walls.toFixed(1)} م² قبل خصم الفتحات، الارتفاع ${room.height} م.`), actions: {} };
  }
  return { reply: L(lang, `Tip for this ${roomTypeLabel(room.type, "en").toLowerCase()}: ${ROOM_TIPS[room.type][0]} Ask me to "suggest a layout" to place furniture automatically.`, `نصيحة لهذه ${roomTypeLabel(room.type, "ar")}: ${ROOM_TIPS[room.type][1]} اطلب "اقترح توزيع" لوضع الأثاث تلقائيًا.`), actions: {} };
}

export function planRules(msg: string, step: Step | undefined, answers: Answers, q: Qty, netArea: number, lang: Lang): RuleAnswer {
  const s = msg.toLowerCase();
  if (/(budget|cost|price|how much|ميزانية|تكلفة|سعر|كام)/.test(s)) {
    const b = budgetOf(netArea, answers);
    const range = b.high === null ? L(lang, `from ${fmt(b.low, lang)} EGP`, `من ${fmt(b.low, lang)} جنيه`) : `${fmt(b.low, lang)}–${fmt(b.high, lang)} ${L(lang, "EGP", "جنيه")}`;
    return { reply: L(lang, `For about ${netArea.toFixed(0)} m² net at your finishing level, plan ${range}, plus a 10–15% contingency. Furniture and appliances are extra. Get a priced bill of quantities after a site visit.`, `لحوالي ${netArea.toFixed(0)} م² صافي بمستوى التشطيب المختار، خطط لـ${range} مع احتياطي ١٠–١٥٪. الأثاث والأجهزة خارج هذا الرقم. اطلب مقايسة مسعّرة بعد معاينة.`), actions: {} };
  }
  if (!step) return { reply: L(lang, "Open a step in the plan and ask me about it.", "افتح خطوة في الخطة واسألني عنها."), actions: {} };
  const title = step.title[lang === "ar" ? 1 : 0];
  if (/(material|buy|need|quantity|خامات|مواد|كمية|اشتري|محتاج)/.test(s)) {
    const mats = stepMaterials(step, answers, q).slice(0, 6).map((x) => `${x.m.item[lang === "ar" ? 1 : 0]}: ${x.qty} ${x.m.unit[lang === "ar" ? 1 : 0]}`);
    return { reply: mats.length ? `${title} — ${mats.join(" · ")}` : L(lang, `${title} has no materials for your choices.`, `${title} لا تحتاج خامات حسب اختياراتك.`), actions: {} };
  }
  const ms = step.milestones.slice(0, 3).map((m) => m[lang === "ar" ? 1 : 0]).join(" · ");
  return { reply: `${title}: ${step.summary[lang === "ar" ? 1 : 0]} ${L(lang, "Check:", "راجع:")} ${ms}`, actions: {} };
}

export function conceptRules(msg: string, lang: Lang): RuleAnswer {
  const ar = guideReplyAr(msg);
  const en = guideReply(msg);
  const r = ar ?? (lang === "ar" && en.text.startsWith("Try words") ? { text: GUIDE_FALLBACK_AR, patch: {}, conceptId: undefined } : en);
  const c = r.conceptId ? CONCEPTS.find((x) => x.id === r.conceptId) : undefined;
  const colors = c ? { wall: c.wall, floor: c.floor, accent: c.accent } : r.patch;
  return { reply: r.text, actions: Object.keys(colors).length ? { colors } : {} };
}
