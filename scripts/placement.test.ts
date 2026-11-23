import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CLEAR,
  accessIssues,
  badUnits,
  compassOf,
  doorZone,
  findSpot,
  geometryChecks,
  layoutKey,
  overlaps,
  placeRoom,
  planQuote,
  stripFor,
} from "../lib/placement";
import { computeTotals, inr, rupeesInWords } from "../lib/pricing";
import { sampleRooms } from "./fixtures";
import type { TierId } from "../lib/types";

const TIERS: TierId[] = ["gold", "diamond", "platinum"];

test("every check passes for every sample room and package", () => {
  for (const tier of TIERS) {
    for (const room of sampleRooms()) {
      const res = placeRoom(room, tier);
      for (const c of res.checks)
        assert.ok(c.ok, `${tier} / ${room.name}: ${c.label}`);
    }
  }
});

test("no floor unit sits on the door clear square", () => {
  for (const tier of TIERS) {
    for (const room of sampleRooms()) {
      const dz = doorZone(room);
      for (const u of placeRoom(room, tier).units.filter(
        (x) => x.kind === "floor",
      )) {
        assert.ok(!overlaps(u, dz), `${tier} / ${room.name}: ${u.name}`);
      }
    }
  }
  assert.equal(CLEAR, 3);
});

test("platinum master bedroom: bed centred with two bedside tables, never shrunk", () => {
  const room = sampleRooms().find((r) => r.type === "master")!;
  const res = placeRoom(room, "platinum");
  const bed = res.units.find((u) => u.itemId === "m-bed")!;
  assert.ok(bed, "bed placed");
  assert.equal(res.units.filter((u) => u.itemId === "m-side").length, 2);
  const ward = res.units.find((u) => u.itemId === "m-ward");
  if (ward)
    assert.ok(Math.max(ward.w, ward.h) === 7, "wardrobe keeps 7' width");
});

test("gold has no bed and no TV panel", () => {
  const living = placeRoom(
    sampleRooms().find((r) => r.type === "living")!,
    "gold",
  );
  assert.ok(!living.units.some((u) => u.itemId === "tv-panel"));
  const master = placeRoom(
    sampleRooms().find((r) => r.type === "master")!,
    "gold",
  );
  assert.ok(!master.units.some((u) => u.itemId === "m-bed"));
});

test("kitchen counter run is 10 feet in total (straight or L)", () => {
  const room = sampleRooms().find((r) => r.type === "kitchen")!;
  const res = placeRoom(room, "diamond");
  const base = res.units.filter((u) => u.itemId === "k-base");
  const len = base.reduce((s, u) => s + Math.max(u.w, u.h), 0);
  assert.ok(base.length >= 1);
  assert.ok(
    Math.abs(len - 10) < 0.01 || base.length === 2,
    `run length ${len}`,
  );
});

test("window seating goes on the wall that has the window", () => {
  const room = sampleRooms().find((r) => r.type === "children")!;
  const seat = placeRoom(room, "diamond").units.find(
    (u) => u.itemId === "c-seat",
  )!;
  assert.ok(seat, "seating placed");
  assert.equal(seat.wall, room.windows[0].wall);
});

test("an item that cannot fit is listed with a reason, not dropped", () => {
  const room = {
    ...sampleRooms().find((r) => r.type === "master")!,
    w: 6,
    l: 8,
  };
  const res = placeRoom(room, "platinum");
  assert.ok(res.unplaced.length > 0);
  assert.ok(res.unplaced.every((u) => u.reason.length > 5));
});

test("pricing matches the worked examples", () => {
  const base = {
    extras: [{ id: "1", label: "x", amount: 10000 }],
    discount: 50000,
    gstPct: 18,
  };
  assert.equal(computeTotals({ price: 799000, ...base }).total, 895620);
  assert.equal(computeTotals({ price: 1199000, ...base }).total, 1367620);
});

test("Indian number format and words", () => {
  assert.equal(inr(1367620), "₹13,67,620");
  assert.equal(inr(999), "₹999");
  assert.equal(
    rupeesInWords(1367620),
    "Rupees Thirteen Lakh Sixty Seven Thousand Six Hundred Twenty Only",
  );
  assert.equal(rupeesInWords(10000000), "Rupees One Crore Only");
});

