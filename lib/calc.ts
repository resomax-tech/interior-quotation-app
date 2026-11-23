/** Small calculator and unit helpers for the header calculator. No eval: expressions are parsed here. */

/** Evaluates plain sums such as "12.5 x 14 + 10%": numbers, + - * / x ( ) and %. Returns null if it cannot. */
export function evalExpr(input: string): number | null {
  const s = input
    .replace(/,/g, "")
    .replace(/×|x(?=\s*[\d(.])/gi, "*")
    .replace(/÷/g, "/")
    .replace(/\s+/g, "");
  if (!s) return null;
  let i = 0;
  const peek = () => s[i];
  const num = (): number | null => {
    const m =
      /^\d*\.?\d+(?:e[+-]?\d+)?/i.exec(s.slice(i)) ??
      /^\d+\.?/.exec(s.slice(i));
    if (!m) return null;
    i += m[0].length;
    let v = parseFloat(m[0]);
    while (peek() === "%") {
      i++;
      v /= 100;
    }
    return v;
  };
  const factor = (): number | null => {
    if (peek() === "-") {
      i++;
      const v = factor();
      return v === null ? null : -v;
    }
    if (peek() === "+") {
      i++;
      return factor();
    }
    if (peek() === "(") {
      i++;
      const v = expr();
      if (v === null || peek() !== ")") return null;
      i++;
      let r = v;
      while (peek() === "%") {
        i++;
        r /= 100;
      }
      return r;
    }
    return num();
  };
  const term = (): number | null => {
    let v = factor();
    while (v !== null && (peek() === "*" || peek() === "/")) {
      const op = s[i++];
      const r = factor();
      if (r === null) return null;
      v = op === "*" ? v * r : v / r;
    }
    return v;
  };
  const expr = (): number | null => {
    let v = term();
    while (v !== null && (peek() === "+" || peek() === "-")) {
      const op = s[i++];
      // "499000 + 18%" means 18% of 499000, as on a shop calculator
      const pct = /^(\d*\.?\d+)%(?![\d.(*/x])/i.exec(s.slice(i));
      let r: number | null;
      if (pct) {
        i += pct[0].length;
        r = (v * parseFloat(pct[1])) / 100;
      } else r = term();
      if (r === null) return null;
      v = op === "+" ? v + r : v - r;
    }
    return v;
  };
  const v = expr();
  return v !== null && i === s.length && Number.isFinite(v) ? v : null;
}

export type LengthUnit = "ft" | "in" | "m" | "cm" | "mm";
const TO_FT: Record<LengthUnit, number> = {
  ft: 1,
  in: 1 / 12,
  m: 1 / 0.3048,
  cm: 1 / 30.48,
  mm: 1 / 304.8,
};

/**
 * A length as people write it on plans, in feet: 12, 12ft, 12'6", 12' 6, 5-6, 30in, 3.5m, 3500mm, 40cm.
 * A bare number is taken in `unit`. Null if it cannot be read.
 */
export function parseLength(
  input: string,
  unit: LengthUnit = "ft",
): number | null {
  const s = input.trim().toLowerCase().replace(/,/g, "");
  if (!s) return null;
  // feet and inches: 12'6", 12' 6, 12ft 6in, 12-6
  const fi =
    /^(\d+(?:\.\d+)?)\s*(?:'|ft|feet|-)\s*(\d+(?:\.\d+)?)?\s*(?:"|in|inch|inches)?$/.exec(
      s,
    );
  if (fi && (/['-]|ft|feet/.test(s) || fi[2])) {
    const f = parseFloat(fi[1]);
    const inch = fi[2] ? parseFloat(fi[2]) : 0;
    return f + inch / 12;
  }
  const m =
    /^(\d+(?:\.\d+)?|\.\d+)\s*(ft|feet|in|inch|inches|"|m|cm|mm)?$/.exec(s);
  if (!m) return null;
  const v = parseFloat(m[1]);
  const u = m[2];
  const key: LengthUnit = !u
    ? unit
    : u === "feet"
      ? "ft"
      : u === "inch" || u === "inches" || u === '"'
        ? "in"
        : (u as LengthUnit);
  return v * TO_FT[key];
}

export const fromFeet = (ft: number, unit: LengthUnit) => ft / TO_FT[unit];

/** 12.5 -> 12' 6" (to the nearest inch). */
export function toFeetInches(ft: number): string {
  const neg = ft < 0;
  const total = Math.round(Math.abs(ft) * 12);
  const f = Math.floor(total / 12);
  const i = total % 12;
  return `${neg ? "-" : ""}${f}' ${i}"`;
}

export type AreaUnit = "sqft" | "sqm" | "sqyd";
const AREA_TO_SQFT: Record<AreaUnit, number> = {
  sqft: 1,
  sqm: 10.763910416709722,
  sqyd: 9,
};
export const areaToSqft = (v: number, u: AreaUnit) => v * AREA_TO_SQFT[u];
export const areaFromSqft = (sqft: number, u: AreaUnit) =>
  sqft / AREA_TO_SQFT[u];

/** Shows up to `d` decimals without trailing zeros, with Indian digit grouping. */
export function fmt(n: number, d = 3): string {
  if (!Number.isFinite(n)) return "";
  const r = Math.round(n * 10 ** d) / 10 ** d;
  return r.toLocaleString("en-IN", { maximumFractionDigits: d });
}
