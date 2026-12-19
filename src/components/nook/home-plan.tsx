import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppShortcut, useShortcutScope } from "@/components/shortcut-provider";
import { pick } from "@/lib/nook-catalog";
import { useLang } from "@/lib/nook-store";
import { snapRoom, type Door, type PlacedRoom } from "@/lib/nook-home";
import type { Room } from "@/lib/nook-data";
import { floorName } from "@/lib/nook-units";
import { cn } from "@/lib/utils";

const TX = {
  title: ["Home plan", "مخطط الشقة"],
  hint: ["Drag rooms so their walls touch to connect them with a doorway. Edges snap together. Arrow keys nudge the selected room.", "اسحب الغرف حتى تتلامس حوائطها لتتصل بباب. الحواف تلتصق تلقائيًا. الأسهم تحرّك الغرفة المحددة."],
  auto: ["Auto-arrange", "ترتيب تلقائي"],
  doors: ["{n} doorways", "{n} أبواب"],
  you: ["You are here", "أنت هنا"],
  label: ["Home plan. {n} rooms.", "مخطط الشقة. {n} غرف."],
} as const;

const FILL: Record<string, string> = {
  living: "#f3e6d3", bedroom: "#e4e8f1", kitchen: "#e6efe3", bathroom: "#ddeef0", dining: "#f2e3dd", corridor: "#eeeae4", balcony: "#e8f0dc",
  garden: "#cfe5bf", roof: "#ece3cf", stairs: "#e6e0d6", elevator: "#dcdcdc", laundry: "#dde8ee", maid: "#e9e4f0", dressing: "#f0e6ea", storage: "#e7e4de",
};

interface Props {
  placed: PlacedRoom[];
  doors: Door[];
  activeId?: string;
  onPick: (id: string) => void;
  onMove: (id: string, px: number, pz: number) => void;
  onAuto: () => void;
  where?: { x: number; z: number; yaw: number } | null;
}

