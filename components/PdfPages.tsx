"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Shows a PDF as its pages, one under the other, with a gap between them like a PDF viewer.
 * It draws the real PDF, so the page breaks are exactly what prints. Works in any browser.
 */
export default function PdfPages({ blob }: { blob: Blob }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [pages, setPages] = useState(0);

  useEffect(() => {
    let dead = false;
    const host = box.current;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        const doc = await pdfjs.getDocument({ data: await blob.arrayBuffer() })
          .promise;
        if (dead || !host) return;
        host.replaceChildren();
        setPages(doc.numPages);
        const scale = Math.min(2, (window.devicePixelRatio || 1) * 1.3);
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          if (dead) return;
          const vp = page.getViewport({ scale });
          const canvas = document.createElement("canvas");
          canvas.width = vp.width;
          canvas.height = vp.height;
          canvas.className = "mx-auto mb-4 block bg-white shadow-lg";
          canvas.style.width = "min(100%, 794px)";
          canvas.style.height = "auto";
          canvas.setAttribute("aria-label", `Page ${n} of ${doc.numPages}`);
          host.appendChild(canvas);
          await page.render({ canvas, viewport: vp }).promise;
        }
        if (!dead) setState("ready");
      } catch {
        if (!dead) setState("error");
      }
    })();
    return () => {
      dead = true;
    };
  }, [blob]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
      {state === "loading" && (
        <p className="mb-3 text-center text-sm text-white/80">
          Drawing pages{pages ? ` (${pages})` : ""}…
        </p>
      )}
      {state === "error" && (
        <p className="mb-3 text-center text-sm text-white">
          The pages could not be shown here. Use Download PDF to open the file.
        </p>
      )}
      <div ref={box} />
    </div>
  );
}
