import { useState } from "react";
import { Box } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FinishPanel } from "@/components/nook/finish-panel";
import type { Room } from "@/lib/nook-data";
import { pick } from "@/lib/nook-catalog";
import type { Pick as FinishPick, Surface } from "@/lib/nook-brands";
import { useLang, useNook } from "@/lib/nook-store";
import { floorName } from "@/lib/nook-units";
import { levelOfRoom } from "@/lib/fp-rooms";
import { cn } from "@/lib/utils";

/**
 * Tiles, paint and floors for every room from one place: pick a room (its current
 * wall and floor colours show on the chip), then choose finishes from the local brands.
 */
export function HomeFinishes({ rooms, onFinish, onOpenRoom }: { rooms: Room[]; onFinish: (ids: string[], s: Surface, p: FinishPick | undefined) => void; onOpenRoom: (id: string) => void }) {
  const lang = useLang();
  const wall = useNook((s) => s.wall);
  const floor = useNook((s) => s.floor);
  const [id, setId] = useState(rooms[0]?.id ?? "");
  const room = rooms.find((r) => r.id === id) ?? rooms[0];
  const levels = [...new Set(rooms.map(levelOfRoom))].sort((a, b) => a - b);
  if (!room) return <p className="text-sm text-muted-foreground">{pick(lang, ["Add rooms on the floor plan first.", "ضيف غرف على المسقط الأول."])}</p>;
  return (
    <div className="space-y-3">
      <div className="space-y-2" role="group" aria-label={pick(lang, ["Choose a room", "اختار غرفة"])}>
        {levels.map((L) => (
          <div key={L} className="flex flex-wrap items-center gap-1.5">
            {levels.length > 1 && <span className="me-1 text-xs font-semibold text-muted-foreground">{floorName(L, rooms, lang)}:</span>}
            {rooms.filter((r) => levelOfRoom(r) === L).map((r) => (
              <button key={r.id} type="button" aria-pressed={r.id === room.id} onClick={() => setId(r.id)}
                className={cn("inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden", r.id === room.id ? "border-primary bg-primary/10 font-medium" : "hover:bg-muted")}>
                <span className="flex" aria-hidden="true">
                  <span className="size-3.5 rounded-full border" style={{ background: r.finish?.wall?.c ?? wall }} />
                  <span className="-ms-1 size-3.5 rounded-full border" style={{ background: r.finish?.floor?.c ?? floor }} />
                </span>
                {r.name}
              </button>
            ))}
          </div>
        ))}
      </div>
      <FinishPanel key={room.id} room={room} rooms={rooms} onFinish={onFinish} bare />
      <Button size="sm" variant="outline" onClick={() => onOpenRoom(room.id)}><Box className="size-4" /> {pick(lang, ["Open this room in 3D to see it", "افتح الغرفة دي ثلاثي الأبعاد"])}</Button>
    </div>
  );
}
