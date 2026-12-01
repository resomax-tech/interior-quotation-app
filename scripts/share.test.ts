import { test } from "node:test";
import assert from "node:assert/strict";
import { greeting, pdfName, quoteNo, waLink } from "../lib/share";
import { blankQuote } from "../lib/samples";

test("phone numbers become WhatsApp links the way people write them", () => {
  const t = "hi there";
  assert.equal(
    waLink("98765 43210", t),
    "https://wa.me/919876543210?text=hi%20there",
  );
  assert.equal(
    waLink("+91 98765-43210", t),
    "https://wa.me/919876543210?text=hi%20there",
  );
  assert.equal(
    waLink("098765 43210", t),
    "https://wa.me/919876543210?text=hi%20there",
  );
  assert.equal(
    waLink("0091 9876543210", t),
    "https://wa.me/919876543210?text=hi%20there",
  );
  assert.equal(waLink("12345", t), null);
  assert.equal(waLink("", t), null);
});

test("the greeting names the client, package, number and sender", () => {
  const q = blankQuote();
  q.client.name = "Mr Rao";
  const g = greeting(q, "Ravi");
  assert.match(g, /^Hello Mr Rao,/);
  assert.match(g, new RegExp(q.ref));
  assert.match(g, /- Ravi, Itivas Interiors$/);
  assert.match(
    greeting({ ...q, client: { ...q.client, name: "" } }, ""),
    /^Hello, thank you[\s\S]*- Itivas Interiors$/,
  );
});

test("the PDF is named with company, client, date and quotation number", () => {
  const q = blankQuote();
  q.client.name = "Mr. Rao & Sons";
  q.date = "2026-11-18";
  q.ref = "ITV-261118-K7M4";
  q.rev = "B";
  assert.equal(
    pdfName(q),
    "Itivas-Interiors_Mr-Rao-Sons_2026-11-18_ITV-261118-K7M4.pdf",
  );
  q.showHistory = true;
  assert.equal(
    pdfName(q),
    "Itivas-Interiors_Mr-Rao-Sons_2026-11-18_ITV-261118-K7M4-RevB.pdf",
  );
  q.client.name = "";
  assert.match(pdfName(q), /^Itivas-Interiors_Client_2026-11-18_/);
});

test("the client sees the revision letter only when revisions are shown to them", () => {
  const q = { ref: "ITV-261118-K7M4", rev: "B" };
  assert.equal(quoteNo(q), "ITV-261118-K7M4");
  assert.equal(quoteNo({ ...q, showHistory: false }), "ITV-261118-K7M4");
  assert.equal(
    quoteNo({ ...q, showHistory: true }),
    "ITV-261118-K7M4 (Rev B)",
  );
});