/** Top-down plan of the apartment: drag rooms together to connect them. */
export function HomePlan({ placed, doors, activeId, onPick, onMove, onAuto, where }: Props) {
  const lang = useLang();
  const tx = (k: keyof typeof TX, n?: number) => pick(lang, TX[k]).replace("{n}", String(n ?? ""));
  const svgRef = useRef<SVGSVGElement>(null);
  const [live, setLive] = useState<{ id: string; px: number; pz: number } | null>(null);
  const levels = [...new Set(placed.map((p) => p.level))].sort((a, b) => a - b);
  const activeLevel = placed.find((p) => p.room.id === activeId)?.level;
  const [floorPick, setFloorPick] = useState<number | null>(null);
  const floor = floorPick !== null && levels.includes(floorPick) ? floorPick : activeLevel ?? levels[0] ?? 0;
  const drag = useRef<{ id: string; sx: number; sz: number; ox: number; oz: number; moved: boolean } | null>(null);

  const onFloor = placed.filter((p) => p.level === floor);
  const shown = onFloor.map((p) => (live && p.room.id === live.id ? { ...p, x0: live.px, z0: live.pz, x1: live.px + p.room.width, z1: live.pz + p.room.length } : p));
  const floorDoors = doors.filter((d) => onFloor.some((p) => p.room.id === d.a));
  const xs = shown.flatMap((p) => [p.x0, p.x1]), zs = shown.flatMap((p) => [p.z0, p.z1]);
  const minX = Math.min(0, ...xs) - 1, minZ = Math.min(0, ...zs) - 1;
  const vw = Math.max(6, Math.max(...xs, 0) - minX + 1), vh = Math.max(4, Math.max(...zs, 0) - minZ + 1);

  const toPlan = (cx: number, cy: number) => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: p.x, z: p.y };
  };
  const others = (id: string) => onFloor.filter((p) => p.room.id !== id);

  const down = (e: ReactPointerEvent<SVGGElement>, p: PlacedRoom) => {
    const pt = toPlan(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: p.room.id, sx: pt.x, sz: pt.z, ox: p.x0, oz: p.z0, moved: false };
    onPick(p.room.id);
  };
  const move = (e: ReactPointerEvent<SVGGElement>, r: Room) => {
    const d = drag.current;
    if (!d || d.id !== r.id) return;
    const pt = toPlan(e.clientX, e.clientY);
    if (!pt) return;
    const px = d.ox + pt.x - d.sx, pz = d.oz + pt.z - d.sz;
    if (Math.hypot(pt.x - d.sx, pt.z - d.sz) > 0.05) d.moved = true;
    setLive({ id: r.id, ...snapRoom(Math.round(px * 20) / 20, Math.round(pz * 20) / 20, r, others(r.id)) });
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved && live) onMove(live.id, live.px, live.pz);
    setLive(null);
  };

  const scope = useShortcutScope("home-plan");
  const active = placed.find((p) => p.room.id === activeId);
  const nudge = (dx: number, dz: number) => active && onMove(active.room.id, Math.round((active.x0 + dx) * 100) / 100, Math.round((active.z0 + dz) * 100) / 100);
  const on = { scope, enabled: !!active };
  useAppShortcut("left", () => nudge(-0.1, 0), on);
  useAppShortcut("right", () => nudge(0.1, 0), on);
  useAppShortcut("up", () => nudge(0, -0.1), on);
  useAppShortcut("down", () => nudge(0, 0.1), on);

  return (
    <div className="space-y-2 rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg">{tx("title")}</h3>
          <p className="text-xs text-muted-foreground">{tx("doors", floorDoors.length)}</p>
        </div>
        {levels.length > 1 && (
          <div className="inline-flex flex-wrap rounded-full border p-0.5" role="group" aria-label={pick(lang, ["Floors", "الأدوار"])}>
            {levels.map((L) => (
              <button key={L} type="button" aria-pressed={floor === L} onClick={() => setFloorPick(L)}
                className={cn("rounded-full px-2.5 py-1 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", floor === L ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                {floorName(L, placed.map((p) => p.room), lang)}
              </button>
            ))}
          </div>
        )}
        <Button size="sm" variant="outline" onClick={onAuto}><LayoutGrid className="size-4" /> {tx("auto")}</Button>
      </div>
      <div tabIndex={0} className="rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-ring" {...scope.bindings} dir="ltr">
        <svg ref={svgRef} viewBox={`${minX} ${minZ} ${vw} ${vh}`} className="nk-blueprint block max-h-80 w-full touch-none rounded-lg" role="img" aria-label={tx("label", onFloor.length)}>
          <defs>
            <pattern id="plan-grid" width="1" height="1" patternUnits="userSpaceOnUse">
              <path d="M1 0H0V1" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="0.02" />
            </pattern>
          </defs>
          <rect x={minX} y={minZ} width={vw} height={vh} fill="url(#plan-grid)" />
          {shown.map((p) => {
            const sel = p.room.id === activeId;
            return (
              <g
                key={p.room.id}
                className="cursor-move"
                onPointerDown={(e) => down(e, p)}
                onPointerMove={(e) => move(e, p.room)}
                onPointerUp={up}
                onPointerCancel={() => { drag.current = null; setLive(null); }}
              >
                <rect x={p.x0} y={p.z0} width={p.room.width} height={p.room.length} fill={FILL[p.room.type] ?? "#eee"} stroke={sel ? "var(--primary)" : "#3f3a34"} strokeWidth={sel ? 0.09 : 0.06} />
                <text x={(p.x0 + p.x1) / 2} y={(p.z0 + p.z1) / 2} textAnchor="middle" fontSize={Math.min(0.38, p.room.width / 6)} fill="#2b2722" className="font-medium select-none">{p.room.name}</text>
                <text x={(p.x0 + p.x1) / 2} y={(p.z0 + p.z1) / 2 + 0.42} textAnchor="middle" fontSize={0.26} fill="#6b6359" className="select-none">{p.room.width}×{p.room.length}</text>
              </g>
            );
          })}
          {floorDoors.map((d, i) => (
            <g key={i} pointerEvents="none">
              {d.along === "x" ? (
                <>
                  <line x1={d.x - d.width / 2} y1={d.z} x2={d.x + d.width / 2} y2={d.z} stroke="#fff" strokeWidth="0.14" />
                  <path d={`M${d.x - d.width / 2} ${d.z} A${d.width} ${d.width} 0 0 1 ${d.x + d.width / 2} ${d.z - d.width}`} fill="none" stroke="#c2410c" strokeWidth="0.03" strokeDasharray="0.08 0.06" />
                </>
              ) : (
                <>
                  <line x1={d.x} y1={d.z - d.width / 2} x2={d.x} y2={d.z + d.width / 2} stroke="#fff" strokeWidth="0.14" />
                  <path d={`M${d.x} ${d.z - d.width / 2} A${d.width} ${d.width} 0 0 1 ${d.x + d.width} ${d.z + d.width / 2}`} fill="none" stroke="#c2410c" strokeWidth="0.03" strokeDasharray="0.08 0.06" />
                </>
              )}
            </g>
          ))}
          {where && floor === (activeLevel ?? floor) && (
            <g transform={`translate(${where.x} ${where.z}) rotate(${(-where.yaw * 180) / Math.PI})`} pointerEvents="none">
              <path d="M0 -0.55 L0.32 0.1 L-0.32 0.1 Z" fill="#c2410c" fillOpacity="0.35" />
              <circle r="0.16" fill="#c2410c" stroke="#fff" strokeWidth="0.05"><title>{tx("you")}</title></circle>
            </g>
          )}
        </svg>
      </div>
      <p className="text-xs text-muted-foreground">{tx("hint")}</p>
    </div>
  );
}
