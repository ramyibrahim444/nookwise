// Measured quantities from the floor plans: net room areas and perimeters,
// wall areas less openings, every door and window with its type and profile,
// and the building changes (walls to demolish or build, openings to cut).
// The estimate reads only this, so it works the same for drawn plans and for
// rooms that only have a width and length.
import type { Room } from "@/lib/nook-data";
import { analyze, isActive, nodeMap, openingSpan, polyArea, polyPerimeter, wallBetween, wallLength, wallThickness, innerOutline, type FloorPlan, type Plans, type Pt } from "@/lib/fp-model";

export interface OpeningInfo {
  id: string; level: number; kind: "door" | "window"; style: string;
  w: number; h: number; area: number;
  fixed: boolean; op: "sliding" | "hinged"; profile?: string;
  /** On an outside wall (windows, the entrance door). */
  exterior: boolean;
  /** Rooms on either side of the wall. */
  rooms: string[];
  /** Cut into an existing wall during the building changes. */
  isNew: boolean;
}

export interface WallChangeInfo { id: string; level: number; length: number; height: number; thickness: number; area: number; state: "demolish" | "new"; structural: boolean }

export interface RoomGeo {
  id: string;
  /** Net floor area (m²) inside the walls. */
  area: number;
  /** Net perimeter (m) along the inside of the walls. */
  perimeter: number;
  height: number;
  /** perimeter × height (m²). */
  wallArea: number;
  /** Doors and windows on this room's walls, seen from this room (m²). */
  openingArea: number;
  netWallArea: number;
  doors: number; windows: number; windowArea: number;
  /** Length of this room's walls that face outside (m). */
  exteriorLength: number;
  /** Net outline in plan coordinates, when the room is drawn on a plan. */
  poly: Pt[] | null;
  drawn: boolean;
}

export interface ProjectGeo {
  rooms: Record<string, RoomGeo>;
  openings: OpeningInfo[];
  changes: WallChangeInfo[];
  totals: {
    floorArea: number; demolishArea: number; demolishLength: number; newArea: number; newLength: number;
    cutOpenings: number; cutOpeningsArea: number; columns: number; exteriorWallArea: number;
    doors: number; windows: number; windowArea: number;
  };
}

const levelKey = (r: Room) => String(r.level ?? 0);

/** Rooms that have no plan: a rectangle with one door and one window, as before. */
function rectGeo(r: Room): RoomGeo {
  const area = r.width * r.length, perimeter = 2 * (r.width + r.length);
  const hasDoor = r.type !== "corridor" && r.type !== "balcony" && r.type !== "stairs";
  const openingArea = hasDoor ? 1.9 + 1.5 : r.type === "corridor" ? 3.8 : 0;
  return {
    id: r.id, area, perimeter, height: r.height, wallArea: perimeter * r.height, openingArea,
    netWallArea: Math.max(0, perimeter * r.height - openingArea), doors: hasDoor ? 1 : 0, windows: hasDoor ? 1 : 0, windowArea: hasDoor ? 1.5 : 0,
    exteriorLength: Math.max(r.width, r.length), poly: null, drawn: false,
  };
}

