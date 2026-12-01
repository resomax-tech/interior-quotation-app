/** Digits and consonants that are hard to mix up when read out (no 0/O or 1/I/L), and with no vowels they cannot spell words. */
const CHARS = "23456789BCDFGHJKMNPQRSTVWXZ";
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * A quotation number such as ITV-261201-K7M4: the date in India (YYMMDD) and four random characters.
 * It deliberately holds no running count and nothing about the staff member, because the client sees it.
 * Two can come out the same, so whoever saves it must refuse a repeat and ask for another.
 */
export function newRef(now = new Date()): string {
  const day = new Date(now.getTime() + INDIA_OFFSET_MS)
    .toISOString()
    .slice(2, 10)
    .replaceAll("-", "");
  const code = Array.from(
    crypto.getRandomValues(new Uint8Array(4)),
    (n) => CHARS[n % CHARS.length],
  ).join("");
  return `ITV-${day}-${code}`;
}
