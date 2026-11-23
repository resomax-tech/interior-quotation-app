"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ROOM_LABEL } from "@/lib/catalog";
import { useQuote } from "@/lib/store";
import type { Room, Vastu, Wall } from "@/lib/types";
import QuoteShell, { Card } from "./QuoteShell";
import VastuCard from "./VastuCard";

/** Shrink an uploaded plan before it is stored or sent. */
function shrink(file: File, side = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, side / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => reject(new Error("Could not read that image"));
    img.src = url;
  });
}

/**
 * Puts a new plan picture in Cloudinary and returns its address, so the quotation holds a link instead of the picture.
 * If picture storage is not set up on the server, the shrunken picture itself is kept in the quotation as before.
 */
async function storePlan(
  file: File,
  q: { client: { name: string }; date: string; rev: string },
): Promise<string> {
  const small = await shrink(file, 2000);
  let sign: {
    uploadUrl: string;
    apiKey: string;
    timestamp: number;
    folder: string;
    allowedFormats: string;
    signature: string;
  };
  try {
    const r = await fetch("/api/upload-sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client: q.client.name, date: q.date, rev: q.rev }),
    });
    if (r.status === 503 || r.status === 404) return small;
    if (!r.ok) throw new Error("Could not start the upload.");
    sign = await r.json();
  } catch (e) {
    if (e instanceof TypeError) return small; // no connection: keep it on the device
    throw e;
  }
  const form = new FormData();
  form.append("file", small);
  form.append("api_key", sign.apiKey);
  form.append("timestamp", String(sign.timestamp));
  form.append("folder", sign.folder);
  form.append("allowed_formats", sign.allowedFormats);
  form.append("signature", sign.signature);
  const up = await fetch(sign.uploadUrl, { method: "POST", body: form });
  if (!up.ok) throw new Error("The picture could not be uploaded. Try again.");
  return ((await up.json()) as { secure_url: string }).secure_url;
}

interface ReadResult {
  rooms: Room[];
  dropped: string[];
  warnings: string[];
  /** the page side the plan north arrow points to, when the plan shows one */
  north?: Wall | null;
}

/** Takes the north side the plan reading found, keeping the person's Vastu on or off choice. */
const withNorth = (
  v: Vastu | undefined,
  north?: Wall | null,
): Vastu | undefined => (north ? { on: v?.on ?? false, north } : v);

async function planAsDataUrl(src: string): Promise<string> {
  if (src.startsWith("data:")) return src;
  const blob = await (await fetch(src)).blob();
  return shrink(new File([blob], "plan", { type: blob.type || "image/jpeg" }));
}

export default function PlanStep() {
  return (
    <QuoteShell>
      <Inner />
    </QuoteShell>
  );
}

