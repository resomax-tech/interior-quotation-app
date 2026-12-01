import { tierById } from "./catalog";
import { planQuote } from "./placement";
import { computeTotals, inr } from "./pricing";
import type { Quote, Snap } from "./types";

const today = () => new Date().toISOString().slice(0, 10);

/** A -> B ... Z -> AA */
export function nextRev(rev: string): string {
  const chars = rev.toUpperCase().split("");
  let i = chars.length - 1;
  while (i >= 0) {
    if (chars[i] === "Z") {
      chars[i] = "A";
      i--;
    } else {
      chars[i] = String.fromCharCode(chars[i].charCodeAt(0) + 1);
      return chars.join("");
    }
  }
  return "A" + chars.join("");
}

export function snapshot(q: Quote): Snap {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { revisions, showHistory, shares, plan, cloudId, version, ...rest } = q;
  return JSON.parse(JSON.stringify(rest)) as Snap;
}

/** Freeze what is being sent as the current revision, and carry on editing as the next one. */
export function issueRevision(q: Quote, note: string): Quote {
  return {
    ...q,
    revisions: [
      ...(q.revisions ?? []),
      { rev: q.rev, date: today(), note: note.trim(), snapshot: snapshot(q) },
    ],
    rev: nextRev(q.rev),
    date: today(),
  };
}

/** Bring an issued revision back as the working copy (the revision itself is kept). */
export function restoreRevision(q: Quote, rev: string): Quote {
  const r = q.revisions?.find((x) => x.rev === rev);
  if (!r) return q;
  return {
    ...JSON.parse(JSON.stringify(r.snapshot)),
    plan: q.plan,
    revisions: q.revisions,
    showHistory: q.showHistory,
    shares: q.shares,
    rev: q.rev,
    ref: q.ref,
    cloudId: q.cloudId,
    version: q.version,
    date: today(),
  };
}

const CLIENT_LABEL: Record<string, string> = {
  name: "client name",
  phone: "phone",
  email: "email",
  project: "project name",
  address: "site address",
  flat: "flat type",
};

/** Plain-language list of what changed from `a` to `b`. */
export function changesBetween(a: Snap, b: Snap): string[] {
  const out: string[] = [];
  if (a.tier !== b.tier)
    out.push(
      `Package changed from ${tierById(a.tier).name} to ${tierById(b.tier).name}`,
    );
  if (a.price !== b.price)
    out.push(`Package price changed from ${inr(a.price)} to ${inr(b.price)}`);
  if (a.discount !== b.discount)
    out.push(`Discount changed from ${inr(a.discount)} to ${inr(b.discount)}`);
  if ((a.vastu?.on ?? false) !== (b.vastu?.on ?? false))
    out.push(b.vastu?.on ? "Vastu turned on" : "Vastu turned off");
  if (a.vastu?.on && b.vastu?.on && a.vastu.north !== b.vastu.north)
    out.push("North side of the plan changed");
  if (a.gstPct !== b.gstPct)
    out.push(`GST changed from ${a.gstPct}% to ${b.gstPct}%`);

  for (const e of b.extras) {
    const old = a.extras.find((x) => x.id === e.id);
    if (!old)
      out.push(`Extra work added: ${e.label || "Extra work"} ${inr(e.amount)}`);
    else if (old.amount !== e.amount || old.label !== e.label)
      out.push(
        `Extra work changed: ${e.label || "Extra work"} ${inr(old.amount)} to ${inr(e.amount)}`,
      );
  }
  for (const e of a.extras)
    if (!b.extras.some((x) => x.id === e.id))
      out.push(
        `Extra work removed: ${e.label || "Extra work"} ${inr(e.amount)}`,
      );

  for (const k of Object.keys(CLIENT_LABEL) as (keyof Snap["client"])[]) {
    if (a.client[k] !== b.client[k])
      out.push(`Client ${CLIENT_LABEL[k]} updated`);
  }
  if (a.terms !== b.terms) out.push("Terms updated");

  const ra = planQuote(a);
  const rb = planQuote(b);
  for (const room of b.rooms) {
    const old = a.rooms.find((x) => x.id === room.id);
    if (!old) {
      out.push(`Room added: ${room.name} (${room.w}' x ${room.l}')`);
      continue;
    }
    if (old.name !== room.name)
      out.push(`Room renamed: ${old.name} to ${room.name}`);
    if (old.type !== room.type) out.push(`${room.name}: room type changed`);
    const sizeChanged = old.w !== room.w || old.l !== room.l;
    if (sizeChanged)
      out.push(
        `${room.name}: size changed from ${old.w}' x ${old.l}' to ${room.w}' x ${room.l}'`,
      );
    if (
      JSON.stringify([
        old.door,
        old.noDoor ?? false,
        old.doors ?? [],
        old.windows,
      ]) !==
      JSON.stringify([
        room.door,
        room.noDoor ?? false,
        room.doors ?? [],
        room.windows,
      ])
    )
      out.push(`${room.name}: doors or windows changed`);

    const la = ra.find((r) => r.room.id === room.id);
    const lb = rb.find((r) => r.room.id === room.id);
    if (!la || !lb) continue;
    const count = (names: string[]) =>
      names.reduce<Record<string, number>>(
        (m, n) => ((m[n] = (m[n] ?? 0) + 1), m),
        {},
      );
    const ca = count(
      la.units.filter((u) => u.size !== "L-run").map((u) => u.name),
    );
    const cb = count(
      lb.units.filter((u) => u.size !== "L-run").map((u) => u.name),
    );
    const added = Object.keys(cb).filter((n) => (cb[n] ?? 0) > (ca[n] ?? 0));
    const removed = Object.keys(ca).filter((n) => (ca[n] ?? 0) > (cb[n] ?? 0));
    if (added.length) out.push(`${room.name}: added ${added.join(", ")}`);
    if (removed.length) out.push(`${room.name}: removed ${removed.join(", ")}`);
    const sig = (r: typeof la) =>
      r.units
        .map((u) => `${u.itemId}:${u.x}:${u.y}:${u.w}:${u.h}`)
        .sort()
        .join("|");
    if (!added.length && !removed.length && !sizeChanged && sig(la) !== sig(lb))
      out.push(`${room.name}: units moved`);
  }
  for (const room of a.rooms)
    if (!b.rooms.some((x) => x.id === room.id))
      out.push(`Room removed: ${room.name}`);

  const ta = computeTotals(a).total;
  const tb = computeTotals(b).total;
  if (ta !== tb) out.push(`Total changed from ${inr(ta)} to ${inr(tb)}`);
  return out;
}

/** Changes in the working copy since the last issued revision. */
export function pendingChanges(q: Quote): string[] | null {
  const last = q.revisions?.[q.revisions.length - 1];
  return last ? changesBetween(last.snapshot, snapshot(q)) : null;
}
