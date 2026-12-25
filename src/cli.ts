#!/usr/bin/env node
import fs from "node:fs";
import { optimizeSheetCuts, renderSheetSvg } from "./index.js";
import type { GuillotineOptions } from "./types.js";

const SAMPLE_PLAN: GuillotineOptions = {
  sheetWidth: 48,
  sheetLength: 96,
  kerf: 0.125,
  respectGrain: false,
  parts: [
    { label: "Cabinet Side", width: 23.5, length: 30, qty: 4 },
    { label: "Bottom / Top", width: 23.5, length: 22.5, qty: 4 },
    { label: "Adjustable Shelf", width: 22, length: 22.25, qty: 4 },
    { label: "Toe Kick Strip", width: 4, length: 48, qty: 2 },
  ],
};

function printUsage(): void {
  console.log(`@homecutplan/guillotine-cut CLI

Usage:
  guillotine-cut --demo                   Run built-in 4x8 ft plywood cabinet cut demo
  guillotine-cut --input <plan.json>      Optimize a custom JSON cut plan
  guillotine-cut --demo --svg <out.svg>   Export Sheet #1 as a scaled SVG diagram

Interactive browser optimizer: https://homecutplan.com/plywood-cut-list-optimizer`);
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printUsage();
    return;
  }

  let plan: GuillotineOptions = SAMPLE_PLAN;
  const inputIdx = args.indexOf("--input");
  if (inputIdx !== -1 && args[inputIdx + 1]) {
    const raw = fs.readFileSync(args[inputIdx + 1], "utf8");
    plan = JSON.parse(raw) as GuillotineOptions;
  }

  const res = optimizeSheetCuts(plan);
  if (!res.valid) {
    console.error(`Error: ${res.error}`);
    process.exit(1);
  }

  console.log(
    `Guillotine Cut Plan | Stock: ${res.sheetWidth}" x ${res.sheetLength}" | Kerf: ${res.kerf}" | Grain Lock: ${res.respectGrain}`
  );
  console.log(
    `Sheets: ${res.totalSheets} | Pieces: ${res.totalPieces} | Utilization: ${res.overallUtilizationPct}% | Waste: ${res.overallWastePct}% (${res.computeTimeMs}ms)`
  );
  console.log("----------------------------------------------------------------------");

  for (const sheet of res.sheets) {
    console.log(`Sheet #${sheet.sheetIndex} (${sheet.utilizationPct}% used, ${sheet.cuts.length} guillotine cuts):`);
    for (const p of sheet.placements) {
      const rot = p.rotated ? " [ROT 90°]" : "";
      console.log(
        `  - ${p.label.padEnd(20)} #${String(p.instanceIndex).padEnd(2)} @ (${String(p.x).padStart(6)}, ${String(p.y).padStart(6)})  ${p.width}" x ${p.length}"${rot}`
      );
    }
  }

  const svgIdx = args.indexOf("--svg");
  if (svgIdx !== -1 && args[svgIdx + 1] && res.sheets[0]) {
    fs.writeFileSync(args[svgIdx + 1], renderSheetSvg(res.sheets[0]), "utf8");
    console.log(`\nSaved SVG diagram -> ${args[svgIdx + 1]}`);
  }
}

main();
