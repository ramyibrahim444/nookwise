import type { ReactNode, RefObject } from "react";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Static-site version: prints only the target, so "Save as PDF" in the print dialog produces the plan. */
export function PdfExportButton({ targetRef, children }: { targetRef: RefObject<HTMLElement | null>; fileName: string; children?: ReactNode }) {
  const print = () => {
    const el = targetRef.current;
    if (!el) return;
    el.setAttribute("data-print-target", "");
    const done = () => { el.removeAttribute("data-print-target"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();
  };
  return (
    <Button variant="outline" onClick={print}>
      <FileDown className="size-4" /> {children}
    </Button>
  );
}
