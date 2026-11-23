"use client";

import Link from "next/link";
import { useState } from "react";
import { ITEMS, ROOM_LABEL, ROOM_TYPES, hasVal } from "@/lib/catalog";
import { newRoom, uid } from "@/lib/samples";
import { useQuote } from "@/lib/store";
import type { Room, RoomResult, RoomType } from "@/lib/types";
import PlanOverview, { BoxControls } from "./PlanOverview";
import RoomFields from "./RoomFields";
import RoomPlan from "./RoomPlan";
import { RoomTabs, Sec, StepNav, useScrollSpy } from "./RoomTabs";
import QuoteShell, { Card } from "./QuoteShell";

export default function RoomsStep() {
  return (
    <QuoteShell>
      <Inner />
    </QuoteShell>
  );
}

/** The rooms step shows rooms only: the units are placed and edited in the next step. */
const roomsOnly = (rooms: Room[]): RoomResult[] =>
  rooms.map((room) => ({
    room,
    units: [],
    unplaced: [],
    listed: [],
    checks: [],
    notes: [],
  }));

function Inner() {
  const { q, update } = useQuote();
  const [big, setBig] = useState(false);
  const [sel, setSel, go] = useScrollSpy([
    "",
    ...(q?.rooms.map((r) => r.id) ?? []),
  ]);
  if (!q) return null;
  const setRoom = (id: string, patch: Partial<Room>) =>
    update({
      rooms: q.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
  /** Where a new room first appears on the plan picture, for the person to move and resize. */
  const START_BOX = { x: 0.35, y: 0.42, w: 0.25, h: 0.12 };
  const addRoom = (t: RoomType) => {
    const room = {
      ...newRoom(t, ROOM_LABEL[t], 10, 10),
      ...(q.plan ? { box: START_BOX } : {}),
    };
    update({ rooms: [...q.rooms, room] });
    setSel(room.id);
    setTimeout(() => go(room.id), 60);
  };
  const hasPlan = !!q.plan && q.rooms.some((r) => r.box);
  // package areas that have items but no room of that type yet
  const present = new Set(q.rooms.map((r) => r.type));
  const missingTypes = ROOM_TYPES.filter(
    (t) =>
      !present.has(t) &&
      ITEMS.some(
        (i) => i.room === t && hasVal(i.tiers[q.tier]) && i.place !== "overlay",
      ),
  );
  const bedrooms = q.rooms.filter(
    (r) => r.type === "children" || r.type === "guest",
  );

  const roomCard = (r: Room) => (
    <Card
      key={r.id}
      right={
        <div className="flex gap-1">
          <button
            className="btn btn-ghost !min-h-9 !px-3 text-sm"
            onClick={() =>
              update({
                rooms: [
                  ...q.rooms,
                  {
                    ...r,
                    id: uid(),
                    name: r.name + " (copy)",
                    windows: r.windows.map((w) => ({ ...w })),
                  },
                ],
              })
            }
          >
            Duplicate
          </button>
          <button
            className="btn btn-ghost !min-h-9 !px-3 text-sm"
            onClick={() =>
              update({ rooms: q.rooms.filter((x) => x.id !== r.id) })
            }
          >
            Delete
          </button>
        </div>
      }
      title={r.name || "Room"}
    >
      {r.flag && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fff4e5] p-3 text-sm">
          <span>{r.flag}</span>
          <button
            className="btn btn-ghost !min-h-9 !px-3 text-sm"
            onClick={() => setRoom(r.id, { flag: undefined })}
          >
            I have checked it
          </button>
        </div>
      )}
      {q.manual?.[r.id] && (
        <p className="mb-3 rounded-lg bg-[#eef3fb] p-3 text-sm">
          This room has hand-edited unit positions. Changing its size, door,
          windows or open sides will reset them.
        </p>
      )}

      <RoomFields room={r} onChange={(patch) => setRoom(r.id, patch)} />

      {q.plan && !r.box && (
        <div className="no-print mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6e0d8] bg-[#faf8f5] p-3 text-sm">
          <span>This room is not on the plan picture yet.</span>
          <button
            className="btn btn-primary !min-h-10 text-sm"
            onClick={() => {
              setRoom(r.id, { box: START_BOX });
              setSel(r.id);
            }}
          >
            Place on the plan
          </button>
        </div>
      )}

      {hasPlan && r.box && (
        <BoxControls
          box={r.box}
          onFocus={() => setSel(r.id)}
          onChange={(box) => setRoom(r.id, { box })}
        />
      )}

      <div className="mx-auto mt-4 max-w-sm">
        <RoomPlan
          room={r}
          units={[]}
          onOpening={(which, o) =>
            which === "door"
              ? setRoom(r.id, { door: o })
              : typeof which === "string"
                ? setRoom(r.id, {
                    doors: (r.doors ?? []).map((x, j) =>
                      j === Number(which.slice(4)) ? o : x,
                    ),
                  })
                : setRoom(r.id, {
                    windows: r.windows.map((x, j) => (j === which ? o : x)),
                  })
          }
        />
        <p className="mt-1 text-center text-xs text-grey">
          Drag the blue dot on a door or window to move it along the wall, or
          onto another wall. Units are shown in the next step.
        </p>
      </div>
    </Card>
  );

  const cards = (
    <>
      <RoomTabs
        rooms={q.rooms.map((r) => ({ id: r.id, name: r.name, flag: !!r.flag }))}
        active={sel}
        onTab={go}
      />

      <Sec id="">
        <>
          <Card title="Rooms">
            <p className="mb-3 text-sm text-grey">
              Everything about the rooms is set here: size, open sides, door,
              windows and where each room sits on the plan. Type each
              room&apos;s printed clear size in feet. Rooms are drawn with the
              top wall at the top. Door and window positions are measured in
              feet from the corner of that wall (top and bottom walls from the
              left, left and right walls from the top). Units are placed in the
              next step.
            </p>
            <div className="flex flex-wrap gap-2">
              {ROOM_TYPES.map((t) => (
                <button
                  key={t}
                  className="btn btn-ghost !min-h-10 !px-3 text-sm"
                  onClick={() => addRoom(t as RoomType)}
                >
                  + {ROOM_LABEL[t]}
                </button>
              ))}
            </div>
          </Card>

          {q.rooms.length === 0 && (
            <p className="text-grey">No rooms yet. Add one above.</p>
          )}

          {q.rooms.length > 0 && missingTypes.length > 0 && (
            <Card title="Package areas not on the plan yet">
              <p className="mb-3 text-sm">
                Your {q.tier[0].toUpperCase() + q.tier.slice(1)} package also
                includes items for:{" "}
                <b>{missingTypes.map((t) => ROOM_LABEL[t]).join(", ")}</b>. If a
                room like this is on the plan, mark or add it here and its units
                are placed in it. If it is not on the plan, leave it: the
                quotation lists these items as included, with the location to be
                confirmed on site.
              </p>
              <div className="flex flex-wrap gap-2">
                {missingTypes.includes("master") &&
                  bedrooms.map((b) => (
                    <button
                      key={b.id}
                      className="btn btn-ghost !min-h-10 !px-3 text-sm"
                      onClick={() => setRoom(b.id, { type: "master" })}
                    >
                      Make {b.name} the master bedroom
                    </button>
                  ))}
                {missingTypes
                  .filter((t) => t !== "master")
                  .map((t) => (
                    <button
                      key={t}
                      className="btn btn-ghost !min-h-10 !px-3 text-sm"
                      onClick={() => addRoom(t as RoomType)}
                    >
                      + Add {ROOM_LABEL[t]}
                    </button>
                  ))}
              </div>
            </Card>
          )}
        </>
      </Sec>

      {q.rooms.map((r) => (
        <Sec key={r.id} id={r.id}>
          {roomCard(r)}
        </Sec>
      ))}

      <StepNav
        backHref="/quote/plan"
        backLabel="← Plan"
        nextHref="/quote/place"
        nextLabel="Next: Units →"
      />
    </>
  );

  if (hasPlan) {
    return (
      <div className="grid gap-5 lg:grid-cols-2">
        <aside className="order-first min-w-0 lg:order-last">
          <div className="lg:sticky lg:top-20 no-scrollbar lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <Card title="Plan with rooms">
              <PlanOverview
                plan={q.plan!}
                results={roomsOnly(q.rooms)}
                showUnits={false}
                selectedId={sel}
                onSelect={go}
                onBox={(ch) =>
                  update({
                    rooms: q.rooms.map((rm) => {
                      const c = ch.find((x) => x.id === rm.id);
                      return c ? { ...rm, box: c.box } : rm;
                    }),
                  })
                }
              />
            </Card>
          </div>
        </aside>
        <div
          id="rooms-panel"
          className="min-w-0 no-scrollbar lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-2"
        >
          {cards}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>{cards}</div>

      {big && q.plan && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/80 p-3"
          onClick={() => setBig(false)}
        >
          <button
            className="btn btn-primary mb-2 self-end"
            onClick={() => setBig(false)}
          >
            Close plan
          </button>
          <div
            className="min-h-0 flex-1 overflow-auto rounded-lg bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={q.plan}
              alt="Floor plan, full size"
              className="mx-auto h-full w-auto max-w-full object-contain"
            />
          </div>
        </div>
      )}

      <aside className="order-first lg:order-none">
        <div className="lg:sticky lg:top-20">
          <Card title="Reference plan">
            {q.plan ? (
              <div>
                <button
                  className="btn btn-primary mb-2 !min-h-10 text-sm"
                  onClick={() => setBig(true)}
                >
                  View whole plan
                </button>
                <div className="hidden max-h-[75vh] overflow-auto rounded-lg border border-[#e6e0d8] lg:block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={q.plan} alt="Floor plan" className="w-full" />
                </div>
              </div>
            ) : (
              <p className="text-sm text-grey">
                No plan chosen.{" "}
                <Link className="text-brand underline" href="/quote/plan">
                  Add one
                </Link>
                .
              </p>
            )}
          </Card>
        </div>
      </aside>
    </div>
  );
}
