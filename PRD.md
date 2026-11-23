# PRD: Itivas Quotation Studio

| | |
|---|---|
| **Product** | Itivas Quotation Studio (web app) |
| **Client** | Itivas Interiors & Exteriors |
| **Status** | Draft v0.2. Based on the meeting notes, "Package Details.pdf" and the Itivas website codebase (stack and design aligned to the website) |
| **Date** | 2026-11-11 |
| **Open items** | See section 15. Items marked **[CONFIRM]** need an answer from Itivas. |

---

## 1. Summary

Itivas sells interior packages (Gold, Diamond, Platinum) for flats. Today a quotation is prepared by hand from the customer's 2D floor plan. This product lets a salesperson load a floor plan, choose a package, see the package's units placed to scale in every room, and produce a branded quotation PDF in minutes.

## 2. Problem

- Preparing a quote means studying the plan, deciding which units go in which room, and writing it all up. This is slow and varies from person to person.
- Customers cannot easily picture what is included, or compare Gold, Diamond and Platinum.
- The package rules live in a PDF, so mistakes (a wrong size, a missed item) are easy to make.

## 3. Goals

1. A trained salesperson produces a complete quotation from a floor plan in **under 10 minutes**.
2. Every quote for the same package and rooms contains the **same items and sizes** (consistency).
3. The customer receives a clear PDF showing **where each unit goes, its size, and the price**.
4. Itivas can **change packages or prices** without rewriting the app.
5. Customer data **stays private** (no accounts, nothing leaves the device by default).

## 4. Non-goals (v1)

- Automatic reading of the floor plan image (rooms, doors, windows). This is a possible later phase.
- 3D visualisation or realistic renders.
- Per-unit or per-sq-ft pricing **[CONFIRM]**. v1 uses a flat package price.
- User accounts, roles, approvals, CRM or payments.
- Google Sheets or Docs integration (planned for a later phase).
- Native mobile apps.

## 5. Users and personas

| Persona | Needs | Priority |
|---|---|---|
| **Sales executive** (primary) | Fast, simple flow. Works on a laptop, ideally tablet. Quotation ready to send on WhatsApp or email. | High |
| **Interior designer** | Drag, resize and remove units to match the real room. Override the auto layout. | High |
| **Founder / owner** | Control over package prices and contents. Consistent, professional output. (Visibility of all quotes comes with the later Sheets phase.) | Medium |
| **Customer** (reader of the output) | Clear PDF. Sees what they get, where it goes, the size, the total. Can compare packages. | High |
| **Accounts / admin** | Unique quote number, discount and GST shown clearly. | Medium |
| **Site / operations team** | Later: the confirmed unit list and sizes for execution. | Low (v2) |

## 6. User flow

1. **Start:** open the app and enter client details.
2. **Package:** pick Gold, Diamond or Platinum (price editable).
3. **Plan:** upload a floor plan image (or choose a sample).
4. **Rooms:** draw a box over each room, choose its type, enter its real size in feet.
5. **Auto-place:** the app places that package's units in each room, to scale.
6. **Adjust:** the user drags, resizes, rotates, removes or adds units.
7. **Quotation:** review the generated quotation, add extra work and discount, set GST.
8. **Send:** print or save as PDF, download the annotated plan as PNG, or copy a WhatsApp summary.

## 7. Functional requirements

### 7.1 Client and quote details
- FR-1: Capture client name, phone, email, project/flat, site address, flat type (e.g. 3 BHK), area (sq ft).
- FR-2: Auto-generate a quote number (format `ITV-YYYYMMDD-NNN`), editable. Quote date and validity (days) editable.

### 7.2 Packages
- FR-3: Three packages: Gold ₹4.99 L, Diamond ₹7.99 L, Platinum ₹11.99 L (all quoted for 3 BHK).
- FR-4: The package price can be overridden per quote (for other flat sizes **[CONFIRM]**).
- FR-5: The package catalogue (items, sizes, inclusions per package) is held in one editable data file, not hard-coded in the interface.

### 7.3 Floor plan
- FR-6: Upload an image (JPG, PNG, WEBP). Large images are scaled down for performance.
- FR-7: Built-in sample plans for demos and testing.
- FR-8: Pan and zoom the plan.

