import { roundTo } from "./units.ts";

export const MAX_PLYWOOD_PART_TYPES = 50;
export const MAX_PLYWOOD_TOTAL_PIECES = 200;

export interface PlywoodPartInput {
  id: string;
  label: string;
  width: number; // along sheet X (usually 48" across grain or custom)
  length: number; // along sheet Y (usually 96" along grain)
  qty: number;
}

export interface PlywoodOptimizerInput {
  sheetWidth: number; // default 48"
  sheetLength: number; // default 96"
  kerf: number; // default 0.125" (1/8") - applied ONLY on internal cut lines
  respectGrain: boolean; // true = prevent 90° rotation
  parts: PlywoodPartInput[];
}

export interface PlacedPart {
  partId: string;
  instanceIndex: number;
  label: string;
  x: number;
  y: number;
  width: number;
  length: number;
  rotated: boolean;
  colorIndex: number;
}

export interface CutLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  orientation: "horizontal" | "vertical";
}

export interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SheetLayout {
  sheetIndex: number;
  width: number;
  length: number;
  placements: PlacedPart[];
  cuts: CutLine[];
  usedAreaSqIn: number;
  wasteAreaSqIn: number;
  utilizationPct: number;
}

export interface PlywoodOptimizerResult {
  valid: boolean;
  error?: string;
  sheetWidth: number;
  sheetLength: number;
  kerf: number;
  respectGrain: boolean;
  totalPieces: number;
  totalSheets: number;
  totalPartAreaSqFt: number;
  totalSheetAreaSqFt: number;
  overallUtilizationPct: number;
  overallWastePct: number;
  sheets: SheetLayout[];
  unplacedParts: { label: string; width: number; length: number; reason: string }[];
  computeTimeMs: number;
}

interface ExpandedItem {
  partId: string;
  instanceIndex: number;
  label: string;
  w: number;
  h: number;
  colorIndex: number;
}

type SplitRule = "shorter-leftover" | "longer-leftover" | "horizontal-first" | "vertical-first";
type SortOrder = "area-desc" | "max-side-desc" | "height-desc" | "width-desc";

interface InternalSheet {
  freeRects: FreeRect[];
  placements: PlacedPart[];
  cuts: CutLine[];
}

const EPS = 1e-6;

/**
 * Splits a free rectangle via a true edge-to-edge Guillotine cut after placing
 * a piece of size (pw, ph) at (rect.x, rect.y).
 *
 * Blade kerf is deducted ONLY when a cut actually creates a remaining strip
 * inside the free rectangle (internal cut line). Outer sheet edges never incur kerf.
 */
