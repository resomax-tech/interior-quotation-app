# Itivas Quotation Studio

Internal tool for Itivas Interiors: pick a package, enter each room's printed size, door and windows, and the app places the package's units to scale, checks the layout, prices it, and produces a quotation in the Package Details.pdf style.

Works on laptop, tablet and phone. Quotes are saved in the browser on the device.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. Checks: `npm test`, `npm run lint`, `npx tsc --noEmit`.

## How it works

1. **Details** (`/quote`): client, package, price, extras, discount, GST, terms.
2. **Plan** (`/quote/plan`): reference floor plan (sample or upload), shown beside the room form. **Read my plan** sends the image to Claude, which returns each room's name, printed size, door and windows. You tick the rooms you want, add them, and each one carries an "AI read this" flag until a person clicks "I have checked it". Rooms with estimated sizes are flagged more strongly. The Internal sheet blocks "ready to send" while any flag remains.
3. **Rooms** (`/quote/rooms`): printed size, door and windows per room, with a live layout preview.
4. **Layout** (`/quote/place`): every room drawn to scale with numbered units, a legend, items that need confirmation on site, and 6 automatic checks per room. **Edit** lets you drag, nudge, rotate or remove units, put removed ones back, and reset to the automatic layout. Edits are saved with the quote and are dropped if the package or room size changes.
5. **Quotation** (`/quote/print`): A4 sheet, Print / Save as PDF, WhatsApp summary.
6. **Revisions** (`/quote/revisions`): issue what you send as Rev A, B, C... Each issue is frozen, the app writes a plain-language change log (package, price, extras, rooms, items added or removed, units moved), and any revision can be brought back as the working copy. The client does not see this history, or the revision letter beside the quotation number, unless you turn on "Show revision history to the client" (Revisions or Quotation page; off by default, set per quotation).
7. **Internal** (`/quote/checks`): ready-to-send list, assumptions, check results. Not for the client.

## Code map

- `lib/catalog.ts` the three packages as data (edit this when packages change)
- `lib/placement.ts` placement: tries every valid spot, scores each like a designer would (flush to corners, no unusable slivers, TV centred and facing the room, seating under the window, counter on the window wall, every unit reachable from the door) and keeps the best layout. Tested in `scripts/placement.test.ts`, including 300 random rooms.
- `lib/revisions.ts` issue, restore and change log
- `lib/planRead.ts` prompt, answer schema and cleaning of what the AI returns; `app/api/read-plan/route.ts` the server call
- `lib/pricing.ts` totals, Indian number format, amount in words
- `lib/store.ts` saved quote; `lib/samples.ts` blank quote and sample 3 BHK
- `components/` one screen per file; `RoomPlan.tsx` draws a room
- `_archive/v1/` the earlier image-tracing version, kept for reference

## Plan reading setup

Create `.env.local` in the project root with your key, then restart `npm run dev`:

```
ANTHROPIC_API_KEY=your-key-here
# optional: ANTHROPIC_MODEL=claude-opus-5-5   (default)
```

The key stays on the server (`app/api/read-plan/route.ts`) and is never sent to the browser. Plan images go to Anthropic to be read. Without a key the button shows a clear "not set up" message and everything else works as before.

## Known assumptions

- Package PDF sizes are width x height; floor depths are assumed per item and listed on the Internal sheet.
- Two PDF typos are flagged (children's wardrobe D/P, Gold false ceiling) until Itivas confirms.
- Pricing is flat per package until Itivas confirms its rule. Terms are placeholder wording.

## Not built yet

Saving quotes to a shared database.