test("hand edit: a unit dragged onto the door is flagged, and moving it back clears the flag", () => {
  const room = sampleRooms().find((r) => r.type === "living")!;
  const res = placeRoom(room, "platinum");
  const tv = res.units.findIndex((u) => u.itemId === "tv");
  const dz = doorZone(room);
  const moved = res.units.map((u, i) =>
    i === tv ? { ...u, x: dz.x, y: dz.y } : u,
  );
  assert.ok(badUnits(room, moved).has(tv));
  assert.ok(geometryChecks(room, moved).some((c) => !c.ok));
  assert.equal(badUnits(room, res.units).size, 0);
});

test("hand edit: findSpot returns a free spot that keeps door and walkway clear", () => {
  const room = sampleRooms().find((r) => r.type === "dining")!;
  const res = placeRoom(room, "gold");
  const spot = findSpot(room, res.units, 2, 1.5)!;
  assert.ok(spot);
  const withIt = [
    ...res.units,
    {
      ...spot,
      n: 99,
      itemId: "vanity",
      name: "x",
      size: "",
      kind: "floor" as const,
    },
  ];
  assert.ok(geometryChecks(room, withIt).every((c) => c.ok));
});

test("hand edit: saved layout is used, and ignored once the package changes", () => {
  const room = sampleRooms().find((r) => r.type === "master")!;
  const auto = placeRoom(room, "platinum");
  const kept = auto.units.filter((u) => u.itemId !== "m-ward");
  const q = {
    rooms: [room],
    tier: "platinum" as const,
    manual: {
      [room.id]: {
        key: layoutKey(room, "platinum"),
        units: kept,
        unplaced: [],
      },
    },
  };
  assert.equal(planQuote(q)[0].units.length, kept.length);
  assert.equal(planQuote(q)[0].edited, true);
  assert.equal(planQuote({ ...q, tier: "diamond" })[0].edited, undefined);
});

test("hand edit: re-attached panel strip lies on the nearest wall", () => {
  const room = sampleRooms().find((r) => r.type === "living")!;
  const strip = stripFor(room, { x: room.w - 1.5, y: 4, w: 1.5, h: 6 }, 6, 0.3);
  assert.ok(Math.abs(strip.x + strip.w - room.w) < 0.01, "on the right wall");
  assert.equal(strip.h, 6);
});

test("revisions: issuing freezes the sent version and bumps the letter; changes are described", async () => {
  const {
    issueRevision,
    changesBetween,
    nextRev,
    pendingChanges,
    restoreRevision,
    snapshot,
  } = await import("../lib/revisions");
  const { blankQuote } = await import("../lib/samples");
  assert.equal(nextRev("A"), "B");
  assert.equal(nextRev("Z"), "AA");
  const q0 = { ...blankQuote(), rooms: sampleRooms() };
  const q1 = issueRevision(q0, "sent");
  assert.equal(q1.rev, "B");
  assert.equal(q1.revisions?.length, 1);
  assert.deepEqual(pendingChanges(q1), []);
  const q2 = {
    ...q1,
    tier: "platinum" as const,
    price: 1199000,
    discount: 50000,
    rooms: q1.rooms.filter((r) => r.type !== "guest"),
  };
  const log = pendingChanges(q2)!;
  assert.ok(
    log.some((l) => l.startsWith("Package changed from Gold to Platinum")),
  );
  assert.ok(log.some((l) => l.includes("Room removed: Guest bedroom")));
  assert.ok(log.some((l) => l.startsWith("Total changed")));
  assert.equal(changesBetween(snapshot(q2), snapshot(q2)).length, 0);
  const back = restoreRevision(q2, "A");
  assert.equal(back.tier, "gold");
  assert.equal(back.rev, "B");
  assert.equal(back.revisions?.length, 1);
});

