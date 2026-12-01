# Quotation PDF layout rules

The PDF must look clean and organised for the client. Check every PDF change against these rules by downloading the PDF and going through it page by page.

## Page frame
- A4, margins 11 mm sides, 10 mm top and 16 mm bottom (the footer with the quotation number and page number sits in the bottom margin), so each page has 188 x 271 mm of space.
- Sizes are shares of this frame, not fixed pixels. Screen and PDF use the same sizing.

## Goals
**First impression (page 1)**
1. Client name, project and package are seen within 3 seconds.
2. Itivas name, logo and contact details are clear but not dominant.
3. The page is calm: space around headings, no crowded corners.

**Look and feel**
4. One style on every page: same headings, tables, fonts, blue and white.
5. Text is readable on printed A4. Nothing under about 8 pt, photo labels included.
6. Photos are sharp and never stretched.
7. Pointer lines are thin and neat. Labels never cross each other or sit over the photo.

**Clutter**
8. One page, one point: one room with its plan, table and photo.
9. No wrapped numbers or sizes. Every table row is one line.
10. Nothing repeats: one photo set per room type.
11. Small items (also-included rooms, notes) stay quiet.

**Pages**
12. No big blank area at the bottom. A page ends at least about 75% full.
13. A room block is never split across pages. A heading is never left alone at the bottom.
14. As few pages as possible, with nothing lost.
15. Order: summary, whole plan, rooms, common works, price, terms, signature.

**Elements**
16. Room plans are big enough to read their labels.
17. Unit numbers match everywhere (overview, list, room tables).
18. The main photo is as large as the page allows.
19. Price summary and terms stay together. The signature block is never alone on a page.

**Trust**
20. The PDF matches the screen.
21. The same quote always gives the same PDF.
22. Nothing internal reaches the client: no running counts, cost figures, record owner or staff notes unless someone switches them on.

## Sizing rules per element
| Element | Rule |
|---|---|
| Header, client details | Full width, about 45 mm tall, page 1 only |
| Floor plan overview | Full width, at most 118 mm tall, the unit list in two columns below it, kept on one page |
| Unit list under the overview | Two columns, one-line rows (about 6 mm), size and room never wrap, may continue to the next page |
| Room heading | 10 mm tall, on the same page as its table |
| Room plan | Width up to 85 mm and height up to 80 mm, whichever is reached first, proportions kept (`planWidthMm`) |
| Item table | Beside the plan, fills the rest of the width, rows about 6.5 to 7.5 mm, no wrapping |
| Main room photo | Fills the page height left after the heading and the plan or table (`pageLeftMm`), between 70 and 135 mm wide, never stretched |
| Pointer labels | 10 px, up to 2 lines, outside the photo |
| Extra photos | One row, 28 mm tall, growing up to 60 mm when the page has room to spare, equal widths, cropped to match |
| Illustration note | Small text under the photos, last in the block |
| Common works, price summary, terms | Natural height, short blocks packed together, never stretched |

## Page rules
1. A room block (heading, plan, table, photos) is never split across pages.
2. A short room shares a page with the next room when both fit. Otherwise its photo grows so the page is full.
3. If a page would end under 75% full, enlarge the photo up to its maximum, then pull the next block up.
4. Photos show once per room type (the first room of that type).

## Where it lives in the code
- `components/QuotationStep.tsx` — page structure, `planWidthMm`, `pageLeftMm`
- `components/RoomPhotos.tsx` — photo and pointer sizing, takes `heightMm`
- `lib/roomImages.ts` — photos, pointer positions, `MAIN_RATIO` (height over width of each main photo)
- `components/PlanOverview.tsx` — whole-plan overview and the numbered unit list
- `app/api/pdf/route.ts` — PDF page size and margins

## How to check
Download the PDF for a quote with many rooms (for example the Sahith quote), render each page, and check every goal above. Report any goal that fails.

## Minimum gaps
- 3 mm under a room heading, 9 mm between the plan/table and the photo, 4 mm between the photo and the extra pictures, 2 mm before the note, and 8 mm or more between rooms. Gaps never shrink to make things fit; photos shrink first.

- Air above each picture (up to 8 mm) is taken out of the picture's own height, never added on top, so a room never grows taller and cannot overflow onto a new page. Adding it on top made Kitchen overflow (heading alone on a page), because the height estimate is a few mm short for rooms with a large plan.
- **Measured fit (`lib/pdfFit.ts`)**: the PDF maker (app/api/pdf/route.ts) loads the print page at the real page width (710 px = 188 mm, print styles), reads the real height of every room block, and sizes each page from those numbers: pack rooms, grow photos, extra pictures, room plans, photos to full width, then air above photos, each by binary search on the real height, so a page cannot overflow. Elements carry `data-fit` hooks (room, grid, photo, pic, extra, list). `lib/pdfLayout.ts` estimates remain as the fallback if measuring fails.
- Rules the fitter keeps for any plan: the plan is never so wide that an item name wraps to a second line (checked on the real text, never under 70 mm); a room with no photo keeps its usual plan size and leftover space becomes even air between rooms; a short table beside a tall plan is centred against the plan; unit numbers run from the top-left of each room plan, row by row, with an overlay (wall panelling) right after the unit it sits on.
- Common works goes through the same fitter as a room. Its table is as wide as its main picture (at least 120 mm), the extra pictures are as wide as the main picture (at least 140 mm), and items with no size show "Included".
- No floor-plan picture: when page 1 is mostly empty and the first room does not fit at its smallest, the fitter tries a compact form (40 mm picture, 16 mm extra pictures) so the room starts on page 1.
- Terms, signature and company address are one block that stays together; terms of more than 12 lines print in two columns, so the signature is never alone on a page.
- Tested on other plans with `scripts` harness (scratch): 1 BHK without a plan image, 2 BHK, 11 rooms, single room, six rooms of one type, plan image with no room boxes. Known weak spot: a plan image without room boxes leaves page 1 about 50% full.
- Revision history on page 1: hidden from the client unless the quotation's "Show revision history to the client" switch is on (`showHistory`). When it is off, the revision letter is also left off the quotation number, the page footer, the file name and the WhatsApp summary. When it is on and a revision has been issued, page 1 shows a "Revision history" table. The fitter sizes the whole-plan picture from what is really above it (75 to 125 mm tall, with an 8 mm safety margin) so the unit list stays on page 1; if even the smallest plan leaves no room, the list starts page 2. Revision dates print as dd-mm-yyyy.
- Result on the Sahith quote: pages 2 to 8 fill 90% each (page limit about 94%), 11 pages.

## Fitting strategies (tried in this order, in `lib/pdfLayout.ts`)
Each page is filled with the first strategy that works. The aim is no blank space under the pictures and no room split across pages.
1. **Pack**: a room that fits under the one before it shares its page, using photos at their smallest (60 mm wide).
2. **Grow the photos**: spare space goes to the main photos, up to their usual largest size (165 mm, 135 mm with no pointers).
3. **Grow the extra pictures**: the row of extra photos grows from 28 mm to 60 mm.
4. **Grow the photos further**: up to the full page width, only when blank space would otherwise be left.
5. **Spread gaps**: anything still blank becomes an even gap (up to 10 mm) between the rooms on that page.
6. **Page break**: a room that does not fit at the smallest sizes starts a new page.
Before all of this, page 1 gives the whole-plan picture the height the unit list leaves free (75 to 125 mm), or moves the list to page 2 when there are many units.