function Inner() {
  const router = useRouter();
  const { q, update } = useQuote();
  const [zoom, setZoom] = useState(1);
  const [err, setErr] = useState("");
  const [reading, setReading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  // how many plan reads remain today (the answer comes back after each read too)
  useEffect(() => {
    let live = true;
    fetch("/api/ai-usage")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (d: { left: number | null } | null) => live && setLeft(d?.left ?? null),
      )
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [reading]);
  const file = useRef<HTMLInputElement>(null);
  const [readErr, setReadErr] = useState("");
  const [result, setResult] = useState<ReadResult | null>(null);
  const [skip, setSkip] = useState<Set<string>>(new Set());
  if (!q) return null;

  const readPlan = async () => {
    if (!q.plan) return;
    setReading(true);
    setReadErr("");
    setResult(null);
    try {
      const image = await planAsDataUrl(q.plan);
      const res = await fetch("/api/read-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not read the plan.");
      setResult(data as ReadResult);
      setSkip(new Set());
    } catch (e) {
      setReadErr((e as Error).message);
    } finally {
      setReading(false);
    }
  };

  return (
    <>
      <Card title="Floor plan (reference)">
        <p className="mb-3 text-sm text-grey">
          Upload the client&apos;s plan. It stays beside you while you enter
          room sizes in the next step. Sizes are taken from the numbers printed
          on the plan, not measured from the picture.
        </p>
        <div className="mb-3 flex flex-wrap gap-2">
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                setErr("");
                setUploading(true);
                update({ plan: await storePlan(f, q) });
              } catch (x) {
                setErr((x as Error).message);
              } finally {
                setUploading(false);
              }
            }}
          />
          <button
            className="btn btn-primary"
            disabled={uploading}
            onClick={() => file.current?.click()}
          >
            {uploading ? "Uploading…" : "Upload plan"}
          </button>
          {q.plan && (
            <button
              className="btn btn-ghost"
              onClick={() => update({ plan: undefined })}
            >
              Remove plan
            </button>
          )}
        </div>
        {err && <p className="mb-2 text-sm text-no">{err}</p>}
      </Card>

      <VastuCard />

      {q.plan && (
        <Card title="Read my plan with AI">
          <p className="mb-3 text-sm text-grey">
            Claude reads the room names, printed sizes, doors and windows from
            the picture and fills in the Rooms step for you. You then check each
            room before it goes into a quotation. The plan image is sent to
            Claude to be read.
          </p>
          <button
            className="btn btn-primary"
            onClick={readPlan}
            disabled={reading}
          >
            {reading ? "Reading the plan… (up to a minute)" : "Read my plan"}
          </button>
          {left !== null && (
            <p className="mt-2 text-sm text-grey">
              {left} plan read{left === 1 ? "" : "s"} left today.
            </p>
          )}
          {readErr && <p className="mt-3 text-sm text-no">{readErr}</p>}
          {result && (
            <div className="mt-4">
              {result.north ? (
                <p className="mb-2 text-sm text-grey">
                  North arrow found: it points to the{" "}
                  {
                    { N: "top", E: "right", S: "bottom", W: "left" }[
                      result.north
                    ]
                  }{" "}
                  of the plan. It is set in the Vastu box above when you add the
                  rooms.
                </p>
              ) : (
                <p className="mb-2 text-sm text-grey">
                  No north arrow was found. Set the north side in the Vastu box
                  above if you want Vastu.
                </p>
              )}
              {result.warnings.length > 0 && (
                <ul className="mb-2 list-disc pl-5 text-sm text-[#b45309]">
                  {result.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
              {result.rooms.length === 0 ? (
                <p className="text-sm text-grey">
                  No rooms were found. Enter them by hand in the Rooms step.
                </p>
              ) : (
                <ul className="divide-y divide-[#eee] rounded-xl border border-[#e6e0d8]">
                  {result.rooms.map((r) => (
                    <li
                      key={r.id}
                      className="flex items-start gap-3 p-3 text-sm"
                    >
                      <input
                        type="checkbox"
                        className="mt-1 h-5 w-5"
                        aria-label={`Include ${r.name}`}
                        checked={!skip.has(r.id)}
                        onChange={(e) =>
                          setSkip((cur) => {
                            const n = new Set(cur);
                            if (e.target.checked) n.delete(r.id);
                            else n.add(r.id);
                            return n;
                          })
                        }
                      />
                      <div>
                        <div className="font-medium text-navy">
                          {r.name}{" "}
                          <span className="font-normal text-grey">
                            {ROOM_LABEL[r.type]} · {r.w}&apos; x {r.l}&apos; ·{" "}
                            {r.windows.length} window(s)
                          </span>
                        </div>
                        {r.flag && (
                          <div className="text-xs text-[#b45309]">{r.flag}</div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {result.dropped.length > 0 && (
                <p className="mt-2 text-xs text-grey">
                  Left out: {result.dropped.join("; ")}
                </p>
              )}
              {result.rooms.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      const chosen = result.rooms.filter(
                        (r) => !skip.has(r.id),
                      );
                      update((cur) => ({
                        ...cur,
                        rooms: [...cur.rooms, ...chosen],
                        vastu: withNorth(cur.vastu, result.north),
                      }));
                      setResult(null);
                      router.push("/quote/rooms");
                    }}
                  >
                    Add {result.rooms.length - skip.size} room(s) to the quote
                  </button>
                  <button
                    className="btn btn-ghost"
                    onClick={() => {
                      const chosen = result.rooms.filter(
                        (r) => !skip.has(r.id),
                      );
                      if (
                        q.rooms.length > 0 &&
                        !confirm("Replace the rooms already in this quote?")
                      )
                        return;
                      update((cur) => ({
                        ...cur,
                        rooms: chosen,
                        manual: {},
                        vastu: withNorth(cur.vastu, result.north),
                      }));
                      setResult(null);
                      router.push("/quote/rooms");
                    }}
                  >
                    Replace current rooms
                  </button>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {q.plan ? (
        <Card
          title="Plan"
          right={
            <div className="flex gap-1">
              <button
                className="btn btn-ghost !min-h-9 !px-3"
                onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                aria-label="Zoom out"
              >
                −
              </button>
              <button
                className="btn btn-ghost !min-h-9 !px-3"
                onClick={() => setZoom(1)}
              >
                Fit
              </button>
              <button
                className="btn btn-ghost !min-h-9 !px-3"
                onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
                aria-label="Zoom in"
              >
                +
              </button>
            </div>
          }
        >
          <div className="max-h-[70vh] overflow-auto rounded-lg border border-[#e6e0d8] bg-zebra2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={q.plan}
              alt="Floor plan"
              style={{ width: `${zoom * 100}%`, maxWidth: "none" }}
            />
          </div>
        </Card>
      ) : (
        <p className="mb-5 text-sm text-grey">
          No plan chosen. You can skip this step and enter rooms directly.
        </p>
      )}

      <div className="flex justify-between">
        <Link href="/quote" className="btn btn-ghost">
          ← Details
        </Link>
        <Link href="/quote/rooms" className="btn btn-primary">
          Next: Rooms →
        </Link>
      </div>
    </>
  );
}
