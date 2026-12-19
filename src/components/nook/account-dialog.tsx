import { useState, type FormEvent } from "react";
import { CloudError, cloudEnabled, signIn, signOut, signUp, useAuth } from "@/lib/cloud";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNook, useT } from "@/lib/nook-store";
import { useUi } from "@/lib/nook-ui";

export function StorageNote() {
  const saveState = useNook((s) => s.saveState);
  const signedIn = useAuth((s) => !!s.session);
  const t = useT();
  if (signedIn) return <p className="text-xs font-medium">{t("auth.synced")}</p>;
  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-medium">{t("store.note")}</summary>
      <p className="mt-1 max-w-sm">
        {t("store.detail")}
      </p>
      {saveState === "failed" && (
        <p role="alert" className="mt-1 font-medium text-destructive">{t("store.failed")}</p>
      )}
      {saveState === "unreadable" && (
        <p role="alert" className="mt-1 font-medium text-destructive">{t("store.unreadable")}</p>
      )}
    </details>
  );
}

function LocalAccountDialog() {
  const open = useUi((s) => s.accountOpen);
  const setUi = useUi((s) => s.set);
  const profile = useNook((s) => s.profile);
  const update = useNook((s) => s.update);
  const t = useT();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const email = String(f.get("email") ?? "").trim();
    update((d) => ({ ...d, profile: { name, email } }));
    if (useNook.getState().saveState === "saved") toast.success(t("acct.welcome", { name: name.split(" ")[0] || t("acct.friend") }));
    else toast.error(t("acct.fail"));
    setUi({ accountOpen: false });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => setUi({ accountOpen: o })}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">{profile ? t("acct.titleYou") : t("acct.titleNew")}</DialogTitle>
          <DialogDescription>
            {profile ? t("acct.descYou", { name: profile.name }) : t("acct.descNew")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3" key={profile?.email ?? "new"}>
          <div>
            <Label htmlFor="p-name">{t("consult.name")}</Label>
            <Input id="p-name" name="name" required className="mt-1" defaultValue={profile?.name ?? ""} autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="p-email">{t("consult.email")}</Label>
            <Input id="p-email" name="email" type="email" required className="mt-1" defaultValue={profile?.email ?? ""} autoComplete="email" />
          </div>
          <StorageNote />
          <DialogFooter>
            {profile && (
              <Button type="button" variant="ghost" onClick={() => { update((d) => ({ ...d, profile: null })); setUi({ accountOpen: false }); }}>
                {t("acct.signOut")}
              </Button>
            )}
            <Button type="submit">{profile ? t("acct.update") : t("acct.create")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CloudAccountDialog() {
  const open = useUi((s) => s.accountOpen);
  const setUi = useUi((s) => s.set);
  const session = useAuth((s) => s.session);
  const profile = useAuth((s) => s.profile);
  const t = useT();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    const name = String(f.get("name") ?? "").trim();
    if (password.length < 8) { setError(t("auth.pwShort")); return; }
    setBusy(true);
    setError(null);
    try {
      if (mode === "up") {
        const r = await signUp(email, password, name);
        if (r === "confirm-email") { toast.success(t("auth.confirm")); setMode("in"); return; }
      } else {
        await signIn(email, password);
      }
      toast.success(t("acct.welcome", { name: (name || email).split(/[ @]/)[0] }));
      setUi({ accountOpen: false });
    } catch (err) {
      setError(err instanceof CloudError ? err.message : t("consult.sendFail"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => setUi({ accountOpen: o })}>
      <DialogContent>
        {session ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl font-normal">{t("acct.titleYou")}</DialogTitle>
              <DialogDescription>{t("auth.signedIn", { email: session.email })}</DialogDescription>
            </DialogHeader>
            <p className="text-sm">{t("auth.synced")}</p>
            {profile?.isAdmin && <p className="w-fit rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-900 dark:bg-blue-950 dark:text-blue-200">{t("auth.admin")}</p>}
            <DialogFooter>
              <Button variant="ghost" onClick={() => { signOut(); setUi({ accountOpen: false, adminOpen: false }); }}>{t("acct.signOut")}</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl font-normal">{mode === "in" ? t("auth.signInTitle") : t("auth.signUpTitle")}</DialogTitle>
              <DialogDescription>{t("auth.desc")}</DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-3" key={mode}>
              {mode === "up" && (
                <div>
                  <Label htmlFor="au-name">{t("consult.name")}</Label>
                  <Input id="au-name" name="name" required className="mt-1" autoComplete="name" />
                </div>
              )}
              <div>
                <Label htmlFor="au-email">{t("consult.email")}</Label>
                <Input id="au-email" name="email" type="email" required className="mt-1" autoComplete="email" dir="ltr" />
              </div>
              <div>
                <Label htmlFor="au-pw">{t("auth.password")}</Label>
                <Input id="au-pw" name="password" type="password" required minLength={8} className="mt-1" autoComplete={mode === "up" ? "new-password" : "current-password"} dir="ltr" />
              </div>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
                <Button type="button" variant="link" className="px-0" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(null); }}>
                  {mode === "in" ? t("auth.toSignUp") : t("auth.toSignIn")}
                </Button>
                <Button type="submit" disabled={busy}>{busy ? t("auth.busy") : mode === "in" ? t("auth.signIn") : t("auth.signUp")}</Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export const AccountDialog = cloudEnabled ? CloudAccountDialog : LocalAccountDialog;