function splitFreeRectGuillotine(
  rect: FreeRect,
  pw: number,
  ph: number,
  kerf: number,
  splitRule: SplitRule
): { children: FreeRect[]; cuts: CutLine[] } {
  const remW = rect.w - pw;
  const remH = rect.h - ph;

  const hasRight = remW > EPS;
  const hasBottom = remH > EPS;

  const children: FreeRect[] = [];
  const cuts: CutLine[] = [];

  if (!hasRight && !hasBottom) {
    return { children, cuts };
  }

  if (hasRight && !hasBottom) {
    // Only one vertical internal cut at rect.x + pw
    cuts.push({
      x1: rect.x + pw,
      y1: rect.y,
      x2: rect.x + pw,
      y2: rect.y + rect.h,
      orientation: "vertical",
    });
    const nextW = remW - kerf;
    if (nextW > EPS) {
      children.push({ x: rect.x + pw + kerf, y: rect.y, w: nextW, h: rect.h });
    }
    return { children, cuts };
  }

  if (!hasRight && hasBottom) {
    // Only one horizontal internal cut at rect.y + ph
    cuts.push({
      x1: rect.x,
      y1: rect.y + ph,
      x2: rect.x + rect.w,
      y2: rect.y + ph,
      orientation: "horizontal",
    });
    const nextH = remH - kerf;
    if (nextH > EPS) {
      children.push({ x: rect.x, y: rect.y + ph + kerf, w: rect.w, h: nextH });
    }
    return { children, cuts };
  }

  // Both right and bottom leftovers exist -> choose full edge-to-edge guillotine cut axis
  let splitHorizontalFirst: boolean;
  if (splitRule === "horizontal-first") {
    splitHorizontalFirst = true;
  } else if (splitRule === "vertical-first") {
    splitHorizontalFirst = false;
  } else if (splitRule === "shorter-leftover") {
    // Cut along the shorter leftover axis to keep a larger contiguous offcut
    splitHorizontalFirst = remW <= remH;
  } else {
    splitHorizontalFirst = remW > remH;
  }

  if (splitHorizontalFirst) {
    // Cut 1: full horizontal cut across rect at y = rect.y + ph
    cuts.push({
      x1: rect.x,
      y1: rect.y + ph,
      x2: rect.x + rect.w,
      y2: rect.y + ph,
      orientation: "horizontal",
    });
    // Cut 2: vertical cut inside top strip at x = rect.x + pw
    cuts.push({
      x1: rect.x + pw,
      y1: rect.y,
      x2: rect.x + pw,
      y2: rect.y + ph,
      orientation: "vertical",
    });

    const rightW = remW - kerf;
    if (rightW > EPS) {
      children.push({ x: rect.x + pw + kerf, y: rect.y, w: rightW, h: ph });
    }
    const bottomH = remH - kerf;
    if (bottomH > EPS) {
      children.push({ x: rect.x, y: rect.y + ph + kerf, w: rect.w, h: bottomH });
    }
  } else {
    // Cut 1: full vertical cut across rect at x = rect.x + pw
    cuts.push({
      x1: rect.x + pw,
      y1: rect.y,
      x2: rect.x + pw,
      y2: rect.y + rect.h,
      orientation: "vertical",
    });
    // Cut 2: horizontal cut inside left strip at y = rect.y + ph
    cuts.push({
      x1: rect.x,
      y1: rect.y + ph,
      x2: rect.x + pw,
      y2: rect.y + ph,
      orientation: "horizontal",
    });

    const rightW = remW - kerf;
    if (rightW > EPS) {
      children.push({ x: rect.x + pw + kerf, y: rect.y, w: rightW, h: rect.h });
    }
    const bottomH = remH - kerf;
    if (bottomH > EPS) {
      children.push({ x: rect.x, y: rect.y + ph + kerf, w: pw, h: bottomH });
    }
  }

  return { children, cuts };
}

function packOnce(
  items: ExpandedItem[],
  sheetW: number,
  sheetL: number,
  kerf: number,
  respectGrain: boolean,
  sortOrder: SortOrder,
  splitRule: SplitRule
): InternalSheet[] {
  const sorted = [...items].sort((a, b) => {
    if (sortOrder === "area-desc") return b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h);
    if (sortOrder === "max-side-desc") return Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h;
    if (sortOrder === "height-desc") return b.h - a.h || b.w - a.w;
    return b.w - a.w || b.h - a.h;
  });

  const sheets: InternalSheet[] = [];

  for (const item of sorted) {
    let bestSheetIdx = -1;
    let bestRectIdx = -1;
    let bestRotated = false;
    let bestScore1 = Number.POSITIVE_INFINITY;
    let bestScore2 = Number.POSITIVE_INFINITY;

    const tryOrientation = (
      sIdx: number,
      rIdx: number,
      rect: FreeRect,
      pw: number,
      ph: number,
      rotated: boolean
    ) => {
      if (pw <= rect.w + EPS && ph <= rect.h + EPS) {
        // Best Short Side Fit + Best Area Fit tie-breaker
        const leftoverW = rect.w - pw;
        const leftoverH = rect.h - ph;
        const shortSide = Math.min(leftoverW, leftoverH);
        const areaFit = rect.w * rect.h - pw * ph;
        if (
          shortSide < bestScore1 - EPS ||
          (Math.abs(shortSide - bestScore1) <= EPS && areaFit < bestScore2 - EPS)
        ) {
          bestSheetIdx = sIdx;
          bestRectIdx = rIdx;
          bestRotated = rotated;
          bestScore1 = shortSide;
          bestScore2 = areaFit;
        }
      }
    };

    for (let sIdx = 0; sIdx < sheets.length; sIdx++) {
      const sheet = sheets[sIdx];
      for (let rIdx = 0; rIdx < sheet.freeRects.length; rIdx++) {
        const rect = sheet.freeRects[rIdx];
        tryOrientation(sIdx, rIdx, rect, item.w, item.h, false);
        if (!respectGrain && Math.abs(item.w - item.h) > EPS) {
          tryOrientation(sIdx, rIdx, rect, item.h, item.w, true);
        }
      }
    }

    if (bestSheetIdx === -1) {
      const newSheet: InternalSheet = {
        freeRects: [{ x: 0, y: 0, w: sheetW, h: sheetL }],
        placements: [],
        cuts: [],
      };
      sheets.push(newSheet);
      bestSheetIdx = sheets.length - 1;
      bestRectIdx = 0;

      // Determine orientation on fresh sheet
      const fitsNormal = item.w <= sheetW + EPS && item.h <= sheetL + EPS;
      const fitsRotated = !respectGrain && item.h <= sheetW + EPS && item.w <= sheetL + EPS;
      if (fitsNormal) {
        bestRotated = false;
      } else if (fitsRotated) {
        bestRotated = true;
      } else {
        // Should have been filtered out before packing
        continue;
      }
    }

    const targetSheet = sheets[bestSheetIdx];
    const targetRect = targetSheet.freeRects[bestRectIdx];
    const pw = bestRotated ? item.h : item.w;
    const ph = bestRotated ? item.w : item.h;

    targetSheet.placements.push({
      partId: item.partId,
      instanceIndex: item.instanceIndex,
      label: item.label,
      x: roundTo(targetRect.x, 4),
      y: roundTo(targetRect.y, 4),
      width: roundTo(pw, 4),
      length: roundTo(ph, 4),
      rotated: bestRotated,
      colorIndex: item.colorIndex,
    });

    const { children, cuts } = splitFreeRectGuillotine(targetRect, pw, ph, kerf, splitRule);
    targetSheet.freeRects.splice(bestRectIdx, 1, ...children);
    targetSheet.cuts.push(...cuts);
  }

  return sheets;
}

