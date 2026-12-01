"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

interface TabRoom {
  id: string;
  name: string;
  /** shown as a small dot on the tab, for a room that still needs a look */
  flag?: boolean;
}

/** DOM id of a section; the Overview section has the empty id. */
const secId = (id: string) => "sec-" + (id || "overview");

/** Scrolls the page (or the scrolling panel) so the section sits just under the tab bar. */
export function scrollToSec(id: string) {
  document
    .getElementById(secId(id))
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** One block of the long page: the Overview, or one room. Tabs jump to it and follow it as the page scrolls. */
export function Sec({ id, children }: { id: string; children: ReactNode }) {
  return (
    <section
      id={secId(id)}
      data-sec={id}
      className="scroll-mt-36 lg:scroll-mt-16"
    >
      {children}
    </section>
  );
}

/**
 * Which section is at the top of the screen now. Returns [active, setActive, go]:
 * go(id) selects a tab and scrolls to it, and the highlight stays on it until that scroll settles.
 */
export function useScrollSpy(ids: string[]) {
  const [active, setActive] = useState("");
  const pinned = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const key = ids.join("|");
  useEffect(() => {
    const list = key.split("|");
    const onScroll = (e: Event) => {
      if (pinned.current) {
        // a tab was pressed: wait for its scroll to finish before following the page again
        clearTimeout(timer.current);
        timer.current = setTimeout(() => (pinned.current = false), 180);
        return;
      }
      const bar = document.querySelector('[role="tablist"]')?.parentElement;
      const limit = (bar?.getBoundingClientRect().bottom ?? 100) + 28;
      let cur = list[0];
      for (const id of list) {
        const el = document.getElementById(secId(id));
        if (el && el.getBoundingClientRect().top <= limit) cur = id;
      }
      // at the very end of the page the last rooms cannot reach the top: follow the bottom instead
      const sc =
        e.target instanceof Element ? e.target : document.scrollingElement;
      if (
        sc &&
        sc.scrollHeight > sc.clientHeight &&
        sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2 &&
        (sc === document.scrollingElement || sc.querySelector("[data-sec]"))
      )
        cur = list[list.length - 1];
      setActive(cur);
    };
    document.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () => document.removeEventListener("scroll", onScroll, true);
  }, [key]);
  const go = (id: string) => {
    setActive(id);
    pinned.current = true;
    clearTimeout(timer.current);
    // if the scroll never starts (already there), release the highlight again
    timer.current = setTimeout(() => (pinned.current = false), 600);
    scrollToSec(id);
  };
  return [active, setActive, go] as const;
}

/** One tab per room, plus Overview. Shows where you are and jumps to a room when pressed. Sticks to the top. */
export function RoomTabs({
  rooms,
  active,
  onTab,
}: {
  rooms: TabRoom[];
  active: string;
  onTab: (id: string) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  // keep the current tab in view when the bar itself scrolls sideways (phones)
  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>(
      '[aria-selected="true"]',
    );
    if (el && strip.current)
      strip.current.scrollTo({
        left:
          el.offsetLeft - strip.current.clientWidth / 2 + el.clientWidth / 2,
        behavior: "smooth",
      });
  }, [active]);
  const btn = (id: string, label: string, flag?: boolean) => (
    <button
      key={id || "overview"}
      role="tab"
      aria-selected={active === id}
      onClick={() => onTab(id)}
      className={`relative shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm ${active === id ? "border-brand font-semibold text-brand" : "border-transparent text-grey hover:text-navy"}`}
    >
      {label}
      {flag && (
        <span
          className="absolute right-1.5 top-2.5 h-1.5 w-1.5 rounded-full bg-[#f59e0b]"
          title="Needs a look"
        />
      )}
    </button>
  );
  return (
    <div className="sticky top-[93px] z-10 mb-4 rounded-xl border border-[#e6e0d8] bg-white lg:top-0">
      <div
        ref={strip}
        role="tablist"
        aria-label="Rooms"
        className="no-scrollbar flex overflow-x-auto px-2"
      >
        {btn("", "Overview")}
        {rooms.map((r) => btn(r.id, r.name || "Room", r.flag))}
      </div>
    </div>
  );
}

/** Back and next buttons to the neighbouring steps, at the end of the long page. */
export function StepNav({
  backHref,
  backLabel,
  nextHref,
  nextLabel,
}: {
  backHref: string;
  backLabel: string;
  nextHref: string;
  nextLabel: string;
}) {
  return (
    <div className="mt-4 flex justify-between gap-2">
      <Link href={backHref} className="btn btn-ghost">
        {backLabel}
      </Link>
      <Link href={nextHref} className="btn btn-primary">
        {nextLabel}
      </Link>
    </div>
  );
}
