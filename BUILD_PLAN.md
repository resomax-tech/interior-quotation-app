# Build Plan: Itivas Quotation Studio

Companion to [PRD.md](PRD.md). The app is built in small milestones. Each one ends with something you can open, click and judge, so problems are found early and cheaply.

## How each milestone works

1. I build only that milestone.
2. I run the automated checks (lint, build, and unit tests where logic exists).
3. You test it using the "How you test it" steps with `npm run dev`.
4. You give feedback. I fix it. Then we move on.

Nothing moves to the next milestone until the current one passes "Done when".

**Test material:** the 7 sample plans (from your meeting) and the 3 packages. **Sizes:** S = small, M = medium, L = large (relative effort).

---

## M0. Foundation (S)

**Builds:** new Next.js 16 + TypeScript + Tailwind v4 project in this folder; Itivas colour tokens, Outfit and Mories fonts, logos; page shell with header and an empty "New quote" screen; lint and build passing. `git init` so every milestone can be rolled back. The old draft files are removed.

**How you test it:** open the page. Does it look like the Itivas website (colours, fonts, logo, buttons)? Does it work on a laptop and a tablet width?

**Done when:** it looks on-brand, `npm run lint` and `npm run build` pass.

## M1. Package catalogue viewer (S)

**Builds:** the catalogue as data (`lib/catalog.ts`) and a page showing Gold, Diamond and Platinum side by side, like your PDF (items, sizes, ticks and crosses, prices).

**How you test it:** compare this page against "Package Details.pdf" line by line. Every size and tick must match. This is also where we settle the PDF typos (Children's wardrobe, Gold false ceiling).

**Done when:** you confirm the catalogue matches what Itivas intends. *(Needs your answer on the typos.)*

## M2. Client details and package selection (S)

**Builds:** client form (name, phone, email, project, address, flat type, area) with validation; package picker with editable price; autosave so a refresh keeps the data.

**How you test it:** fill the form, switch packages, change the price, refresh the browser, try empty and wrong values (phone too short, bad email).

**Done when:** data survives a refresh and errors are clear.

## M3. Floor plan canvas (M)

**Builds:** upload a plan image, or pick one of the 7 samples; pan and zoom; fit-to-screen.

**How you test it:** upload a phone photo, a screenshot and a PDF-exported image. Pan and zoom with mouse and with a tablet touch. Try a very large image.

**Done when:** the plan loads quickly and moves smoothly on your laptop and tablet.

## M4. Rooms and scale (M)

**Builds:** draw a rectangle over a room; choose its type; enter the real width and length in feet; move and resize the box; room list; delete. A live scale readout (for example "1 ft = 30 px") and a small ruler.

**How you test it:** on a sample plan, draw the rooms and type the sizes printed on the plan. Check the ruler looks right against the plan's own dimensions. Try the tilted photo plan.

**Done when:** you can mark all the rooms of a sample plan in about 2 minutes.

## M5. Auto-placement engine (L)

**Builds:** the placement logic as pure, tested functions (`lib/placement.ts`), and the blocks drawn on the plan with number, name and size. No dragging yet.

**Automated tests:** no overlaps; correct items per package; correct sizes at the room scale; bed and bedside rules; anchored items (panel behind TV unit, loft over counter); oversized item flagged.

**How you test it:** for each of the 7 plans and each of the 3 packages, mark rooms, then look: right items in each room? Right sizes? Sensible positions? Switch package and watch items appear and disappear.

**Done when:** on your sample plans the first layout is usable with only a few moves per plan. This is the milestone most likely to need several rounds of improvement.

## M6. Editing units (L)

**Builds:** drag with snap to walls, resize, rotate, switch off, delete, add from catalogue, add custom block, move to another room, undo and redo, keyboard shortcuts, warnings panel (does not fit, extra item).

**How you test it:** take an auto layout and fix it as a designer would (move the wardrobe off the door, shorten a counter). Is it quick? Anything awkward on touch?

**Done when:** a designer can correct a whole plan in under 5 minutes without help.

## M7. Pricing and add-ons (S)

**Builds:** pricing as pure, tested functions (`lib/pricing.ts`): package + extra work − discount (+ GST), amount in words (lakh, crore); add-on lines.

**Automated tests:** totals, rounding, GST, discount, words for many amounts.

**How you test it:** try real examples and check with a calculator. *(Needs your answer on whether pricing is flat per package.)*

**Done when:** numbers and words match your calculations every time.

## M8. Quotation document (L)

**Builds:** the A4 quotation: header, client block, package card, annotated plan with legend, per-room tables, common works, price summary, terms, signature block. Print to PDF.

**How you test it:** make a full quote for a sample plan; print to PDF; read it as the customer. Is it clear, professional, fits sensible page breaks, correct brand? *(Needs real terms and logo decision.)*

**Done when:** you would send it to a real customer.

## M9. Outputs and saving (M)

**Builds:** annotated plan as PNG; WhatsApp summary copy; save quote to a file and open it again; new quote with confirmation; quote numbers.

**How you test it:** save, close the browser, reopen the file, and check everything is restored. Paste the WhatsApp text into WhatsApp and see how it reads.

**Done when:** a saved quote reopens identical to what was saved.

## M10. Comparison and polish (M)

**Builds:** optional Gold / Diamond / Platinum comparison in the quotation; empty states and helpful messages; accessibility basics; performance check with 10 rooms and 100 units; tablet usability fixes; small animations in the website style.

**How you test it:** hand it to someone who has not seen it and watch without helping. Note every place they hesitate.

**Done when:** a new user completes a quote unaided.

## M11. Pilot with real plans (M)

**Builds:** fixes from real use.

**How you test it:** 3 to 5 real customer plans, made by real salespeople, timed. Collect what was slow, wrong or missing.

**Done when:** the PRD success measures are met (quote in under 10 minutes, no item or price mismatches).

---

## Summary

| # | Milestone | Size | Needs from you |
|---|---|---|---|
| M0 | Foundation | S | Confirm separate project and brand |
| M1 | Catalogue viewer | S | Answers on the PDF typos |
| M2 | Client and package | S | Nothing |
| M3 | Plan canvas | M | Nothing |
| M4 | Rooms and scale | M | Nothing |
| M5 | Auto-placement | L | Feedback on layouts |
| M6 | Editing units | L | Feedback from a designer |
| M7 | Pricing | S | Pricing rule |
| M8 | Quotation document | L | Terms, logo, contact details |
| M9 | Outputs and saving | M | Nothing |
| M10 | Polish | M | A fresh tester |
| M11 | Pilot | M | Real plans and users |

After M5 you can already see the core idea working (rooms, scale, blocks per package). After M8 you have a sendable quotation. M9 to M11 make it dependable.

## Testing approach

- **Automated:** lint, build, and unit tests for the pure logic (scale maths, placement, pricing, amount in words).
- **Manual:** the "How you test it" steps above, on the 7 sample plans and all 3 packages.
- **Regression:** a saved test quote per sample plan, reopened after each milestone to check nothing broke.
- **Usability:** from M6 onward, test with a real salesperson or designer, not only you and me.

## Order flexibility

M1 to M4 can be swapped if you want to see the plan canvas first. M7 can move earlier if pricing is the biggest worry. M5 and M6 stay together at the heart of the app.
