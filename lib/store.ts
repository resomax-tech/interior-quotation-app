"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { QuoteRow, QuoteStatus } from "./quotes";
import { TIERS, tierById } from "./catalog";
import { appDefaults, blankQuote } from "./samples";
import type { Settings } from "./settings";
import type { Quote } from "./types";

/*
 * The server (database) is the only place a quotation is kept.
 * This file holds the quotation that is open on screen in memory, sends every change to the server,
 * and remembers only WHICH quotation is open in this tab (its id, in sessionStorage) so a refresh opens it again.
 * Nothing of the quotation itself is written to this browser.
 */

const OPEN_KEY = "itivas-open"; // sessionStorage: id of the quotation open in this tab
const TAB_KEY = "itivas-tab"; // sessionStorage: random id of this tab
const LOGO_KEY = "itivas-logo"; // sessionStorage: the logo for the PDF maker, which cannot load the settings
const COMPANY_KEY = "itivas-company"; // sessionStorage: the company details for the PDF maker
const PRINT_KEY = "itivas-print"; // sessionStorage: set only by the PDF maker, which has no sign-in
const LEGACY_QUOTE = "itivas-quote-v2"; // old versions kept quotes in the browser: moved to the server once
const LEGACY_LIST = "itivas-quotes-v1";
const LEGACY_DEVICE = "itivas-device";

const subs = new Set<() => void>();
let cache: Quote | null = null;
const notify = () => subs.forEach((f) => f());

const isBlank = (q: Quote) =>
  q.rooms.length === 0 &&
  q.client.name.trim() === "" &&
  q.client.project.trim() === "";

/** how a quote is known while it is saved: its id on the server, or until it is first saved, its starting number */
const keyOf = (q: Quote) => q.cloudId ?? q.ref;

const ss = {
  get(k: string): string | null {
    try {
      return window.sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      window.sessionStorage.setItem(k, v);
    } catch {
      /* blocked: a refresh then opens a blank quotation, the server copy is safe */
    }
  },
  del(k: string) {
    try {
      window.sessionStorage.removeItem(k);
    } catch {
      /* blocked */
    }
  },
};

