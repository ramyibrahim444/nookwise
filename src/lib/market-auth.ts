import { CloudError, cloudEnabled, signIn, signOut, signUp, useAuth } from "@/lib/cloud";
import { AuthError, localSignIn, localSignUp, useMarket, type NewAccount } from "@/lib/market-store";
import { pick } from "@/lib/nook-catalog";
import { useNook } from "@/lib/nook-store";

// Marketplace sign-up and sign-in. With Supabase configured, accounts use its
// secure sign-in and the profile is stored in the shared database (id = user id).
// Without it, accounts are kept in this browser.
export const authMode: "device" | "cloud" = cloudEnabled ? "cloud" : "device";

const PENDING = "nookwise:pending-profile";
const lang = () => useNook.getState().lang;

export async function signUpAccount(data: NewAccount, password: string): Promise<string> {
  if (!cloudEnabled) return localSignUp(data, password);
  try {
    const r = await signUp(data.email.trim(), password, data.name);
    if (r === "confirm-email") {
      try { window.localStorage.setItem(PENDING, JSON.stringify(data)); } catch { /* profile re-entered later */ }
      throw new AuthError(pick(lang(), ["Check your email to confirm your account, then sign in — your profile is kept.", "تحقق من بريدك لتأكيد الحساب ثم سجّل الدخول — سيتم حفظ ملفك."]));
    }
  } catch (e) {
    if (e instanceof AuthError) throw e;
    throw new AuthError(e instanceof CloudError ? e.message : "exists");
  }
  const uid = useAuth.getState().session!.userId;
  return localSignUp(data, "", uid);
}

/** Demo accounts (Admin → Test accounts) sign in on this device only; nothing they do is saved to the database or sent. */
const DEMO = /@demo\.architectly\.app$/i;

export async function signInAccount(email: string, password: string): Promise<string> {
  if (!cloudEnabled) return localSignIn(email, password);
  if (DEMO.test(email.trim())) {
    const id = await localSignIn(email, password);
    useMarket.setState({ simulating: "" });
    return id;
  }
  try { await signIn(email.trim(), password); } catch { throw new AuthError("wrong"); }
  const s = useAuth.getState().session!;
  const m = useMarket.getState();
  if (!m.accounts.some((a) => a.id === s.userId)) {
    let pending: NewAccount | null = null;
    try { const raw = window.localStorage.getItem(PENDING); pending = raw ? (JSON.parse(raw) as NewAccount) : null; } catch { pending = null; }
    if (pending && pending.email.trim().toLowerCase() === s.email.toLowerCase()) {
      await localSignUp(pending, "", s.userId);
      try { window.localStorage.removeItem(PENDING); } catch { /* ignore */ }
    } else {
      const name = useAuth.getState().profile?.name ?? s.email.split("@")[0];
      await localSignUp({ role: "customer", name, email: s.email, phone: "", city: "", area: "cairo", contactPref: "email", home: { type: "apartment", size: null, stage: "core", moveIn: "" } }, "", s.userId);
    }
  }
  m.setMe(s.userId);
  return s.userId;
}

export async function signOutAccount() {
  const demo = useMarket.getState().simulating !== null;
  if (cloudEnabled && !demo) signOut();
  useMarket.setState({ simulating: null });
  useMarket.getState().setMe(demo ? (useAuth.getState().session?.userId ?? null) : null);
}
