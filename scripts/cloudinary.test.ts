import { test } from "node:test";
import assert from "node:assert/strict";
import { planFolder, signParams } from "../lib/cloudinary";

test("signature follows Cloudinary's documented example", () => {
  assert.equal(
    signParams(
      {
        timestamp: 1315060510,
        public_id: "sample_image",
        eager: "w_400,h_300,c_pad|w_260,h_200,c_crop",
      },
      "abcd",
    ),
    "bfd09f95f331f558cbd1320e67aa8d488770583e",
  );
});

test("plans go in <root>/<client>/<date>/rev-<version>, with unsafe characters removed", () => {
  delete process.env.CLOUDINARY_FOLDER;
  assert.equal(
    planFolder({ client: "Mr. Rao & Sons", date: "2026-11-18", rev: "B" }),
    "itivas-quotations/Mr-Rao-Sons/2026-11-18/rev-B",
  );
  assert.equal(
    planFolder({ client: "../../x/y", date: "bad", rev: "" }),
    "itivas-quotations/xy/no-date/rev-A",
  );
  assert.equal(
    planFolder({}),
    "itivas-quotations/unnamed-client/no-date/rev-A",
  );
  process.env.CLOUDINARY_FOLDER = "/acme/quotes/";
  assert.equal(
    planFolder({ client: "Ravi", date: "2026-01-02", rev: "A" }),
    "acme/quotes/Ravi/2026-01-02/rev-A",
  );
  delete process.env.CLOUDINARY_FOLDER;
});
