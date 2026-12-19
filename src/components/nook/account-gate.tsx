import { useState, type FormEvent } from "react";
import { LogIn, ShieldCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInAccount, signUpAccount } from "@/lib/market-auth";
import { DEFAULT_PREFS, GOVERNORATES } from "@/lib/market-data";
import { pick, type Bi } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";
import { cn } from "@/lib/utils";

const T = {
  why: ["Requests, quotes, visits and messages go through your Architectly account, so you and the provider both have a record. We email (or WhatsApp/SMS, if you choose) when something arrives.", "الطلبات والعروض والمعاينات والرسائل تتم عبر حسابك على اركيتكتلي ليكون لديك ولدى مقدم الخدمة سجل. نرسل لك بريدًا (أو واتساب/رسالة إن اخترت) عند وصول أي جديد."],
  signIn: ["Sign in", "تسجيل الدخول"], create: ["Create a free account", "أنشئ حسابًا مجانيًا"],
  name: ["Full name", "الاسم بالكامل"], email: ["Email", "البريد الإلكتروني"], phone: ["Mobile number", "رقم الموبايل"], pass: ["Password (8+ characters)", "كلمة المرور (٨ أحرف أو أكثر)"],
  area: ["Governorate", "المحافظة"], go: ["Continue", "متابعة"], wrong: ["Email or password is not right.", "البريد أو كلمة المرور غير صحيحة."],
  exists: ["That email already has an account — sign in instead.", "هذا البريد له حساب بالفعل — سجّل الدخول."],
  bad: ["Check the name, email, mobile number and password.", "راجع الاسم والبريد ورقم الموبايل وكلمة المرور."],
  provider: ["Offering a service? Create a provider account from the Account tab.", "تقدّم خدمة؟ أنشئ حساب مقدم خدمة من تبويب الحساب."],
} as const satisfies Record<string, Bi>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s-]{8,16}$/;

/** Sign in or create a homeowner account inline, before anything is sent to a provider. */
export function AccountGate({ title, className }: { title: Bi; className?: string }) {
  const lang = useLang();
  const tx = (k: keyof typeof T) => pick(lang, T[k]);
  const [mode, setMode] = useState<"in" | "up">("up");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    setErr(null);
    setBusy(true);
    try {
      if (mode === "in") await signInAccount(g("email"), g("pass"));
      else {
        if (g("name").length < 2 || !EMAIL.test(g("email")) || !PHONE.test(g("phone")) || g("pass").length < 8) { setErr(tx("bad")); return; }
        await signUpAccount({ role: "customer", name: g("name"), email: g("email"), phone: g("phone"), city: "", area: g("area") || "cairo", contactPref: "phone", notify: DEFAULT_PREFS, home: { type: "apartment", size: null, stage: "core", moveIn: "" } }, g("pass"));
      }
    } catch (x) {
      setErr(String((x as Error).message) === "exists" ? tx("exists") : mode === "in" ? tx("wrong") : tx("bad"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={cn("space-y-3 rounded-xl border bg-muted/30 p-4", className)}>
      <p className="flex items-start gap-2 text-sm"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" /> <span><span className="font-medium">{pick(lang, title)}</span> {tx("why")}</span></p>
      <div className="inline-flex rounded-full border bg-background p-0.5" role="group">
        {(["up", "in"] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setErr(null); }} className={cn("rounded-full px-3 py-1 text-sm", mode === m ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
            {m === "up" ? tx("create") : tx("signIn")}
          </button>
        ))}
      </div>
      <form onSubmit={(e) => void submit(e)} className="space-y-2" noValidate>
        {mode === "up" && (
          <div className="grid gap-2 sm:grid-cols-2">
            <div><Label htmlFor="gate-name">{tx("name")}</Label><Input id="gate-name" name="name" autoComplete="name" className="mt-1" /></div>
            <div><Label htmlFor="gate-phone">{tx("phone")}</Label><Input id="gate-phone" name="phone" type="tel" autoComplete="tel" dir="ltr" className="mt-1" /></div>
          </div>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <div><Label htmlFor="gate-email">{tx("email")}</Label><Input id="gate-email" name="email" type="email" autoComplete="email" dir="ltr" className="mt-1" /></div>
          <div><Label htmlFor="gate-pass">{tx("pass")}</Label><Input id="gate-pass" name="pass" type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} className="mt-1" /></div>
        </div>
        {mode === "up" && (
          <div className="max-w-56">
            <Label htmlFor="gate-area">{tx("area")}</Label>
            <select id="gate-area" name="area" defaultValue="cairo" className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
              {GOVERNORATES.map((g) => <option key={g.id} value={g.id}>{pick(lang, g.name)}</option>)}
            </select>
          </div>
        )}
        {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
        <Button type="submit" disabled={busy}>{mode === "up" ? <UserPlus className="size-4" /> : <LogIn className="size-4" />} {tx("go")}</Button>
      </form>
      <p className="text-xs text-muted-foreground">{tx("provider")}</p>
    </div>
  );
}
