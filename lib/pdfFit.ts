/**
 * Fits the room pages by MEASURING. It runs inside the PDF maker's browser (see app/api/pdf/route.ts), at the real page width
 * and with print styles, so every height it reads is the height that prints. It needs no estimates.
 *
 * For each page it does these steps in order and stops as soon as the page is full:
 *  1. pack: rooms are added to a page while their smallest form still fits (the first page counts what is already on it)
 *  2. grow the main photos, up to their usual largest width
 *  3. grow the extra pictures (28 to 60 mm)
 *  4. grow the room plans (up to 1.45 times, at most 125 mm wide)
 *  5. grow the photos further, up to the full page width
 *  6. air above the photos (up to 14 mm), so any blank space is between plan and photo as well as under the page
 * Each growth step is found by binary search on the real height, so a page can never overflow.
 * The function must stay self-contained (no imports, no outside names): puppeteer sends its source text to the page.
 */
export function fitPages(pageMm: number): {
  rooms: number;
  pages: number;
  fill: number[];
} {
  const MM = 96 / 25.4;
  const all = (sel: string, root: ParentNode = document) =>
    Array.from(root.querySelectorAll<HTMLElement>(sel));
  const rooms = all('[data-fit="room"]');
  if (!rooms.length) return { rooms: 0, pages: 0, fill: [] };
  const avail = pageMm * MM;
  const sheet = (document.getElementById("quotation") ||
    document.body) as HTMLElement;

  const full = (el: HTMLElement) => {
    const cs = getComputedStyle(el);
    return (
      el.getBoundingClientRect().height +
      parseFloat(cs.marginTop || "0") +
      parseFloat(cs.marginBottom || "0")
    );
  };

  type S = {
    room: HTMLElement;
    grid: HTMLElement | null;
    photo: HTMLElement | null;
    pic: HTMLElement | null;
    extras: HTMLElement[];
    padH: number;
    min: number;
    use: number;
    cap: number;
    pwBase: number;
    pwMax: number;
    /** smallest height of the extra pictures */
    xmin: number;
  };
  const num = (el: HTMLElement | null, k: string, d: number) =>
    el && el.dataset[k] !== undefined ? Number(el.dataset[k]) : d;
  const state: S[] = rooms.map((room) => {
    const grid = all('[data-fit="grid"]', room)[0] || null;
    const photo = all('[data-fit="photo"]', room)[0] || null;
    const pwBase = num(grid, "pwBase", 0);
    return {
      room,
      grid,
      photo,
      pic: photo ? all('[data-fit="pic"]', photo)[0] || null : null,
      extras: photo ? all('[data-fit="extra"]', photo) : [],
      padH: num(photo, "padH", 0),
      min: num(photo, "picMin", 60),
      use: num(photo, "picUse", 120),
      cap: num(photo, "picCap", 120),
      pwBase,
      pwMax: Math.min(125, pwBase * 1.45),
      xmin: 28,
    };
  });

  const setPic = (s: S, mm: number) => {
    if (s.pic) s.pic.style.maxWidth = mm / (1 - s.padH) + "mm";
    // the extra pictures are as wide as the main picture, so the edges line up
    if (s.photo)
      all('[data-fit="extrasrow"]', s.photo).forEach(
        (e) => (e.style.maxWidth = Math.max(mm, 140) + "mm"),
      );
  };
  const setExtra = (s: S, mm: number) =>
    s.extras.forEach((e) => (e.style.height = mm + "mm"));
  const setPw = (s: S, mm: number) => {
    if (s.grid && mm > 0) s.grid.style.setProperty("--pw", mm + "mm");
  };
  const setGap = (s: S, mm: number) => {
    if (s.photo) s.photo.style.marginTop = 5.3 + mm + "mm";
  };

  // an item name that runs onto a second line: its own text spans more than one line (a small note under the name is meant to be there)
  const wraps = (s: S) => {
    const cells = s.grid ? all("tbody td:nth-child(2)", s.grid) : [];
    return cells.some((td) => {
      const first = td.firstChild;
      if (!first || first.nodeType !== 3) return false;
      const range = document.createRange();
      range.selectNodeContents(first);
      const tops = new Set(
        Array.from(range.getClientRects()).map((r) => Math.round(r.top)),
      );
      return tops.size > 1;
    });
  };
  // the widest plan that keeps the table's rows on one line (never under 70 mm, the plan must stay readable)
  const widest = (s: S, from: number) => {
    let w = from;
    setPw(s, w);
    while (wraps(s) && w > 70) {
      w -= 3;
      setPw(s, w);
    }
    return w;
  };

  // start from the smallest form of every room, flowing without page breaks
  state.forEach((s) => {
    s.room.style.breakBefore = "auto";
    s.room.style.marginBottom = "";
    if (s.grid) {
      // a room with no photo keeps its usual plan: a bigger plan beside a short table only adds empty space
      const limit = widest(s, s.photo ? s.pwMax : s.pwBase);
      s.pwMax = Math.min(s.pwMax, limit);
      s.pwBase = Math.min(s.pwBase, limit);
      if (!s.photo) s.pwMax = s.pwBase;
    }
    setPic(s, s.min);
    setExtra(s, s.xmin);
    setPw(s, s.pwBase);
    setGap(s, 0);
  });

  // page 1: the whole-plan picture is as tall as the page allows with the unit list under it, whatever else is above it
  // (client details, a revision history table of any length); when even the smallest plan leaves no room for the list, the list starts page 2
  {
    const frame = all('[data-fit="overview"]')[0];
    const unitList = all('[data-fit="list"]')[0];
    if (frame && unitList && unitList.dataset.newPage !== "1") {
      const sheetTop = sheet.getBoundingClientRect().top;
      const listEnd = () => unitList.getBoundingClientRect().bottom - sheetTop;
      let ok = false;
      for (let ph = 125; ph >= 75; ph -= 3) {
        frame.style.setProperty("--ph", ph + "mm");
        if (listEnd() <= avail - 8 * MM) {
          ok = true;
          break;
        }
      }
      if (!ok) {
        frame.style.setProperty("--ph", "115mm");
        unitList.style.breakBefore = "page";
        unitList.dataset.newPage = "1";
      }
    }
  }

  // what is on page 1 before the first room
  const roomTop = rooms[0].getBoundingClientRect().top;
  const top = roomTop - sheet.getBoundingClientRect().top;
  // when the unit list starts its own page, what is on the first room's page is the list (and whatever follows it)
  const list = all('[data-fit="list"]')[0];
  let cursor = top > avail ? avail + 1 : top;
  if (top > avail && list && list.dataset.newPage === "1") {
    const fromList = roomTop - list.getBoundingClientRect().top;
    if (fromList <= avail) cursor = fromList;
  }

  // pack
  const groups: S[][] = [];
  const bases: number[] = []; // what is already on the page before its first room (page 1 only)
  let used = cursor;
  let cur: S[] = [];
  let curBase = cursor <= avail ? cursor : 0;
  state.forEach((s, idx) => {
    let h = full(s.room);
    // page 1 is mostly empty (no floor plan picture) and the first room does not fit at its smallest:
    // try a compact form (smaller picture, shorter extra pictures) before leaving the page blank
    if (idx === 0 && s.photo && cursor < avail * 0.6 && used + h > avail) {
      const was = { min: s.min, xmin: s.xmin };
      s.min = Math.min(s.min, 40);
      s.xmin = 16;
      setPic(s, s.min);
      setExtra(s, s.xmin);
      const compact = full(s.room);
      if (used + compact <= avail) h = compact;
      else {
        s.min = was.min;
        s.xmin = was.xmin;
        setPic(s, s.min);
        setExtra(s, s.xmin);
      }
    }
    if (used > avail || (used > 0 && used + h > avail)) {
      if (cur.length) {
        groups.push(cur);
        bases.push(curBase);
      }
      cur = [];
      curBase = 0;
      used = 0;
      s.room.style.breakBefore = "page";
    }
    cur.push(s);
    used += h;
  });
  if (cur.length) {
    groups.push(cur);
    bases.push(curBase);
  }

  const fill: number[] = [];
  groups.forEach((g, gi) => {
    const base = bases[gi];
    const total = () => base + g.reduce((sum, s) => sum + full(s.room), 0);
    const fits = () => total() <= avail;
    /** the largest t in 0..1 for which the page still fits; apply(t) sets every room */
    const grow = (apply: (t: number) => void) => {
      apply(1);
      if (fits()) return 1;
      apply(0);
      let lo = 0;
      let hi = 1;
      for (let k = 0; k < 14; k++) {
        const mid = (lo + hi) / 2;
        apply(mid);
        if (fits()) lo = mid;
        else hi = mid;
      }
      apply(lo);
      return lo;
    };
    const steps: ((t: number) => void)[] = [
      (t) => g.forEach((s) => setPic(s, s.min + t * (s.use - s.min))),
      (t) => g.forEach((s) => setExtra(s, s.xmin + t * (60 - s.xmin))),
      (t) => g.forEach((s) => setPw(s, s.pwBase + t * (s.pwMax - s.pwBase))),
      (t) => g.forEach((s) => setPic(s, s.use + t * (s.cap - s.use))),
      (t) => g.forEach((s) => setGap(s, t * 24)),
      // pages whose rooms have no photo: the space left becomes even air between the rooms
      (t) =>
        g.forEach((s) => {
          if (!s.photo) s.room.style.marginBottom = 8 + t * 24 + "mm";
        }),
    ];
    for (const step of steps) {
      if (grow(step) < 1) break;
    }
    // a block marked "follow" (the common works table) is as wide as the main picture, at least 120 mm
    g.forEach((s) => {
      const follow = all('[data-fit="follow"]', s.room)[0];
      if (!follow || !s.pic) return;
      const picMm = (s.pic.getBoundingClientRect().width / MM) * (1 - s.padH);
      follow.style.maxWidth = Math.max(120, picMm) + "mm";
    });
    // a short table beside a much taller plan sits level with the middle of the plan
    g.forEach((s) => {
      const plan = s.grid?.children[0] as HTMLElement | undefined;
      const table = s.grid?.children[1] as HTMLElement | undefined;
      if (!plan || !table) return;
      const ph = plan.getBoundingClientRect().height;
      const th = table.getBoundingClientRect().height;
      table.style.alignSelf = ph > th * 2 ? "center" : "";
    });
    fill.push(Math.round((total() / avail) * 100));
  });
  return { rooms: rooms.length, pages: groups.length, fill };
}
