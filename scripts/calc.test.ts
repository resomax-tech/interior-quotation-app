import { test } from "node:test";
import assert from "node:assert/strict";
import { areaFromSqft, areaToSqft, evalExpr, fromFeet, parseLength, toFeetInches } from "../lib/calc";

const near = (a: number | null, b: number, e = 1e-9) => assert.ok(a !== null && Math.abs(a - b) < e, `${a} vs ${b}`);

test("sums follow the usual order and brackets", () => {
  assert.equal(evalExpr("2+3*4"), 14);
  assert.equal(evalExpr("(2+3)*4"), 20);
  assert.equal(evalExpr("12.5 x 14"), 175);
  assert.equal(evalExpr("1,200 + 300"), 1500);
  assert.equal(evalExpr("-5 + 2"), -3);
  assert.equal(evalExpr("499000 + 18%"), 588820);
  assert.equal(evalExpr("1000 - 10%"), 900);
  assert.equal(evalExpr("50%"), 0.5);
  assert.equal(evalExpr("10/4"), 2.5);
});

test("things that are not sums give nothing, and division by zero is not a number", () => {
  assert.equal(evalExpr(""), null);
  assert.equal(evalExpr("2+"), null);
  assert.equal(evalExpr("abc"), null);
  assert.equal(evalExpr("(2+3"), null);
  assert.equal(evalExpr("process.exit()"), null);
  assert.equal(evalExpr("1/0"), null);
});

test("lengths are read as they are written on plans", () => {
  near(parseLength("12"), 12);
  near(parseLength("12ft"), 12);
  near(parseLength(`12'6"`), 12.5);
  near(parseLength("12' 6"), 12.5);
  near(parseLength("12-6"), 12.5);
  near(parseLength("30in"), 2.5);
  near(parseLength("3.5m"), 11.4829396, 1e-6);
  near(parseLength("3500 mm"), 11.4829396, 1e-6);
  near(parseLength("40cm"), 1.3123359, 1e-6);
  near(parseLength("3000", "mm"), 9.8425197, 1e-6);
  assert.equal(parseLength("x"), null);
  assert.equal(parseLength(""), null);
});

test("feet and inches and area conversions", () => {
  assert.equal(toFeetInches(12.5), `12' 6"`);
  assert.equal(toFeetInches(11.4829), `11' 6"`);
  near(fromFeet(10, "m"), 3.048);
  near(areaFromSqft(100, "sqm"), 9.290304, 1e-6);
  near(areaToSqft(1, "sqyd"), 9);
});