export function projectGeo(rooms: Room[], plans?: Plans | null): ProjectGeo {
  const out: ProjectGeo = {
    rooms: {}, openings: [], changes: [],
    totals: { floorArea: 0, demolishArea: 0, demolishLength: 0, newArea: 0, newLength: 0, cutOpenings: 0, cutOpeningsArea: 0, columns: 0, exteriorWallArea: 0, doors: 0, windows: 0, windowArea: 0 },
  };
  const byLevel = new Map<string, Room[]>();
  for (const r of rooms) { const k = levelKey(r); byLevel.set(k, [...(byLevel.get(k) ?? []), r]); }
  for (const [lv, here] of byLevel) {
    const plan: FloorPlan | undefined = plans?.[lv];
    if (!plan || !plan.walls.length) { for (const r of here) out.rooms[r.id] = rectGeo(r); continue; }
    const an = analyze(plan);
    const nodes = nodeMap(plan);
    // Which room is on each side of each wall.
    const wallRooms = new Map<string, Set<string>>();
    for (const r of here) {
      if (!r.loop || r.loop.length < 3) continue;
      r.loop.forEach((id, i) => {
        const w = wallBetween(plan, id, r.loop![(i + 1) % r.loop!.length]);
        if (!w) return;
        if (!wallRooms.has(w.id)) wallRooms.set(w.id, new Set());
        wallRooms.get(w.id)!.add(r.id);
      });
    }
    const roomH = (ids: Set<string> | undefined) => Math.max(2.8, ...[...(ids ?? [])].map((id) => here.find((r) => r.id === id)?.height ?? 2.8));
    for (const r of here) {
      if (!r.loop || r.loop.length < 3 || r.loop.some((id) => !nodes.has(id))) { out.rooms[r.id] = rectGeo(r); continue; }
      const poly = innerOutline(plan, r.loop, an);
      const area = Math.abs(polyArea(poly));
      const perimeter = polyPerimeter(poly);
      let openingArea = 0, doors = 0, windows = 0, windowArea = 0, exteriorLength = 0;
      r.loop.forEach((id, i) => {
        const w = wallBetween(plan, id, r.loop![(i + 1) % r.loop!.length]);
        if (!w) return;
        if (an.exterior.has(w.id)) exteriorLength += wallLength(plan, w, nodes);
        for (const o of plan.openings.filter((x) => x.wall === w.id)) {
          openingArea += o.w * o.h;
          if (o.kind === "door") doors += 1; else { windows += 1; windowArea += o.w * o.h; }
        }
      });
      const wallArea = perimeter * r.height;
      out.rooms[r.id] = { id: r.id, area, perimeter, height: r.height, wallArea, openingArea, netWallArea: Math.max(0, wallArea - openingArea), doors, windows, windowArea, exteriorLength, poly, drawn: true };
    }
    for (const o of plan.openings) {
      const span = openingSpan(plan, o, nodes);
      if (!span) continue;
      const ext = an.exterior.has(o.wall);
      out.openings.push({
        id: o.id, level: Number(lv), kind: o.kind, style: o.style, w: o.w, h: o.h, area: o.w * o.h,
        fixed: !!o.fixed, op: o.op ?? (o.kind === "door" ? "hinged" : "sliding"), profile: o.profile, exterior: ext,
        rooms: [...(wallRooms.get(o.wall) ?? [])], isNew: o.state === "new",
      });
      if (o.state === "new") { out.totals.cutOpenings += 1; out.totals.cutOpeningsArea += o.w * o.h; }
    }
    // Building changes: demolished walls are measured on the plan before the changes.
    const before = analyze(plan, "before");
    for (const w of plan.walls) {
      if (w.state !== "demolish" && w.state !== "new") continue;
      const L = wallLength(plan, w, nodes);
      const h = w.h ?? roomH(wallRooms.get(w.id));
      const t = wallThickness(w, w.state === "demolish" ? before : an);
      const holes = plan.openings.filter((o) => o.wall === w.id).reduce((s, o) => s + o.w * o.h, 0);
      const area = Math.max(0, L * h - holes);
      out.changes.push({ id: w.id, level: Number(lv), length: L, height: h, thickness: t, area, state: w.state, structural: !!w.structural });
      if (w.state === "demolish") { out.totals.demolishArea += area; out.totals.demolishLength += L; }
      else { out.totals.newArea += area; out.totals.newLength += L; }
    }
    for (const w of plan.walls) if (isActive(w) && an.exterior.has(w.id) && !w.virtual) out.totals.exteriorWallArea += wallLength(plan, w, nodes) * (w.h ?? roomH(wallRooms.get(w.id)));
    out.totals.columns += plan.columns.length;
  }
  for (const g of Object.values(out.rooms)) out.totals.floorArea += g.area;
  out.totals.doors = out.openings.filter((o) => o.kind === "door").length;
  out.totals.windows = out.openings.filter((o) => o.kind === "window").length;
  out.totals.windowArea = out.openings.filter((o) => o.kind === "window").reduce((s, o) => s + o.area, 0);
  if (!plans || !Object.keys(plans).length) {
    out.totals.doors = Object.values(out.rooms).reduce((s, g) => s + g.doors, 0) + 1;
    out.totals.windows = Object.values(out.rooms).reduce((s, g) => s + g.windows, 0);
    out.totals.windowArea = Object.values(out.rooms).reduce((s, g) => s + g.windowArea, 0);
  }
  return out;
}
