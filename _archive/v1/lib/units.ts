const MIN_FT = 1;
const MAX_FT = 60;

/**
 * Read a length typed the way plans print it and return feet (decimal).
 * Accepts: 11   11.5   11'6"   11' 6   11'   11ft 6in
 * Returns null when it cannot be understood or is out of range.
 */
export function parseFeet(input: string): number | null {
  const text = input
    .trim()
    .toLowerCase()
    .replace(/[′’‘]/g, "'")
    .replace(/[″”“]/g, '"')
    .replace(/\s*(feet|foot|ft)\s*/g, "'")
    .replace(/\s*(inches|inch|in)\b\s*/g, '"')
    .replace(/\s+/g, " ");

  let feet: number | null = null;

  const plain = /^(\d+(?:\.\d+)?)$/.exec(text);
  const withInches = /^(\d+(?:\.\d+)?)\s*'\s*(?:(\d+(?:\.\d+)?)\s*"?)?$/.exec(text);

  if (plain) {
    feet = Number(plain[1]);
  } else if (withInches) {
    const inches = withInches[2] ? Number(withInches[2]) : 0;
    if (inches >= 12) return null;
    feet = Number(withInches[1]) + inches / 12;
  }

  if (feet === null || !Number.isFinite(feet)) return null;
  if (feet < MIN_FT || feet > MAX_FT) return null;
  return feet;
}

/** Split "11'0\" x 10'6\"" into two lengths. Returns null if it is not a pair. */
export function parseSizePair(input: string): [number, number] | null {
  const parts = input.split(/\s*(?:x|×|\*|\bby\b)\s*/i);
  if (parts.length !== 2) return null;
  const a = parseFeet(parts[0]);
  const b = parseFeet(parts[1]);
  return a !== null && b !== null ? [a, b] : null;
}

/** 11.5 → 11'6" */
export function formatFeet(feet: number): string {
  let whole = Math.floor(feet);
  let inches = Math.round((feet - whole) * 12);
  if (inches === 12) {
    whole += 1;
    inches = 0;
  }
  return `${whole}'${inches}"`;
}

/** Real size in feet of a box on the plan, from a plan-wide scale (pixels per foot). */
export function sizeFromScale(
  rect: { w: number; h: number },
  pxPerFt: number,
): { ftW: number; ftH: number } {
  const snap = (px: number) => Math.min(60, Math.max(2, Math.round((px / pxPerFt) * 4) / 4));
  return { ftW: snap(rect.w), ftH: snap(rect.h) };
}