/** Makes this the quotation on screen and remembers which one it is for this tab. */
function setWorking(q: Quote) {
  cache = q;
  if (q.cloudId) ss.set(OPEN_KEY, q.cloudId);
  else ss.del(OPEN_KEY);
  notify();
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

/* ---------- saving to the server ---------- */

export type SyncMode = "unknown" | "server" | "browser";
export type SyncKind =
  "off" | "saved" | "saving" | "error" | "conflict" | "gone";
export interface SyncSnap {
  /** "server" when the database is set up; "browser" means there is no database and nothing can be saved */
  mode: SyncMode;
  state: SyncKind;
  message: string;
  /** the quote (by its key) that needs a decision after a conflict */
  conflictId: string | null;
}
const IDLE: SyncSnap = {
  mode: "unknown",
  state: "off",
  message: "",
  conflictId: null,
};
let syncSnap: SyncSnap = IDLE;
function setSync(p: Partial<SyncSnap>) {
  syncSnap = { ...syncSnap, ...p };
  notify();
}

const dirty = new Map<string, Quote>(); // changes not yet on the server, newest copy per quote
const forced = new Set<string>(); // quotes to save over a newer server copy
let running = false;
let syncTimer: ReturnType<typeof setTimeout> | undefined;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let booted = false;
let leaving = false; // the page is being hidden or closed

let settingsVer = 0;

/** Puts the admin's saved prices, GST and terms to use for new quotations. */
function applySettings(st: Settings) {
  for (const t of TIERS) {
    t.price = st.tiers[t.id].price;
    t.tagline = st.tiers[t.id].tagline;
  }
  appDefaults.gstPct = st.gstPct;
  appDefaults.terms = st.terms;
  appDefaults.logoUrl = st.logoUrl ?? "";
  appDefaults.company = { ...appDefaults.company, ...st.company };
  // a quote not yet started takes the new starting values too
  if (cache && isBlank(cache))
    cache = {
      ...cache,
      price: tierById(cache.tier).price,
      gstPct: st.gstPct,
      terms: st.terms,
    };
  settingsVer++;
  notify();
}

const parseQuote = (o: unknown): Quote => ({
  ...blankQuote(),
  ...(o as Quote),
});

/**
 * Starts the app's data: finds out whether the server is in use, loads the saved prices,
 * and opens the quotation this tab had open (or a blank one).
 */
function boot() {
  if (booted || typeof window === "undefined") return;
  booted = true;

  // the PDF maker hands over the quotation to print; it never saves
  const printed = ss.get(PRINT_KEY);
  if (printed) {
    try {
      cache = parseQuote(JSON.parse(printed));
    } catch {
      cache = blankQuote();
    }
    appDefaults.logoUrl = ss.get(LOGO_KEY) ?? "";
    try {
      const c = ss.get(COMPANY_KEY);
      if (c) appDefaults.company = { ...appDefaults.company, ...JSON.parse(c) };
    } catch {
      /* the built-in details are used */
    }
    setSync({ mode: "browser", state: "off" });
    return;
  }

  fetch("/api/me", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<{ storage?: string }>) : null))
    .then(async (m) => {
      if (m?.storage !== "server") {
        cache = blankQuote();
        setSync({
          mode: "browser",
          state: "off",
          message:
            "No database is connected, so nothing you enter is saved. Set MONGODB_URI and restart.",
        });
        return;
      }
      try {
        const r = await fetch("/api/settings", { cache: "no-store" });
        if (r.ok) applySettings((await r.json()) as Settings);
      } catch {
        /* the built-in starting values are used */
      }
      const id = ss.get(OPEN_KEY);
      let opened: Quote | null = null;
      if (id) {
        try {
          const r = await fetch(`/api/quotes/${id}`, { cache: "no-store" });
          if (r.ok)
            opened = parseQuote(((await r.json()) as { quote: Quote }).quote);
          else if (r.status !== 404 && r.status !== 403 && r.status !== 400)
            throw new Error("load");
        } catch {
          // the server could not be reached: do not show a blank page that could be mistaken for the quotation
          throw new Error("load");
        }
      }
      setSync({ mode: "server", state: "saved", message: "" });
      if (opened) setWorking(opened);
      else {
        ss.del(OPEN_KEY);
        cache = blankQuote();
        notify();
      }
    })
    .catch(() => {
      booted = false;
      setSync({
        mode: "unknown",
        state: "error",
        message: "Cannot reach the server. Trying again.",
      });
      setTimeout(boot, 4000);
    });
}

type Push = "ok" | "conflict" | "gone" | "toolarge" | "signin" | "error";

/** A random id for this tab, sent with every save so the server can tell "my own earlier save" from another tab or device. */
function tabId(): string {
  let d = ss.get(TAB_KEY);
  if (!d) {
    d = Math.random().toString(36).slice(2) + Date.now().toString(36);
    ss.set(TAB_KEY, d);
  }
  return d;
}

/** Sends one quote to the server: a new one is created, a known one is updated against the version it was based on. */
async function push(key: string, q: Quote): Promise<Push> {
  const force = forced.delete(key);
  const device = tabId();
  const keepalive = leaving; // lets the save finish even if the page is closing
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(
        q.cloudId ? `/api/quotes/${q.cloudId}` : "/api/quotes",
        {
          method: q.cloudId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          keepalive,
          body: JSON.stringify(
            q.cloudId
              ? { quote: q, version: q.version ?? 0, force, device }
              : { quote: q, device },
          ),
        },
      );
      if (res.status === 409) {
        const c = (await res.json().catch(() => ({}))) as {
          latestVersion?: number;
          latestSavedBy?: string;
        };
        // the newer copy on the server was saved by this same tab (an earlier save whose answer was missed): keep going on top of it
        if (
          device &&
          c.latestSavedBy === device &&
          typeof c.latestVersion === "number"
        ) {
          q = { ...q, version: c.latestVersion };
          continue;
        }
        return "conflict";
      }
      if (res.status === 404 && q.cloudId) return "gone";
      if (res.status === 413) return "toolarge";
      if (res.status === 401) return "signin";
      if (!res.ok) return "error";
      const m = (await res.json()) as {
        id: string;
        ref: string;
        version: number;
      };
      attachCloud(key, { cloudId: m.id, ref: m.ref, version: m.version });
      return "ok";
    }
    return "conflict";
  } catch {
    return "error";
  }
}