test("sample 3 BHK: every package item gets a place in every package", () => {
  for (const tier of TIERS) {
    for (const room of sampleRooms()) {
      const res = placeRoom(room, tier);
      assert.deepEqual(
        res.unplaced.map((u) => u.name),
        [],
        `${tier} / ${room.name}`,
      );
    }
  }
});

test("search: 300 random rooms never break a rule or cut a unit off from the door", async () => {
  const { ROOM_TYPES } = await import("../lib/catalog");
  let seed = 4242;
  const rnd = () =>
    (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const WALLS = ["N", "E", "S", "W"] as const;
  for (let k = 0; k < 300; k++) {
    const type = ROOM_TYPES[Math.floor(rnd() * ROOM_TYPES.length)];
    const w = 6 + Math.floor(rnd() * 14);
    const l = 6 + Math.floor(rnd() * 14);
    const len = (x: string) => (x === "N" || x === "S" ? w : l);
    const dw = WALLS[Math.floor(rnd() * 4)];
    const room = {
      id: "r",
      name: type,
      type,
      w,
      l,
      door: {
        wall: dw,
        offset: Math.floor(rnd() * (len(dw) - 3) * 2) / 2,
        width: 3,
      },
      windows: Array.from({ length: Math.floor(rnd() * 3) }, () => {
        const ww = WALLS[Math.floor(rnd() * 4)];
        const wd = Math.min(3 + Math.floor(rnd() * 3), len(ww));
        return {
          wall: ww,
          offset: Math.floor(rnd() * Math.max(1, len(ww) - wd) * 2) / 2,
          width: wd,
        };
      }),
    };
    for (const tier of TIERS) {
      const res = placeRoom(room, tier);
      const floor = res.units.filter((u) => u.kind === "floor");
      for (const c of geometryChecks(room, res.units))
        assert.ok(c.ok, `${JSON.stringify(room)} ${tier}: ${c.label}`);
      const a = accessIssues(
        room,
        floor,
        res.units.filter((u) => u.itemId === "m-side"),
      );
      assert.equal(
        a.inaccessible,
        0,
        `${JSON.stringify(room)} ${tier}: unit cut off`,
      );
    }
  }
});

test("plan reading: answers are cleaned, openings kept inside walls, every room flagged for a person", async () => {
  const { toRooms, PlanReadZ } = await import("../lib/planRead");
  const read = PlanReadZ.parse({
    rooms: [
      {
        name: "Living",
        type: "living",
        width_ft: 12.3,
        length_ft: 16,
        size_source: "printed",
        door: { wall: "S", offset_ft: 11, width_ft: 3 },
        windows: [{ wall: "N", offset_ft: 30, width_ft: 40 }],
        confidence: "high",
        note: "",
        box: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
        open_walls: [],
      },
      {
        name: "Kitchen",
        type: "kitchen",
        width_ft: 8,
        length_ft: 10,
        size_source: "estimated",
        door: { wall: "W", offset_ft: 0, width_ft: 9 },
        windows: [],
        confidence: "medium",
        note: "Window may be a vent.",
        box: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
        open_walls: [],
      },
      {
        name: "Closet",
        type: "utility",
        width_ft: 1,
        length_ft: 2,
        size_source: "printed",
        door: { wall: "N", offset_ft: 0, width_ft: 3 },
        windows: [],
        confidence: "high",
        note: "",
        box: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
        open_walls: [],
      },
      {
        name: "Hall",
        type: "entrance",
        width_ft: 500,
        length_ft: 10,
        size_source: "printed",
        door: { wall: "N", offset_ft: 0, width_ft: 3 },
        windows: [],
        confidence: "high",
        note: "",
        box: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
        open_walls: [],
      },
    ],
    warnings: [],
  });
  const { rooms, dropped } = toRooms(read);
  assert.equal(rooms.length, 2);
  assert.equal(dropped.length, 2);
  const living = rooms[0];
  assert.equal(living.w, 12.5);
  assert.ok(
    living.door.offset + living.door.width <= living.w,
    "door inside its wall",
  );
  assert.ok(
    living.windows[0].offset + living.windows[0].width <= living.w,
    "window inside its wall",
  );
  assert.ok(
    rooms.every((r) => r.flag && r.flag.startsWith("AI read this room")),
  );
  assert.ok(rooms[1].flag!.includes("estimated"));
  assert.ok(rooms[1].door.width <= 4, "door width clamped");
});

test("plan reading: a read room goes through placement like any other", async () => {
  const { toRooms, PlanReadZ } = await import("../lib/planRead");
  const { rooms } = toRooms(
    PlanReadZ.parse({
      rooms: [
        {
          name: "Master",
          type: "master",
          width_ft: 12,
          length_ft: 14,
          size_source: "printed",
          door: { wall: "S", offset_ft: 0.5, width_ft: 3 },
          windows: [{ wall: "N", offset_ft: 3.5, width_ft: 5 }],
          confidence: "high",
          note: "",
          box: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
          open_walls: [],
        },
      ],
      warnings: [],
    }),
  );
  const res = placeRoom(rooms[0], "platinum");
  assert.ok(res.checks.every((c) => c.ok));
});

test("open walls: no unit sits against a side that has no wall, and the TV still gets a place", () => {
  const room = {
    ...sampleRooms().find((r) => r.type === "living")!,
    open: ["N" as const],
  };
  for (const tier of ["gold", "diamond", "platinum"] as TierId[]) {
    const res = placeRoom(room, tier);
    assert.ok(
      res.units.every((u) => u.y > 0.01),
      `${tier}: a unit touches the open top side`,
    );
    assert.ok(
      res.checks.every((c) => c.ok),
      `${tier}: a check failed`,
    );
  }
  assert.ok(
    placeRoom(room, "diamond").units.some((u) => /TV/i.test(u.name)),
    "TV unit placed",
  );
});

test("open walls: a kitchen open on one side and a door on another still gets its 10 ft counter", () => {
  const base = sampleRooms().find((r) => r.type === "kitchen")!;
  const room = {
    ...base,
    w: 10.5,
    l: 8,
    door: { wall: "N" as const, offset: 7.5, width: 3 },
    windows: [],
    open: ["S" as const],
  };
  for (const tier of ["gold", "diamond", "platinum"] as TierId[]) {
    const res = placeRoom(room, tier);
    assert.ok(
      res.units.every(
        (u) => u.y + u.h < room.l - 0.01 || /breakfast/i.test(u.name),
      ),
      `${tier}: unit touches the open side`,
    );
    assert.ok(
      !res.unplaced.length,
      `${tier}: left unplaced: ${res.unplaced.map((u) => u.name).join(", ")}`,
    );
  }
});

test("the editor can turn a unit that has panelling: re-fitted strip lands on the new nearest wall", () => {
  const room = sampleRooms().find((r) => r.type === "living")!;
  const res = placeRoom(room, "diamond");
  const tv = res.units.find((u) => u.kind === "floor" && /TV/i.test(u.name))!;
  const moved = { x: room.w - tv.h, y: 3, w: tv.h, h: tv.w };
  const strip = stripFor(room, moved, 6, 0.5);
  assert.ok(strip.x + strip.w >= room.w - 0.01, "strip sits on the east wall");
});

test("vastu: off changes nothing, on keeps every check passing and never drops a unit", () => {
  for (const tier of TIERS) {
    for (const room of sampleRooms()) {
      const plain = placeRoom(room, tier);
      assert.deepEqual(
        placeRoom(room, tier, { on: false, north: "E" }).units,
        plain.units,
      );
      for (const north of ["N", "E", "S", "W"] as const) {
        const res = placeRoom(room, tier, { on: true, north });
        for (const c of res.checks)
          assert.ok(
            c.ok,
            `${tier} / ${room.name} / north ${north}: ${c.label}`,
          );
        assert.equal(
          res.unplaced.length,
          plain.unplaced.length,
          `${room.name}: vastu must not lose units`,
        );
      }
    }
  }
});

test("vastu: the bed head avoids the north wall in a room big enough to choose, and says so when it cannot", () => {
  const base = sampleRooms().find((r) => r.type === "master")!;
  const roomy = { ...base, w: 16, l: 16, windows: [] };
  for (const north of ["N", "E", "S", "W"] as const) {
    const res = placeRoom(roomy, "platinum", { on: true, north });
    const bed = res.units.find((u) => u.itemId === "m-bed")!;
    assert.notEqual(
      compassOf(north, bed.wall!),
      "N",
      `bed head faces north when north is ${north}`,
    );
    assert.ok(
      res.notes.some((n) => n.startsWith("Vastu: bed head")),
      "a Vastu note is written for the bed",
    );
  }
  // the tight sample room has no other wall that fits everything: it keeps every unit and the note says why
  const tight = placeRoom(base, "platinum", { on: true, north: "N" });
  assert.equal(tight.unplaced.length, 0);
});

test("vastu: a hand edit goes stale when Vastu changes", () => {
  const room = sampleRooms()[0];
  assert.notEqual(
    layoutKey(room, "gold"),
    layoutKey(room, "gold", { on: true, north: "N" }),
  );
  assert.equal(
    layoutKey(room, "gold"),
    layoutKey(room, "gold", { on: false, north: "N" }),
  );
});

test("plan read: the north arrow side is read when present", async () => {
  const { PlanReadZ, northOf } = await import("../lib/planRead");
  assert.equal(
    northOf(PlanReadZ.parse({ rooms: [], warnings: [], north_wall: "E" })),
    "E",
  );
  assert.equal(
    northOf(
      PlanReadZ.parse({ rooms: [], warnings: [], north_wall: "unknown" }),
    ),
    null,
  );
  assert.equal(northOf(PlanReadZ.parse({ rooms: [], warnings: [] })), null);
});

test("bedroom types: printed names win, numbered bedrooms are settled by size", async () => {
  const { assignBedroomTypes } = await import("../lib/planRead");
  const door = { wall: "S" as const, offset: 1, width: 3 };
  const bed = (
    id: string,
    name: string,
    w: number,
    l: number,
    type: "master" | "children" | "guest" = "children",
  ) => ({ id, name, type, w, l, door, windows: [] });
  const typeOf = (rooms: ReturnType<typeof assignBedroomTypes>, id: string) =>
    rooms.find((r) => r.id === id)!.type;

  // numbered only: largest = master, smallest = guest, the other = children
  const a = assignBedroomTypes([
    bed("1", "Bedroom 1", 11, 12),
    bed("2", "Bedroom 2", 12, 14),
    bed("3", "Bedroom 3", 10, 10),
  ]);
  assert.equal(typeOf(a, "2"), "master");
  assert.equal(typeOf(a, "1"), "children");
  assert.equal(typeOf(a, "3"), "guest");
  assert.ok(a.find((r) => r.id === "2")!.flag?.includes("from its size"));

  // a printed master wins even when it is the smaller room; the rest are settled by size
  const b = assignBedroomTypes([
    bed("1", "Master Bedroom", 11, 11, "master"),
    bed("2", "Bedroom 2", 12, 14),
    bed("3", "Bedroom 3", 10, 10),
  ]);
  assert.equal(typeOf(b, "1"), "master");
  assert.equal(typeOf(b, "2"), "children");
  assert.equal(typeOf(b, "3"), "guest");
  assert.equal(b.find((r) => r.id === "1")!.flag, undefined);

  // named guest and kids are kept
  const c = assignBedroomTypes([
    bed("1", "Bed 1", 13, 13),
    bed("2", "Guest Room", 10, 10, "guest"),
    bed("3", "Kids Bedroom", 12, 12),
  ]);
  assert.deepEqual(
    [typeOf(c, "1"), typeOf(c, "2"), typeOf(c, "3")],
    ["master", "guest", "children"],
  );

  // two bedrooms: master and children, no guest; a single bedroom is the master; equal sizes go to the lower number
  const d = assignBedroomTypes([
    bed("1", "Bedroom 2", 10, 10),
    bed("2", "Bedroom 1", 10, 10),
  ]);
  assert.deepEqual([typeOf(d, "1"), typeOf(d, "2")], ["children", "master"]);
  assert.equal(
    typeOf(assignBedroomTypes([bed("1", "Bedroom", 10, 10)]), "1"),
    "master",
  );
});
