"use client";

import { useMemo, useState } from "react";
import { Reveal } from "./motion";
import { colorOfCentroid } from "@/lib/color";
import { describe } from "@/lib/describe";
import { glyphD } from "@/lib/glyph";
import { hourLabel, noteName, shapeOf } from "@/lib/spectrum";
import type { RoomDTO } from "@/lib/types";

type Sort = "still" | "new" | "heard";
const TABS: { id: Sort; label: string }[] = [
  { id: "still", label: "Stillest" },
  { id: "new", label: "Newest" },
  { id: "heard", label: "Most heard" },
];

export function RoomIndex({
  rooms,
  selectedId,
  onPick,
}: {
  rooms: RoomDTO[];
  selectedId: string | null;
  onPick: (id: string) => void;
}) {
  const [sort, setSort] = useState<Sort>("still");
  const [all, setAll] = useState(false);

  const sorted = useMemo(() => {
    const list = [...rooms];
    if (sort === "still") list.sort((a, b) => b.stillness - a.stillness || a.level - b.level);
    else if (sort === "new") list.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    else list.sort((a, b) => b.plays - a.plays);
    return list;
  }, [rooms, sort]);

  const visible = all ? sorted : sorted.slice(0, 20);

  return (
    <div>
      <Reveal className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mono faint">Index</p>
          <h2 className="display mt-4 text-[clamp(40px,7vw,76px)]">Every room, in order.</h2>
        </div>
        <div role="tablist" aria-label="Sort rooms" className="flex w-fit gap-1 rounded-full border border-[var(--line)] p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={sort === t.id}
              className="tab"
              onClick={() => setSort(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Reveal>

      <div className="mt-10 sm:mt-14">
        <div className="mono faint hidden grid-cols-[40px_52px_minmax(0,1fr)_minmax(0,1.5fr)_150px_112px_48px] gap-[14px] px-1 pb-4 sm:grid">
          <span>#</span>
          <span />
          <span>Room</span>
          <span>Character</span>
          <span>Stillness</span>
          <span>Tone</span>
          <span className="text-right">Heard</span>
        </div>
        {visible.map((r, i) => {
          const rgb = colorOfCentroid(r.centroid);
          const col = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
          return (
            <button
              key={r.id}
              className="row grid-cols-[26px_44px_minmax(0,1fr)_auto] sm:grid-cols-[40px_52px_minmax(0,1fr)_minmax(0,1.5fr)_150px_112px_48px]"
              aria-current={selectedId === r.id}
              onClick={() => onPick(r.id)}
            >
              <span className="mono faint">{String(i + 1).padStart(2, "0")}</span>
              <svg width="44" height="44" viewBox="-22 -22 44 44" aria-hidden="true">
                <path d={glyphD(0, 0, 9.5, shapeOf(r.bands), 0.55)} fill="none" stroke={col} strokeWidth="1.2" />
                <circle r="1" fill={col} />
              </svg>
              <span className="min-w-0">
                <span className="block truncate text-[17px]">{r.place}</span>
                <span className="mono dim mt-1 block">
                  {hourLabel(r.hour)}
                  {r.reference ? " · reference" : ""}
                </span>
              </span>
              <span className="display hidden truncate text-[19px] italic text-[var(--dim)] sm:block">
                {describe(r)}
              </span>
              <span className="flex items-center justify-end gap-3 sm:justify-start">
                <span className="hidden h-px flex-1 bg-[var(--line)] sm:block">
                  <span
                    className="block h-px origin-left bg-[var(--color-bone)]"
                    style={{ width: `${r.stillness}%` }}
                  />
                </span>
                <span className="mono w-7 text-right text-[13px] text-[var(--color-bone)]">
                  {r.stillness}
                </span>
              </span>
              <span className="mono dim hidden sm:block">
                {r.toneHz ? `${Math.round(r.toneHz)} Hz · ${noteName(r.toneHz)}` : "—"}
              </span>
              <span className="mono dim hidden text-right sm:block">{r.plays}</span>
            </button>
          );
        })}
        <div className="border-t border-[var(--line)]" />
      </div>

      {!all && sorted.length > visible.length && (
        <div className="mt-10 flex justify-center">
          <button className="btn btn-ghost" onClick={() => setAll(true)}>
            Show all {sorted.length}
          </button>
        </div>
      )}
    </div>
  );
}