/** Records what the server answered (its id, the official quote number, the new version) on every copy of the quote held here. */
function attachCloud(
  oldKey: string,
  meta: { cloudId: string; ref: string; version: number },
) {
  const d = dirty.get(oldKey);
  if (d) {
    dirty.delete(oldKey);
    dirty.set(meta.cloudId, { ...d, ...meta });
  }
  if (cache && keyOf(cache) === oldKey) setWorking({ ...cache, ...meta });
}

async function runSync() {
  if (running || syncSnap.mode !== "server") return;
  running = true;
  try {
    while (dirty.size) {
      const [key, q] = dirty.entries().next().value as [string, Quote];
      dirty.delete(key);
      setSync({ state: "saving", message: "" });
      const r = await push(key, q);
      if (r === "ok") continue;
      if (r === "conflict")
        setSync({
          state: "conflict",
          conflictId: key,
          message:
            "Your changes are not saved yet. A different version of this quotation is already saved.",
        });
      else if (r === "gone")
        setSync({
          state: "gone",
          conflictId: key,
          message:
            "Your changes are not saved. This quotation was deleted from the server.",
        });
      else if (r === "toolarge")
        setSync({
          state: "error",
          message:
            "Too large to save. Use a smaller plan picture and try again.",
        });
      else if (r === "signin")
        setSync({
          state: "error",
          message: "Your sign-in has ended. Sign in again to keep saving.",
        });
      else {
        // no connection or a server problem: keep the changes and try again soon
        if (!dirty.has(key)) dirty.set(key, q);
        setSync({ state: "error", message: "Not saved yet. Trying again." });
        clearTimeout(retryTimer);
        retryTimer = setTimeout(() => void runSync(), 5000);
        return;
      }
    }
    if (syncSnap.state === "saving") setSync({ state: "saved", message: "" });
  } finally {
    running = false;
  }
}

/** A change was made: send it to the server a moment after the last edit. */
function scheduleSync(q: Quote) {
  if (syncSnap.mode === "browser" || isBlank(q)) return;
  const key = keyOf(q);
  if (
    (syncSnap.state === "conflict" || syncSnap.state === "gone") &&
    syncSnap.conflictId === key
  )
    return; // wait for the person's decision
  dirty.set(key, q);
  if (syncSnap.mode !== "server") return;
  // the first save of a new quotation goes quickly, so it exists on the server almost at once
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => void runSync(), q.cloudId ? 1000 : 300);
  if (syncSnap.state === "saved") setSync({ state: "saving", message: "" });
}

/** Send whatever is waiting now, before moving to another quote or leaving. */
function kickSync() {
  clearTimeout(syncTimer);
  if (dirty.size && syncSnap.mode === "server") void runSync();
}

export function useSync(): SyncSnap {
  useEffect(() => boot(), []);
  return useSyncExternalStore(
    subscribe,
    () => syncSnap,
    () => IDLE,
  );
}

/** The person chose to keep their copy over the newer one on the server. */
export function keepMine() {
  const id = syncSnap.conflictId;
  if (!id) return;
  const q = cache && keyOf(cache) === id ? cache : null;
  setSync({ state: "saving", conflictId: null, message: "" });
  if (q) {
    forced.add(id);
    dirty.set(id, q);
    void runSync();
  }
}

/** The person chose the version on the server: it replaces the copy on screen. */
export async function loadLatest(): Promise<boolean> {
  const id = syncSnap.conflictId;
  if (!id) return false;
  const res = await fetch(`/api/quotes/${id}`, { cache: "no-store" });
  if (!res.ok) return false;
  const o = (await res.json()) as { quote: Quote };
  dirty.delete(id);
  setWorking(parseQuote(o.quote));
  setSync({ state: "saved", conflictId: null, message: "" });
  return true;
}

/** For a quote that was deleted on the server: save this copy again as a new quotation. */
export function saveAsNew() {
  const id = syncSnap.conflictId;
  if (!id || !cache || keyOf(cache) !== id) return;
  const fresh = { ...cache, cloudId: undefined, version: undefined };
  setWorking(fresh);
  setSync({ state: "saving", conflictId: null, message: "" });
  dirty.set(keyOf(fresh), fresh);
  void runSync();
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) throw new Error(data.message ?? "That did not work.");
  return data as T;
}

