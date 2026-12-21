import type { Room } from "@/lib/nook-data";
import { analyze, innerPoint, nodeMap, openingSpan, wallThickness, type FloorPlan } from "@/lib/fp-model";
import { wallHubs, wallOutlines } from "@/lib/fp-draw";
import { roomShape } from "@/lib/fp-rooms";
import { openingStyle, ROOM_FILL, ROOM_TONE } from "@/lib/fp-library";

/**
 * A print-ready drawing of one floor: colour-coded rooms with areas, walls, doors, windows, columns and wall lengths.
 * With `onRoom`, rooms can be tapped (the picked one is outlined); the same choice must also be offered as buttons.
 */
export function PlanSvg({ plan, rooms, className, label, unit = "m²", picked, onRoom, textScale = 1 }: { plan: FloorPlan; rooms: Room[]; className?: string; label?: string; unit?: string; picked?: string | null; onRoom?: (id: string) => void; textScale?: number }) {
  const nodes = nodeMap(plan);
  if (!plan.nodes.length) return null;
  const an = analyze(plan);
  const xs = plan.nodes.map((n) => n.x), zs = plan.nodes.map((n) => n.z);
  const pad = 1.1;
  const x0 = Math.min(...xs) - pad, z0 = Math.min(...zs) - pad, w = Math.max(...xs) - Math.min(...xs) + pad * 2, h = Math.max(...zs) - Math.min(...zs) + pad * 2;
  const k = Math.max(w, h) / 30; // text and line scale
  const outlines = wallOutlines(plan, "after");
  const owned = rooms.filter((r) => r.loop?.length && r.loop.every((id) => nodes.has(id)));
  return (
    <svg viewBox={`${x0} ${z0} ${w} ${h}`} className={className} role="img" aria-label={label}>
      <rect x={x0} y={z0} width={w} height={h} fill="#ffffff" />
      {owned.map((r) => (
        <polygon key={r.id} points={r.loop!.map((id) => `${nodes.get(id)!.x},${nodes.get(id)!.z}`).join(" ")} fill={ROOM_FILL[r.type]}
          className={onRoom ? "cursor-pointer transition-opacity hover:opacity-80" : undefined} onClick={onRoom ? () => onRoom(r.id) : undefined} />
      ))}
      {outlines.map((o) => o.wall.virtual
        ? <line key={o.wall.id} x1={o.A.x} y1={o.A.z} x2={o.B.x} y2={o.B.z} stroke="#8a8278" strokeWidth={k * 0.04} strokeDasharray={`${k * 0.2} ${k * 0.15}`} />
        : <polygon key={o.wall.id} points={o.pts.map((q) => `${q.x},${q.z}`).join(" ")} fill={o.wall.state === "new" ? "#15803d" : "#2b2926"} stroke={o.wall.state === "new" ? "#15803d" : "#2b2926"} strokeWidth={k * 0.02} strokeLinejoin="round" />)}
      {/* Same-colour strokes hide the hairline seams where mitred wall ends meet. */}
      {wallHubs(plan).map((h, i) => <polygon key={`h${i}`} points={h.map((q) => `${q.x},${q.z}`).join(" ")} fill="#2b2926" stroke="#2b2926" strokeWidth={k * 0.02} strokeLinejoin="round" />)}
      {plan.openings.map((o) => {
        const sp = openingSpan(plan, o, nodes);
        const wall = sp && plan.walls.find((x) => x.id === o.wall);
        if (!sp || !wall) return null;
        const t = wallThickness(wall, an) / 2 + 0.01;
        const n = { x: -sp.d.z, z: sp.d.x };
        const P = (u: number, v: number) => `${sp.c.x + sp.d.x * u + n.x * v},${sp.c.z + sp.d.z * u + n.z * v}`;
        const hw = o.w / 2;
        const st = openingStyle(o.style);
        const swing = o.swing ?? 1;
        const hu = o.hinge === "b" ? hw : -hw;
        return (
          <g key={o.id}>
            <polygon points={[P(-hw, -t), P(hw, -t), P(hw, t), P(-hw, t)].join(" ")} fill="#ffffff" />
            {o.kind === "window"
              ? <polygon points={[P(-hw, -t * 0.35), P(hw, -t * 0.35), P(hw, t * 0.35), P(-hw, t * 0.35)].join(" ")} fill="#e0f2fe" stroke="#0284c7" strokeWidth={k * 0.025} />
              : st?.leaf === "none" ? null
                : <path d={`M${P(hu, swing * t)} L${P(hu, swing * (t + o.w))} A${o.w} ${o.w} 0 0 ${(hu < 0) === (swing > 0) ? 0 : 1} ${P(-hu, swing * t)}`} fill="none" stroke="#57534e" strokeWidth={k * 0.025} />}
          </g>
        );
      })}
      {plan.columns.map((c) => c.shape === "round"
        ? <circle key={c.id} cx={c.x} cy={c.z} r={c.w / 2} fill="#3f3a34" />
        : <rect key={c.id} x={c.x - c.w / 2} y={c.z - c.d / 2} width={c.w} height={c.d} transform={`rotate(${c.rot} ${c.x} ${c.z})`} fill="#3f3a34" />)}
      {/* Outside wall lengths; rooms carry their own net sizes. */}
      {outlines.filter((o) => !o.wall.virtual && o.len > 0.6 && an.exterior.has(o.wall.id)).map((o) => {
        const [l] = an.sides.get(o.wall.id) ?? [-1, -1];
        const out = l < 0 ? 1 : -1;
        const m = { x: (o.A.x + o.B.x) / 2 + o.n.x * out * (o.t / 2 + k * 0.32), z: (o.A.z + o.B.z) / 2 + o.n.z * out * (o.t / 2 + k * 0.32) };
        const ang = (Math.atan2(o.d.z, o.d.x) * 180) / Math.PI;
        const flip = ang > 90 || ang < -90 ? 180 : 0;
        return <text key={`d${o.wall.id}`} x={m.x} y={m.z} textAnchor="middle" dominantBaseline="middle" fontSize={k * 0.34} fill="#44403c" transform={`rotate(${ang + flip} ${m.x} ${m.z})`}>{o.len.toFixed(2)}</text>;
      })}
      {picked && owned.filter((r) => r.id === picked).map((r) => (
        <polygon key={`p${r.id}`} points={r.loop!.map((id) => `${nodes.get(id)!.x},${nodes.get(id)!.z}`).join(" ")} fill="#ea580c" fillOpacity={0.18} stroke="#ea580c" strokeWidth={k * 0.09} strokeDasharray={`${k * 0.3} ${k * 0.16}`} pointerEvents="none" />
      ))}
      {owned.map((r) => {
        const s = roomShape(plan, r, undefined, an);
        if (!s) return null;
        const p = innerPoint(s.innerPlan);
        return (
          <g key={`t${r.id}`} pointerEvents={onRoom ? "none" : undefined}>
            <text x={p.x} y={p.z - k * 0.12 * textScale} textAnchor="middle" fontSize={k * 0.42 * textScale} fontWeight={700} fill={ROOM_TONE[r.type]}>{r.name}</text>
            <text x={p.x} y={p.z + k * 0.42 * textScale} textAnchor="middle" fontSize={k * 0.34 * textScale} fill="#44403c">{s.area.toFixed(1)} {unit}{textScale > 1 ? "" : ` · ${s.w.toFixed(2)}×${s.l.toFixed(2)}`}</text>
          </g>
        );
      })}
    </svg>
  );
}
