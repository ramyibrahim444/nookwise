import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { uid, useNook, useT } from "@/lib/nook-store";
import { cloudEnabled, submitRequest } from "@/lib/cloud";

interface Props { topic: string | null; onClose: () => void }

export function ConsultDialog({ topic, onClose }: Props) {
  const profile = useNook((s) => s.profile);
  const update = useNook((s) => s.update);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const t = useT();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const email = String(f.get("email") ?? "").trim();
    const phone = String(f.get("phone") ?? "").trim();
    const message = String(f.get("message") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError(t("consult.badEmail")); return; }
    if (phone.replace(/\D/g, "").length < 7) { setError(t("consult.badPhone")); return; }
    if (cloudEnabled) {
      setSending(true);
      try {
        await submitRequest({ name, email, phone, topic: topic ?? t("topic.general"), message });
        toast.success(t("consult.sent"));
        setError(null);
        onClose();
      } catch {
        setError(t("consult.sendFail"));
      } finally {
        setSending(false);
      }
      return;
    }
    update((d) => ({
      ...d,
      requests: [{ id: uid("q"), name, email, phone, topic: topic ?? t("topic.general"), message, createdAt: new Date().toISOString(), status: "New" }, ...d.requests],
    }));
    const st = useNook.getState().saveState;
    if (st === "saved") toast.success(t("consult.ok"));
    else toast.error(t("consult.fail"));
    setError(null);
    onClose();
  };

  return (
    <Dialog open={topic !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">{t("consult.title")}</DialogTitle>
          <DialogDescription>{t("consult.about")}: {topic}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3" key={topic ?? "none"}>
          <div>
            <Label htmlFor="c-name">{t("consult.name")}</Label>
            <Input id="c-name" name="name" required className="mt-1" defaultValue={profile?.name ?? ""} autoComplete="name" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="c-email">{t("consult.email")}</Label>
              <Input id="c-email" name="email" type="email" required className="mt-1" defaultValue={profile?.email ?? ""} autoComplete="email" />
            </div>
            <div>
              <Label htmlFor="c-phone">{t("consult.phone")}</Label>
              <Input id="c-phone" name="phone" type="tel" required className="mt-1" autoComplete="tel" dir="ltr" />
            </div>
          </div>
          <div>
            <Label htmlFor="c-msg">{t("consult.msg")}</Label>
            <Textarea id="c-msg" name="message" rows={3} className="mt-1" />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>{t("consult.cancel")}</Button>
            <Button type="submit" disabled={sending}>{sending ? t("consult.sending") : t("consult.submit")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