### 7.4 Rooms
- FR-9: Draw a rectangular room over the plan; move and resize it.
- FR-10: Each room has a type (Living, Dining, Kitchen, Master Bedroom, Children's Bedroom, Guest Bedroom, Common/Entrance), a name, and a real width and length in feet.
- FR-11: The real size defines the scale for that room (pixels per foot). Each room has its own scale.
- FR-12: A room can be deleted. Its units are deleted with it.

### 7.5 Units and auto-placement
- FR-13: Placing units for a room uses the catalogue: take items for the room's type, keep those included in the chosen package.
- FR-14: Placement rules:
  - Start on the longest wall; fill along it; move to the next wall when full.
  - Units must not overlap other floor units.
  - The bed is centred on a wall, with bedside tables on both sides.
  - TV wall panelling sits behind the TV unit; headboard behind the bed.
  - Overhead cabinets and loft sit above the kitchen base counter (drawn dashed).
  - Units larger than the wall are shortened to fit and flagged with a warning.
- FR-15: Items with no physical shape (electrical works, tiles, shutter finish, false ceiling, lights) are not drawn. They appear in the item list.
- FR-16: Each drawn unit shows a number, its name and its quoted size (e.g. `7' × 9'`). If a block is too small for text, only its number is shown and the legend explains it.
- FR-17: The user can drag a unit (snaps to walls), resize it, rotate it by 90°, switch it off, delete it, or move it to another room.
- FR-18: The user can add any catalogue item, or a custom block (name, size), to a room. Items not part of the chosen package are marked **Extra**.
- FR-19: Changing package, room type or room size re-places units in rooms the user has not manually edited. Manually edited rooms are left alone, with a prompt to re-place.
- FR-20: Undo (Ctrl+Z) for edits.

### 7.6 Pricing
- FR-21: Total = package price + sum of additional work lines − discount, plus optional GST (default 18%, editable).
- FR-22: Moving, resizing or removing units does **not** change the price in v1 **[CONFIRM]**. Removed items are listed as "excluded at client request".
- FR-23: Additional work lines: description, quantity, rate. The total is also shown in words (Indian numbering: lakh, crore).

### 7.7 Quotation output
The quotation is an A4 document with:
1. Itivas header (logo, name), quote number, date, validity.
2. Client details.
3. Package name, tagline and price.
4. The annotated floor plan with numbered units and a legend.
5. Per-room tables: item, size, quantity, remarks (extra, excluded, not marked on plan).
6. Common works table.
7. Price summary: package price, additional work, discount, GST, total, total in words.
8. Optional comparison table of Gold / Diamond / Platinum, with the chosen package highlighted.
9. Editable terms and conditions; signature block.

Outputs:
- FR-24: Print or save as PDF through the browser.
- FR-25: Download the annotated plan as PNG.
- FR-26: Copy a plain-text WhatsApp summary (package, key inclusions, total).

### 7.8 Saving
- FR-27: The current quote is autosaved in the browser and restored on reopening.
- FR-28: Save a quote as a file and open it again later (project file with plan and all edits).
- FR-29: Start a new quote (with confirmation).

## 8. Data model (summary)

- **Catalogue item:** key, label, room type, kind (floor, over, loft, panel, scope), plan depth, optional anchor item, quantity, and per package: not included / included / size / text.
- **Room:** id, type, name, position and size on the plan image, real width and length (ft), list of units.
- **Unit:** item key, label, quoted size text, plan width and depth (ft), position in the room (ft), rotation, on/off, flags (extra, custom, warning, edited).
- **Quote:** client details, package, price, rooms, additional work lines, discount, GST settings, validity, terms, quote number, date, the plan image.

## 9. Key logic

**Scale:** pixels per foot = drawn room width in pixels ÷ real width in feet (and the same for height). A unit's drawn size = its feet size × that scale.

**Catalogue meaning:** the sizes in the PDF are quoted as width × height (wall view). The floor depth used when drawing is an assumption stored in the catalogue (e.g. wardrobe 2 ft, counter 2 ft) and is editable.

**Price:** `Total = Package + Additional − Discount (+ GST% × subtotal)`.

## 10. Non-functional requirements

- **Privacy:** all data stays on the user's device by default. No customer data in URLs, no third-party calls, no tracking.
- **Client-side only:** all quote logic runs in the browser. v1 has no database and no backend API, so it can be hosted as a normal Next.js site (for example on Vercel) and still keep data on the device.
- **Browsers:** current Chrome and Edge (primary), Safari and Firefox (supported). Usable on a tablet; phone layout is not a v1 goal.
- **Performance:** drawing and dragging stays smooth with up to 10 rooms and 100 units.
- **Print quality:** colours and layout preserved in PDF. A typical quote fits 3 to 5 pages.
- **Maintainability:** catalogue, prices and terms live in clearly separated data, not buried in logic.

## 10a. Technology stack and conventions (aligned with the Itivas website)

The app is built the same way as `itivas-interiors-website` so the team maintains one style of code.

| Area | Decision |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript in strict mode |
| Styling | Tailwind CSS v4, theme tokens declared in `app/globals.css` with `@theme` (no `tailwind.config`) |
| Motion | `framer-motion`, used sparingly (page and panel entrances); no heavy effects inside the plan editor |
| Forms | `react-hook-form` + `zod` for client details and add-on lines; schemas and inferred types together in `lib/types.ts` |
| Icons | `react-icons`, Lucide set (`Lu…`) first |
| Lint | ESLint 9 with `eslint-config-next` |
| Import alias | `@/` |

**Folder layout**

```
app/            routes; page.tsx files stay thin and only compose components
  layout.tsx    fonts, metadata (real title and description), global shell
  globals.css   theme tokens
  quote/        the editor and quotation screens
components/     one PascalCase component per file, default export
lib/
  catalog.ts    package catalogue (items, sizes, inclusions per package)
  types.ts      zod schemas and inferred types
  placement.ts  auto-placement logic (pure functions)
  pricing.ts    price and amount-in-words functions (pure functions)
public/         logos, sample plans
```

**Conventions**
- Data arrays (catalogue, room types, terms) at the top of the file or in `lib/`; UI maps over them.
- `"use client"` only where a component needs state or browser APIs.
- Use `next/image` for images (the website mixes it with raw `<img>`; do not copy that).
- Placement and pricing are pure functions with no UI code, so they can be tested.
- Escape any user text that is placed into HTML (the website's mail template does not; do not copy that).
- Before writing code, read the guides in `node_modules/next/dist/docs/` for the installed Next.js version, as the website's `AGENTS.md` requires.

## 10b. Branding and design system (from the website)

**Colour tokens**

| Token | Value | Use |
|---|---|---|
| `primary` | `#122a45` (navy) | Text, primary buttons, headers, footer bands |
| `accent` | `#d57e58` (copper) | Highlights, hover fills, two-tone heading words |
| `background` | `#fbf9f6` (warm cream) | Page background |
| `foreground` | `#0d0d0f` | Body text |
| `copperfield-50 … 950` | `#fcf5f0` … `#381512` | Alternate section backgrounds, tints, borders |

Package tier colours (Gold, Diamond, Platinum) are chosen to sit within this palette and are shown as small chips, not large fills. **[CONFIRM]**

**Typography**
- Outfit (Google font) for all UI and body text, mostly `font-light`; tabular figures for prices and sizes.
- Mories (local font file) for display headings only (page titles, quotation title, package name). Never in dense tables or on plan labels.
- Eyebrow labels: 10 to 12 px, uppercase, `tracking-[0.2em]`, copper.
- Headings: `leading-[0.95]`, `tracking-wide`, two-tone (navy with the closing words in copper).

**Components**
- Primary button: `rounded-md`, uppercase, small, navy fill, with a copper fill that slides in from the left on hover (about 700 ms) and an arrow icon. Secondary button: navy outline that fills navy on hover.
- Cards and panels: `rounded-2xl`, soft shadow, hairline border (`border-primary/15`).
- Layout: `container mx-auto px-6 md:px-12`, generous whitespace, alternating cream and `copperfield-50` areas.
- Entrance animation: fade and slide once, easing `[0.22, 1, 0.36, 1]`, stagger `index × 0.08`.
- The website's custom cursor is **not** used in the app, because it gets in the way when dragging units.

**Assets**
- Logo: `logo.png` (horizontal lotus + navy wordmark) on light backgrounds; `logo2.png` (copper lotus, cream wordmark) on navy. Copied into this project's `public/`. **[CONFIRM]** which logo goes on the quotation.
- Favicon: `favicon.png`. Fonts: Mories and Outfit.
- Contact block on the quotation: itivasinteriors@gmail.com, +91 98666 66987, Vipra Building, Hitech City, Hyderabad 500081 (as on the website). **[CONFIRM]**

**Quotation PDF styling:** cream and white page, navy headings and table header rows, copper rules and accents, Mories for the title and package name, Outfit for everything else, logo top left, contact details in the footer.

## 11. Known limitations (v1)

- The app cannot see doors and windows on the plan, so auto-placement is a starting layout that the user adjusts.
- Rooms are rectangles only.
- No multi-user sharing or central quote history.
- Plan photos with strong perspective distortion are only approximate (per-room scale reduces this).

## 12. Success measures

- Time from opening the app to a finished PDF: under 10 minutes after one short training session.
- Percentage of quotes where the user needed to change auto-placement by more than a few units (should fall as rules improve).
- Zero price or item mismatches against the package PDF on test plans.
- Salespeople and the founder confirm the PDF is send-ready without redoing it in another tool.

## 13. Release plan

| Phase | Scope |
|---|---|
| **v1 (this PRD)** | Everything in section 7 |
| **v1.1** | Catalogue editor screen, multiple-quote list, Hindi/Telugu labels if needed |
| **v2** | Google Sheets: read prices and items from a Sheet; log each quote to a Sheet |
| **v3** | AI "Read my plan" button: proposes rooms and sizes for the user to confirm |

## 14. Acceptance criteria (v1)

1. With a sample plan, rooms drawn and Diamond selected, each room shows exactly the Diamond items from the PDF, at the PDF sizes.
2. Switching to Platinum adds the bed, headboard, bedside tables, TV unit and other Platinum-only items. Switching to Gold removes Diamond-only items.
3. Entering a room's real size and drawing a 7 ft wardrobe makes its block exactly 7 ft long at that room's scale.
4. No two floor units overlap after auto-placement (or a warning is shown).
5. The PDF shows the plan with numbered units, per-room tables and a price summary whose total equals package + additional − discount (+ GST).
6. Closing and reopening the browser restores the quote. A saved file reopens identically.
7. No customer data is sent over the network while using the app.
8. The app is a Next.js 16 + TypeScript + Tailwind v4 project using the website's colour tokens, fonts and button/card styles; `npm run lint` and `npm run build` pass.
9. Placement and pricing are pure functions with automated tests (for example: no overlaps, correct totals, correct amount in words).

## 15. Open questions

| # | Question | Default if unanswered |
|---|---|---|
| 1 | Is the price always the flat package price (plus manual extras), or do rates vary by area or items? | Flat package price |
| 2 | How are flats other than 3 BHK priced? | Price override field |
| 3 | Children's wardrobe: PDF prints 2'×1.5' for Diamond and Platinum. Typo for 7'×9'? | 7' × 9' drawn, flagged |
| 4 | Gold false ceiling prints 7'×9' while others are in sq ft. Typo? | Kept as printed, flagged |
| 5 | Real terms, payment schedule, GST policy and validity period? | Placeholder text |
| 6 | Real depths for each unit (the PDF gives width × height only)? | Assumed depths in catalogue |
| 7 | Do items count one per room (e.g. one wardrobe) or can a room have several? | One per room, user can add more |
| 8 | What does "*" after the price mean (e.g. "4.99* Lakhs")? Which conditions apply? | Generic disclaimer in terms |
| 9 | Branding: the website uses navy and copper with the "Itivas Interiors" lotus logo; the package PDF uses a brighter blue and "Interiors & Exteriors". Which applies to the quotation? | Website brand (section 10b) |
| 12 | Should this live as a separate project (this folder) or as a new route inside the public website? | Separate project; the website is public and this tool is internal |
| 13 | Tier colours for Gold, Diamond, Platinum within the website palette? | Muted gold, steel blue, slate chips |
| 10 | Who will use it, and on which device (laptop, tablet, phone)? | Laptop and tablet |
| 11 | Should quotes be kept centrally (for the founder) from day one? | Not in v1; Sheets in v2 |

## 16. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Pricing rule is more complex than flat | Wrong quotes | Confirm early (Q1); price logic is isolated and easy to change |
| Auto layout looks wrong without door/window info | Rework by user | Easy drag/edit tools; clear message that it is a starting layout |
| Catalogue typos from the PDF | Wrong sizes in quotes | Flag in app; confirm with Itivas before launch |
| Poor plan photos (tilted, low-res) | Inaccurate scale | Per-room scale; allow resizing room boxes |
| Browser local storage cleared | Lost quotes | Save-to-file option; warn the user |
| Next.js 16 has breaking changes versus older versions | Wasted effort, wrong APIs | Read the installed version's docs before coding, as the website's `AGENTS.md` instructs |
| Website code has loose ends (undefined classes, typos, unescaped HTML) | Copying them into the app | Reuse the design tokens and patterns, not the bugs (see 10a) |
