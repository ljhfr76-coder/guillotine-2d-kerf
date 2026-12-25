import test from "node:test";
import assert from "node:assert/strict";
import { optimizeSheetCuts, verifySheetLayout, renderSheetSvg } from "../dist/index.js";

test("deducts saw blade kerf strictly on internal cut lines (never outer sheet edges)", () => {
  // Two 24" wide strips with 0.125" kerf require 48.125" > 48" -> must spill onto 2 sheets
  const overflow = optimizeSheetCuts({
    sheetWidth: 48,
    sheetLength: 96,
    kerf: 0.125,
    respectGrain: true,
    parts: [{ label: "Half Sheet", width: 24, length: 96, qty: 2 }],
  });
  assert.equal(overflow.valid, true);
  assert.equal(overflow.totalSheets, 2);

  // Two 23.9375" wide strips + 0.125" internal kerf = exact 48.000" -> fits on 1 sheet
  const exactFit = optimizeSheetCuts({
    sheetWidth: 48,
    sheetLength: 96,
    kerf: 0.125,
    respectGrain: true,
    parts: [{ label: "Kerf-Adjusted Half", width: 23.9375, length: 96, qty: 2 }],
  });
  assert.equal(exactFit.valid, true);
  assert.equal(exactFit.totalSheets, 1);
  assert.equal(exactFit.sheets[0].placements.length, 2);
  assert.equal(verifySheetLayout(exactFit.sheets[0]).ok, true);
});

test("respectGrain prevents 90-degree rotation and reports unplaceable pieces clearly", () => {
  const locked = optimizeSheetCuts({
    sheetWidth: 48,
    sheetLength: 96,
    kerf: 0.125,
    respectGrain: true,
    parts: [{ label: "Long Shelf", width: 72, length: 24, qty: 1 }],
  });
  assert.equal(locked.valid, true);
  assert.equal(locked.totalSheets, 0);
  assert.equal(locked.unplacedParts.length, 1);
  assert.match(locked.unplacedParts[0].reason, /respectGrain/i);

  const unlocked = optimizeSheetCuts({
    sheetWidth: 48,
    sheetLength: 96,
    kerf: 0.125,
    respectGrain: false,
    parts: [{ label: "Long Shelf", width: 72, length: 24, qty: 1 }],
  });
  assert.equal(unlocked.totalSheets, 1);
  assert.equal(unlocked.sheets[0].placements[0].rotated, true);
  assert.equal(verifySheetLayout(unlocked.sheets[0]).ok, true);
});

test("packs multi-part cabinet cut list with zero overlaps and valid bounds", () => {
  const res = optimizeSheetCuts({
    sheetWidth: 48,
    sheetLength: 96,
    kerf: 0.125,
    respectGrain: false,
    parts: [
      { label: "Side Panel", width: 23.5, length: 30, qty: 6 },
      { label: "Shelf", width: 22, length: 22.25, qty: 6 },
      { label: "Drawer Box", width: 6, length: 20, qty: 8 },
    ],
  });

  assert.equal(res.valid, true);
  assert.equal(res.totalPieces, 20);
  assert.ok(res.totalSheets >= 2 && res.totalSheets <= 4);
  assert.ok(res.overallUtilizationPct > 50 && res.overallUtilizationPct <= 100);

  for (const sheet of res.sheets) {
    const check = verifySheetLayout(sheet);
    assert.equal(check.ok, true, `Sheet ${sheet.sheetIndex} failed geometry check: ${check.violations.join("; ")}`);
  }
});

test("renderSheetSvg produces standalone SVG markup with cut lines and labels", () => {
  const res = optimizeSheetCuts({
    sheetWidth: 48,
    sheetLength: 96,
    kerf: 0.125,
    parts: [{ label: "Cabinet Door", width: 18, length: 30, qty: 2 }],
  });

  const svg = renderSheetSvg(res.sheets[0], { scale: 5, unitLabel: '"' });
  assert.ok(svg.startsWith("<svg "));
  assert.ok(svg.includes("Cabinet Door"));
  assert.ok(svg.includes("homecutplan.com"));
  assert.ok(svg.includes("<line "));
});

test("rejects invalid sheet dimensions cleanly", () => {
  const bad = optimizeSheetCuts({
    sheetWidth: 0,
    sheetLength: 96,
    parts: [{ label: "Test", width: 10, length: 10, qty: 1 }],
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.error);
});