/**
 * True Guillotine 2D Bin Packing optimizer for plywood & sheet goods.
 * Every cut runs edge-to-edge on a table saw or track saw (no un-cuttable pinwheel layouts).
 */
export function optimizePlywoodCuts(input: PlywoodOptimizerInput): PlywoodOptimizerResult {
  const startMs = typeof performance !== "undefined" ? performance.now() : Date.now();
  const sheetW = Math.max(1, input.sheetWidth);
  const sheetL = Math.max(1, input.sheetLength);
  const kerf = Math.max(0, Math.min(1, input.kerf));
  const respectGrain = Boolean(input.respectGrain);

  const validParts = input.parts.filter(
    (p) => p.width > 0 && p.length > 0 && p.qty > 0 && Number.isFinite(p.width) && Number.isFinite(p.length)
  );

  if (validParts.length > MAX_PLYWOOD_PART_TYPES) {
    return {
      valid: false,
      error: `Limit exceeded: enter up to ${MAX_PLYWOOD_PART_TYPES} distinct part sizes per plan (currently ${validParts.length}).`,
      sheetWidth: sheetW,
      sheetLength: sheetL,
      kerf,
      respectGrain,
      totalPieces: 0,
      totalSheets: 0,
      totalPartAreaSqFt: 0,
      totalSheetAreaSqFt: 0,
      overallUtilizationPct: 0,
      overallWastePct: 0,
      sheets: [],
      unplacedParts: [],
      computeTimeMs: 0,
    };
  }

  const totalQty = validParts.reduce((acc, p) => acc + Math.floor(p.qty), 0);
  if (totalQty > MAX_PLYWOOD_TOTAL_PIECES) {
    return {
      valid: false,
      error: `Limit exceeded: up to ${MAX_PLYWOOD_TOTAL_PIECES} total pieces per run to guarantee instant layout speed (currently ${totalQty}).`,
      sheetWidth: sheetW,
      sheetLength: sheetL,
      kerf,
      respectGrain,
      totalPieces: totalQty,
      totalSheets: 0,
      totalPartAreaSqFt: 0,
      totalSheetAreaSqFt: 0,
      overallUtilizationPct: 0,
      overallWastePct: 0,
      sheets: [],
      unplacedParts: [],
      computeTimeMs: 0,
    };
  }

  const expanded: ExpandedItem[] = [];
  const unplacedParts: { label: string; width: number; length: number; reason: string }[] = [];

  validParts.forEach((part, colorIdx) => {
    const fitsNormal = part.width <= sheetW + EPS && part.length <= sheetL + EPS;
    const fitsRotated = !respectGrain && part.length <= sheetW + EPS && part.width <= sheetL + EPS;
    const count = Math.floor(part.qty);

    if (!fitsNormal && !fitsRotated) {
      unplacedParts.push({
        label: part.label || `Part ${colorIdx + 1}`,
        width: part.width,
        length: part.length,
        reason: respectGrain
          ? `Exceeds ${sheetW}" × ${sheetL}" sheet with Grain Lock enabled (disable Grain Lock to rotate 90°).`
          : `Larger than ${sheetW}" × ${sheetL}" stock sheet.`,
      });
      return;
    }

    for (let i = 0; i < count; i++) {
      expanded.push({
        partId: part.id,
        instanceIndex: i + 1,
        label: part.label || `Part ${colorIdx + 1}`,
        w: part.width,
        h: part.length,
        colorIndex: colorIdx,
      });
    }
  });

  if (expanded.length === 0) {
    const endMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    return {
      valid: true,
      sheetWidth: sheetW,
      sheetLength: sheetL,
      kerf,
      respectGrain,
      totalPieces: 0,
      totalSheets: 0,
      totalPartAreaSqFt: 0,
      totalSheetAreaSqFt: 0,
      overallUtilizationPct: 0,
      overallWastePct: 0,
      sheets: [],
      unplacedParts,
      computeTimeMs: roundTo(endMs - startMs, 2),
    };
  }

  // Evaluate a compact matrix of Guillotine heuristics and keep the best sheet count + last-sheet compactness
  const sortOrders: SortOrder[] = ["area-desc", "max-side-desc", "height-desc", "width-desc"];
  const splitRules: SplitRule[] = ["shorter-leftover", "longer-leftover", "horizontal-first", "vertical-first"];

  let bestSheets: InternalSheet[] | null = null;
  let bestMetric = Number.POSITIVE_INFINITY;

  for (const so of sortOrders) {
    for (const sr of splitRules) {
      const candidate = packOnce(expanded, sheetW, sheetL, kerf, respectGrain, so, sr);
      // Primary score: fewest sheets. Secondary: minimize used area on last sheet (leaves larger usable remnant)
      const lastSheet = candidate[candidate.length - 1];
      const lastUsedArea = lastSheet.placements.reduce((s, p) => s + p.width * p.length, 0);
      const metric = candidate.length * 1e9 + lastUsedArea;
      if (metric < bestMetric) {
        bestMetric = metric;
        bestSheets = candidate;
      }
    }
  }

  const chosen = bestSheets ?? [];
  const sheetAreaSqIn = sheetW * sheetL;
  let totalPartAreaSqIn = 0;

  const sheets: SheetLayout[] = chosen.map((s, idx) => {
    const usedAreaSqIn = s.placements.reduce((sum, p) => sum + p.width * p.length, 0);
    totalPartAreaSqIn += usedAreaSqIn;
    const wasteAreaSqIn = Math.max(0, sheetAreaSqIn - usedAreaSqIn);
    const utilizationPct = sheetAreaSqIn > 0 ? (usedAreaSqIn / sheetAreaSqIn) * 100 : 0;
    return {
      sheetIndex: idx + 1,
      width: sheetW,
      length: sheetL,
      placements: s.placements,
      cuts: s.cuts,
      usedAreaSqIn: roundTo(usedAreaSqIn, 2),
      wasteAreaSqIn: roundTo(wasteAreaSqIn, 2),
      utilizationPct: roundTo(utilizationPct, 1),
    };
  });

  const totalSheetAreaSqIn = sheets.length * sheetAreaSqIn;
  const overallUtilizationPct =
    totalSheetAreaSqIn > 0 ? roundTo((totalPartAreaSqIn / totalSheetAreaSqIn) * 100, 1) : 0;
  const overallWastePct = roundTo(Math.max(0, 100 - overallUtilizationPct), 1);
  const endMs = typeof performance !== "undefined" ? performance.now() : Date.now();

  return {
    valid: true,
    sheetWidth: sheetW,
    sheetLength: sheetL,
    kerf,
    respectGrain,
    totalPieces: expanded.length,
    totalSheets: sheets.length,
    totalPartAreaSqFt: roundTo(totalPartAreaSqIn / 144, 2),
    totalSheetAreaSqFt: roundTo(totalSheetAreaSqIn / 144, 2),
    overallUtilizationPct,
    overallWastePct,
    sheets,
    unplacedParts,
    computeTimeMs: roundTo(endMs - startMs, 2),
  };
}
