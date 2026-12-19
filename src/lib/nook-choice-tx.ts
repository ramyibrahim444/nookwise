import { pick } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";

export const CHOICE_TX = {
  title: ["Your choices", "اختياراتك"],
  intro: ["Before we size materials, answer 13 quick questions about your flat and the finishes you want. Each option explains what it means — not sure? keep the recommended one.", "قبل حساب الخامات، أجب عن ١٣ سؤالًا سريعًا عن شقتك والتشطيبات التي تريدها. كل خيار يشرح معناه — لست متأكدًا؟ اترك الخيار الموصى به."],
  start: ["Answer the questions", "أجب عن الأسئلة"],
  quick: ["Use recommended choices", "استخدم الاختيارات الموصى بها"],
  edit: ["Change answers", "تعديل الإجابات"],
  q: ["Question {n} of {t}", "سؤال {n} من {t}"],
  rec: ["Recommended", "موصى به"],
  back: ["Back", "السابق"],
  next: ["Next", "التالي"],
  finish: ["See my materials", "اعرض الخامات"],
  locked: ["Materials appear after you answer the choices above, so quantities match what you'll actually buy.", "تظهر الخامات بعد الإجابة عن الاختيارات أعلاه، لتطابق الكميات ما ستشتريه فعلًا."],
  saved: ["Choices saved. Materials updated.", "تم حفظ اختياراتك وتحديث الخامات."],
} as const;

export function useChoiceTx() {
  const lang = useLang();
  return (k: keyof typeof CHOICE_TX, vars?: Record<string, string | number>) => {
    let s: string = pick(lang, CHOICE_TX[k]);
    if (vars) for (const [key, v] of Object.entries(vars)) s = s.split(`{${key}}`).join(String(v));
    return s;
  };
}

