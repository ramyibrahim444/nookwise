// Optional Supabase backend (accounts, shared projects, admin inbox, site content)
// over Supabase's REST APIs — no SDK needed. Turned on by two build-time
// variables; without them the site keeps everything in the visitor's browser.
//   VITE_SUPABASE_URL       = https://<project>.supabase.co
//   VITE_SUPABASE_ANON_KEY  = the project's public "anon" key (safe in the browser;
//                             row-level security in supabase/schema.sql protects data)
import { create } from "zustand";

const URL_ = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, "");
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const cloudEnabled = Boolean(URL_ && ANON);

const SESSION_KEY = "nookwise:session";

export interface Session { accessToken: string; refreshToken: string; expiresAt: number; userId: string; email: string }
export interface CloudProfile { name: string; isAdmin: boolean }

interface AuthState {
  session: Session | null;
  profile: CloudProfile | null;
  set: (p: Partial<Omit<AuthState, "set">>) => void;
}

function readSession(): Session | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function writeSession(s: Session | null) {
  try {
    if (s) window.localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* session then lasts only while the page is open */
  }
}

export const useAuth = create<AuthState>((set) => ({
  session: cloudEnabled ? readSession() : null,
  profile: null,
  set: (p) => set(p),
}));

export class CloudError extends Error {}

interface TokenResponse { access_token: string; refresh_token: string; expires_in: number; user: { id: string; email: string } }

function toSession(t: TokenResponse): Session {
  return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: Date.now() + t.expires_in * 1000, userId: t.user.id, email: t.user.email };
}

async function authCall(path: string, body: unknown): Promise<TokenResponse | null> {
  const res = await fetch(`${URL_}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: ANON!, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<TokenResponse> & { msg?: string; error_description?: string; message?: string };
  if (!res.ok) throw new CloudError(data.error_description || data.msg || data.message || `Sign-in failed (${res.status})`);
  return data.access_token ? (data as TokenResponse) : null;
}

async function validToken(): Promise<string | null> {
  const s = useAuth.getState().session;
  if (!s) return null;
  if (s.expiresAt - Date.now() > 60_000) return s.accessToken;
  try {
    const t = await authCall("token?grant_type=refresh_token", { refresh_token: s.refreshToken });
    if (!t) throw new CloudError("expired");
    const next = toSession(t);
    writeSession(next);
    useAuth.getState().set({ session: next });
    return next.accessToken;
  } catch {
    writeSession(null);
    useAuth.getState().set({ session: null, profile: null });
    return null;
  }
}

async function rest<T>(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<T> {
  const token = init.auth === false ? null : await validToken();
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: ANON!,
      Authorization: `Bearer ${token ?? ANON}`,
      "Content-Type": "application/json",
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) throw new CloudError(`Request failed (${res.status})`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

// ---------- auth ----------

export async function signUp(email: string, password: string, name: string): Promise<"signed-in" | "confirm-email"> {
  const t = await authCall("signup", { email, password, data: { name } });
  if (!t) return "confirm-email";
  await startSession(t);
  return "signed-in";
}

export async function signIn(email: string, password: string) {
  const t = await authCall("token?grant_type=password", { email, password });
  if (!t) throw new CloudError("Sign-in failed");
  await startSession(t);
}

async function startSession(t: TokenResponse) {
  const s = toSession(t);
  writeSession(s);
  useAuth.getState().set({ session: s });
  await loadProfile();
}

export function signOut() {
  writeSession(null);
  useAuth.getState().set({ session: null, profile: null });
}

export async function loadProfile(): Promise<CloudProfile | null> {
  const s = useAuth.getState().session;
  if (!s) return null;
  const rows = await rest<{ name: string | null; is_admin: boolean }[]>(`profiles?id=eq.${s.userId}&select=name,is_admin`);
  const profile = { name: rows[0]?.name ?? s.email.split("@")[0], isAdmin: !!rows[0]?.is_admin };
  useAuth.getState().set({ profile });
  return profile;
}

// ---------- projects ----------

export async function loadProject<T>(): Promise<T | null> {
  const s = useAuth.getState().session;
  if (!s) return null;
  const rows = await rest<{ data: T }[]>(`projects?user_id=eq.${s.userId}&select=data`);
  return rows[0]?.data ?? null;
}

export async function saveProject(data: unknown) {
  const s = useAuth.getState().session;
  if (!s) return;
  await rest("projects?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: s.userId, data, updated_at: new Date().toISOString() }),
  });
}

// ---------- consultation requests ----------

export interface CloudRequest { id: string; name: string; email: string; phone: string; topic: string; message: string; status: "New" | "Contacted"; created_at: string }

export async function submitRequest(r: Omit<CloudRequest, "id" | "status" | "created_at">) {
  const s = useAuth.getState().session;
  await rest("consult_requests", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ ...r, user_id: s?.userId ?? null }),
  });
}

export const listRequests = () => rest<CloudRequest[]>("consult_requests?select=id,name,email,phone,topic,message,status,created_at&order=created_at.desc&limit=200");
export const markContacted = (id: string) => rest(`consult_requests?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status: "Contacted" }) });
export const deleteRequest = (id: string) => rest(`consult_requests?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });

// ---------- site content (admin-managed, public read) ----------

export async function loadSiteContent<T>(): Promise<Partial<Record<"en" | "ar", T>>> {
  const rows = await rest<{ lang: "en" | "ar"; content: T }[]>("site_content?select=lang,content", { auth: false });
  return Object.fromEntries(rows.map((r) => [r.lang, r.content]));
}

export async function saveSiteContent(lang: "en" | "ar", content: unknown) {
  await rest("site_content?on_conflict=lang", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ lang, content, updated_at: new Date().toISOString() }),
  });
}

// ---------- services marketplace (shared records, protected by row-level security) ----------

export type MarketKind = "cat" | "service" | "account" | "job" | "rating" | "request" | "offer" | "template"
  | "notification" | "product" | "merchant" | "settings" | "contact";
export interface MarketRow { id: string; kind: MarketKind; owner: string | null; party: string | null; data: unknown }

export const listMarket = () => rest<MarketRow[]>("market_records?select=id,kind,owner,party,data&order=updated_at.desc&limit=5000");
export const insertMarket = (r: MarketRow) =>
  rest("market_records", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(r) });
export const patchMarket = (r: MarketRow) =>
  rest(`market_records?id=eq.${encodeURIComponent(r.id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ data: r.data, owner: r.owner, party: r.party }) });
export const deleteMarket = (id: string) =>
  rest(`market_records?id=eq.${encodeURIComponent(id)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });

/** Offers per open request, counted by the database (providers can't read rival offers). */
export const offerCounts = () => rest<{ request_id: string; n: number }[]>("rpc/market_offer_counts", { method: "POST", body: "{}" });

/** Ask the Worker to send a notification by email, WhatsApp or SMS (it checks the sender and the record it is about). */
export async function sendNotification(payload: unknown): Promise<Record<string, string> | null> {
  const token = await validToken();
  if (!token) return null;
  const res = await fetch("/api/notify", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) });
  if (res.status === 409) throw new CloudError("not-yet");
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as { channels?: Record<string, string> } | null;
  return data?.channels ?? null;
}