/** The clients list from the server: all quotes for an admin, the person's own for staff. */
export async function listServer(): Promise<{
  quotes: QuoteRow[];
  admin: boolean;
}> {
  const d = await api<{ quotes: QuoteRow[]; me: { role: string } }>(
    "/api/quotes",
  );
  return { quotes: d.quotes, admin: d.me.role === "admin" };
}

/** Opens a quote from the server as the one being worked on. */
export async function openServer(id: string): Promise<boolean> {
  if (cache?.cloudId === id) return true;
  kickSync();
  try {
    const o = await api<{ quote: Quote }>(`/api/quotes/${id}`);
    setWorking(parseQuote(o.quote));
    return true;
  } catch {
    return false;
  }
}

export async function copyServer(id: string) {
  await api("/api/quotes", {
    method: "POST",
    body: JSON.stringify({ copyOf: id }),
  });
}

export async function setServerStatus(id: string, status: QuoteStatus) {
  await api(`/api/quotes/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function deleteServer(id: string) {
  await api(`/api/quotes/${id}`, { method: "DELETE" });
  dirty.delete(id);
  if (cache?.cloudId === id) setWorking(blankQuote());
}

/**
 * Older versions kept quotations in this browser. This moves any that are still there to the server once,
 * then clears them from the browser. Returns how many were moved; nothing is cleared unless all of them were.
 */
export async function importLegacy(): Promise<{
  done: number;
  failed: number;
}> {
  let list: Quote[] = [];
  const read = (k: string): unknown => {
    try {
      const raw = window.localStorage.getItem(k);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const archive = read(LEGACY_LIST) as Record<string, { quote: Quote }> | null;
  const working = read(LEGACY_QUOTE) as Quote | null;
  const byRef = new Map<string, Quote>();
  for (const s of Object.values(archive ?? {})) byRef.set(s.quote.ref, s.quote);
  if (working?.ref) byRef.set(working.ref, working); // the working copy is the newest
  list = [...byRef.values()];

  let done = 0;
  let failed = 0;
  for (const q of list) {
    const full = parseQuote(q);
    if (full.cloudId || isBlank(full)) continue; // already on the server, or empty
    if ((await push(full.ref, full)) === "ok") done++;
    else failed++;
  }
  if (failed === 0) {
    try {
      window.localStorage.removeItem(LEGACY_LIST);
      window.localStorage.removeItem(LEGACY_QUOTE);
      window.localStorage.removeItem(LEGACY_DEVICE);
    } catch {
      /* blocked */
    }
  }
  return { done, failed };
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (e) => {
    if (syncSnap.mode === "server" && (dirty.size || running)) {
      e.preventDefault();
    }
  });
  // save at once when a field is left, when the page is hidden or closed (so the pause-based wait never decides what is lost)
  document.addEventListener("focusout", () => kickSync());
  const leave = () => {
    leaving = true;
    kickSync();
    setTimeout(() => (leaving = false), 0);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") leave();
  });
  window.addEventListener("pagehide", leave);
}

/** For pages that show prices without a quote: loads the saved prices and draws again when they arrive. */
export function useSettingsLoaded() {
  useEffect(() => boot(), []);
  useSyncExternalStore(
    subscribe,
    () => settingsVer,
    () => 0,
  );
}

/** null on the server and until the quotation has been loaded from the server. */
export function useQuote() {
  const q = useSyncExternalStore(
    subscribe,
    () => cache,
    () => null,
  );
  useEffect(() => boot(), []);
  useSyncExternalStore(
    subscribe,
    () => settingsVer,
    () => 0,
  ); // draw again when the saved prices arrive
  return {
    q,
    update: (patch: Partial<Quote> | ((q: Quote) => Quote)) => {
      const cur = cache;
      if (!cur) return;
      const next =
        typeof patch === "function" ? patch(cur) : { ...cur, ...patch };
      setWorking(next);
      scheduleSync(next);
    },
    reset: () => {
      kickSync(); // the quote being left is sent first
      setWorking(blankQuote());
    },
  };
}
