import { useCallback, useEffect, useState } from "react";
import { cloudEnabled, deleteRequest, listRequests, markContacted } from "@/lib/cloud";
import type { ConsultRequest } from "@/lib/nook-store";
import { Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { askAssistant } from "@/lib/ai";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useConfirm } from "@/hooks/use-confirm";
import { DEFAULT_CONTENT, type SiteContent } from "@/lib/nook-data";
import { contentKey, uid, useContent, useNook, useT } from "@/lib/nook-store";
import { DEFAULT_CONTENT_AR } from "@/lib/nook-i18n";
import { cn } from "@/lib/utils";

export function AdminSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const content = useContent();
  const lang = useNook((s) => s.lang);
  const t = useT();
  const localRequests = useNook((s) => s.requests);
  const [cloudReqs, setCloudReqs] = useState<ConsultRequest[] | null>(null);
  const [reqError, setReqError] = useState(false);
  const requests = cloudEnabled ? cloudReqs ?? [] : localRequests;
  const update = useNook((s) => s.update);
  const confirm = useConfirm();
  const [drafting, setDrafting] = useState<string | null>(null);

  const draftPage = async (id: string, title: string, body: string) => {
    setDrafting(id);
    try {
      const a = await askAssistant({ task: "draft", message: t("admin.draftQ", { t: title, b: body }), lang, context: {} });
      setContent((c) => ({ ...c, pages: c.pages.map((x) => (x.id === id ? { ...x, body: a.reply } : x)) }));
    } catch {
      toast.error(t("admin.draftFail"));
    } finally {
      setDrafting(null);
    }
  };

  const setContent = (fn: (c: SiteContent) => SiteContent) => update((d) => ({ ...d, [contentKey(lang)]: fn(d[contentKey(lang)]) }));

  const remove = async (what: string, run: () => void) => {
    if (await confirm({ title: t("admin.deleteQ", { what }), confirmLabel: t("admin.delete"), cancelLabel: t("consult.cancel"), destructive: true })) run();
  };

  const newCount = requests.filter((r) => r.status === "New").length;

  const reload = useCallback(() => {
    if (!cloudEnabled) return;
    listRequests()
      .then((rows) => { setCloudReqs(rows.map((r) => ({ ...r, createdAt: r.created_at }))); setReqError(false); })
      .catch(() => setReqError(true));
  }, []);
  useEffect(() => { if (open) reload(); }, [open, reload]);

  const markDone = (id: string) => {
    if (cloudEnabled) markContacted(id).then(reload).catch(() => setReqError(true));
    else update((d) => ({ ...d, requests: d.requests.map((x) => (x.id === id ? { ...x, status: "Contacted" } : x)) }));
  };
  const dropRequest = (id: string) => {
    if (cloudEnabled) deleteRequest(id).then(reload).catch(() => setReqError(true));
    else update((d) => ({ ...d, requests: d.requests.filter((x) => x.id !== id) }));
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl font-normal">{t("nav.editor")}</SheetTitle>
          <SheetDescription>{t("admin.desc", { lang: t("admin.langName") })}</SheetDescription>
        </SheetHeader>
        <Tabs defaultValue="hero" className="px-4 pb-6">
          <TabsList className="h-auto w-full flex-wrap">
            <TabsTrigger value="hero">{t("admin.hero")}</TabsTrigger>
            <TabsTrigger value="faq">{t("admin.faq")}</TabsTrigger>
            <TabsTrigger value="pages">{t("admin.pages")}</TabsTrigger>
            <TabsTrigger value="requests">{t("admin.requests")}{newCount > 0 && ` (${newCount})`}</TabsTrigger>
          </TabsList>

          <TabsContent value="hero" className="space-y-4 pt-4">
            <div>
              <Label htmlFor="a-eyebrow">{t("admin.eyebrow")}</Label>
              <Input id="a-eyebrow" className="mt-1" value={content.heroEyebrow} onChange={(e) => setContent((c) => ({ ...c, heroEyebrow: e.target.value }))} />
            </div>
            <div>
              <Label htmlFor="a-title">{t("admin.headline")}</Label>
              <Textarea id="a-title" rows={2} className="mt-1" value={content.heroTitle} onChange={(e) => setContent((c) => ({ ...c, heroTitle: e.target.value }))} />
            </div>
            <div>
              <Label htmlFor="a-body">{t("admin.intro")}</Label>
              <Textarea id="a-body" rows={4} className="mt-1" value={content.heroBody} onChange={(e) => setContent((c) => ({ ...c, heroBody: e.target.value }))} />
            </div>
            {content.benefits.map((b, i) => (
              <fieldset key={b.id} className="space-y-2 rounded-lg border p-3">
                <legend className="px-1 text-sm font-medium">{t("admin.benefit")} {i + 1}</legend>
                <Label htmlFor={`a-b-t-${b.id}`} className="sr-only">{t("admin.benefit")} {i + 1} {t("admin.benefitTitle")}</Label>
                <Input id={`a-b-t-${b.id}`} value={b.title} onChange={(e) => setContent((c) => ({ ...c, benefits: c.benefits.map((x) => (x.id === b.id ? { ...x, title: e.target.value } : x)) }))} />
                <Label htmlFor={`a-b-b-${b.id}`} className="sr-only">{t("admin.benefit")} {i + 1} {t("admin.benefitText")}</Label>
                <Textarea id={`a-b-b-${b.id}`} rows={3} value={b.body} onChange={(e) => setContent((c) => ({ ...c, benefits: c.benefits.map((x) => (x.id === b.id ? { ...x, body: e.target.value } : x)) }))} />
              </fieldset>
            ))}
            <Button
              variant="ghost"
              onClick={async () => {
                if (await confirm({ title: t("admin.restoreQ"), description: t("admin.restoreD"), confirmLabel: t("admin.restoreBtn"), cancelLabel: t("consult.cancel"), destructive: true }))
                  setContent(() => (lang === "ar" ? DEFAULT_CONTENT_AR : DEFAULT_CONTENT));
              }}
            >
              <RotateCcw className="size-4" /> {t("admin.restore")}
            </Button>
          </TabsContent>

          <TabsContent value="faq" className="space-y-3 pt-4">
            {content.faqs.map((f, i) => (
              <fieldset key={f.id} className="space-y-2 rounded-lg border p-3">
                <legend className="px-1 text-sm font-medium">{t("admin.question")} {i + 1}</legend>
                <Label htmlFor={`a-q-${f.id}`} className="sr-only">{t("admin.question")}</Label>
                <Input id={`a-q-${f.id}`} value={f.q} onChange={(e) => setContent((c) => ({ ...c, faqs: c.faqs.map((x) => (x.id === f.id ? { ...x, q: e.target.value } : x)) }))} />
                <Label htmlFor={`a-a-${f.id}`} className="sr-only">{t("admin.answer")}</Label>
                <Textarea id={`a-a-${f.id}`} rows={3} value={f.a} onChange={(e) => setContent((c) => ({ ...c, faqs: c.faqs.map((x) => (x.id === f.id ? { ...x, a: e.target.value } : x)) }))} />
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(t("admin.thisQ"), () => setContent((c) => ({ ...c, faqs: c.faqs.filter((x) => x.id !== f.id) })))}>
                  <Trash2 className="size-4" /> {t("admin.delete")}
                </Button>
              </fieldset>
            ))}
            <Button variant="outline" onClick={() => setContent((c) => ({ ...c, faqs: [...c.faqs, { id: uid("f"), q: t("admin.newQ"), a: t("admin.answer") }] }))}>
              <Plus className="size-4" /> {t("admin.addQ")}
            </Button>
          </TabsContent>

          <TabsContent value="pages" className="space-y-3 pt-4">
            {content.pages.length === 0 && <p className="text-sm">{t("admin.noPages")}</p>}
            {content.pages.map((p) => (
              <fieldset key={p.id} className="space-y-2 rounded-lg border p-3">
                <legend className="px-1 text-sm font-medium">{p.title || t("admin.untitled")}</legend>
                <Label htmlFor={`a-pt-${p.id}`}>{t("admin.title")}</Label>
                <Input id={`a-pt-${p.id}`} value={p.title} onChange={(e) => setContent((c) => ({ ...c, pages: c.pages.map((x) => (x.id === p.id ? { ...x, title: e.target.value } : x)) }))} />
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={`a-pb-${p.id}`}>{t("admin.body")}</Label>
                  <Button size="sm" variant="ghost" disabled={drafting === p.id} onClick={() => draftPage(p.id, p.title, p.body)}>
                    <Sparkles className="size-4" /> {drafting === p.id ? t("admin.drafting") : t("admin.draft")}
                  </Button>
                </div>
                <Textarea id={`a-pb-${p.id}`} rows={5} value={p.body} onChange={(e) => setContent((c) => ({ ...c, pages: c.pages.map((x) => (x.id === p.id ? { ...x, body: e.target.value } : x)) }))} />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Switch id={`a-pv-${p.id}`} checked={p.visible} onCheckedChange={(v) => setContent((c) => ({ ...c, pages: c.pages.map((x) => (x.id === p.id ? { ...x, visible: v } : x)) }))} />
                    <Label htmlFor={`a-pv-${p.id}`}>{t("admin.published")}</Label>
                  </div>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(t("admin.pageQ", { t: p.title }), () => setContent((c) => ({ ...c, pages: c.pages.filter((x) => x.id !== p.id) })))}>
                    <Trash2 className="size-4" /> {t("admin.deletePage")}
                  </Button>
                </div>
              </fieldset>
            ))}
            <Button variant="outline" onClick={() => setContent((c) => ({ ...c, pages: [...c.pages, { id: uid("p"), title: t("admin.newPageT"), body: t("admin.newPageB"), visible: true }] }))}>
              <Plus className="size-4" /> {t("admin.createPage")}
            </Button>
          </TabsContent>

          <TabsContent value="requests" className="space-y-3 pt-4">
            {cloudEnabled && (
              <Button size="sm" variant="outline" onClick={reload}><RotateCcw className="size-4" /> {t("admin.refresh")}</Button>
            )}
            {reqError && <p role="alert" className="text-sm text-destructive">{t("admin.loadFail")}</p>}
            {requests.length === 0 && <p className="text-sm">{t("admin.noReq")}</p>}
            {requests.map((r) => (
              <article key={r.id} className="rounded-lg border p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{r.name || t("admin.noName")} · {r.topic}</p>
                    <p><span dir="ltr">{r.email}</span> · <span dir="ltr">{r.phone}</span></p>
                    <p className="text-muted-foreground">{new Date(r.createdAt).toLocaleString(lang === "ar" ? "ar" : undefined)}</p>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", r.status === "New" ? "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200" : "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200")}>{t(`status.${r.status}` as const)}</span>
                </div>
                {r.message && <p className="mt-2">{r.message}</p>}
                <div className="mt-2 flex gap-2">
                  {r.status === "New" && (
                    <Button size="sm" variant="outline" onClick={() => markDone(r.id)}>{t("admin.markDone")}</Button>
                  )}
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(t("admin.thisReq"), () => dropRequest(r.id))}>
                    <Trash2 className="size-4" /> {t("admin.delete")}
                  </Button>
                </div>
              </article>
            ))}
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
