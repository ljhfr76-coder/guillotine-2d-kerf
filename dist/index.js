const EPS = 1e-6;
const DEFAULT_MAX_PART_TYPES = 50;
const DEFAULT_MAX_TOTAL_PIECES = 200;
function roundTo(value, decimals = 2) {
    const factor = Math.pow(10, decimals);
    return Math.round(value * factor) / factor;
}
/**
 * Splits a free rectangle via a true edge-to-edge Guillotine cut after placing
 * a piece of size (pw, ph) at (rect.x, rect.y).
 *
 * Why internal-only kerf matters:
 * Outer factory edges of a plywood sheet do not lose a blade width; kerf is
 * deducted strictly when a cut separates a placed piece from a remaining strip.
 */
function splitFreeRectGuillotine(rect, pw, ph, kerf, splitRule) {
    const remW = rect.w - pw;
    const remH = rect.h - ph;
    const hasRight = remW > EPS;
    const hasBottom = remH > EPS;
    const children = [];
    const cuts = [];
    if (!hasRight && !hasBottom) {
        return { children, cuts };
    }
    if (hasRight && !hasBottom) {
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
    let splitHorizontalFirst;
    if (splitRule === "horizontal-first") {
        splitHorizontalFirst = true;
    }
    else if (splitRule === "vertical-first") {
        splitHorizontalFirst = false;
    }
    else if (splitRule === "shorter-leftover") {
        splitHorizontalFirst = remW <= remH;
    }
    else {
        splitHorizontalFirst = remW > remH;
    }
    if (splitHorizontalFirst) {
        cuts.push({
            x1: rect.x,
            y1: rect.y + ph,
            x2: rect.x + rect.w,
            y2: rect.y + ph,
            orientation: "horizontal",
        });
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
    }
    else {
        cuts.push({
            x1: rect.x + pw,
            y1: rect.y,
            x2: rect.x + pw,
            y2: rect.y + rect.h,
            orientation: "vertical",
        });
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
function packOnce(items, sheetW, sheetL, kerf, respectGrain, sortOrder, splitRule) {
    const sorted = [...items].sort((a, b) => {
        if (sortOrder === "area-desc")
            return b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h);
        if (sortOrder === "max-side-desc")
            return Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h;
        if (sortOrder === "height-desc")
            return b.h - a.h || b.w - a.w;
        return b.w - a.w || b.h - a.h;
    });
    const sheets = [];
    for (const item of sorted) {
        let bestSheetIdx = -1;
        let bestRectIdx = -1;
        let bestRotated = false;
        let bestScore1 = Number.POSITIVE_INFINITY;
        let bestScore2 = Number.POSITIVE_INFINITY;
        const tryOrientation = (sIdx, rIdx, rect, pw, ph, rotated) => {
            if (pw <= rect.w + EPS && ph <= rect.h + EPS) {
                const leftoverW = rect.w - pw;
                const leftoverH = rect.h - ph;
                const shortSide = Math.min(leftoverW, leftoverH);
                const areaFit = rect.w * rect.h - pw * ph;
                if (shortSide < bestScore1 - EPS ||
                    (Math.abs(shortSide - bestScore1) <= EPS && areaFit < bestScore2 - EPS)) {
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
            const newSheet = {
                freeRects: [{ x: 0, y: 0, w: sheetW, h: sheetL }],
                placements: [],
                cuts: [],
            };
            sheets.push(newSheet);
            bestSheetIdx = sheets.length - 1;
            bestRectIdx = 0;
            const fitsNormal = item.w <= sheetW + EPS && item.h <= sheetL + EPS;
            const fitsRotated = !respectGrain && item.h <= sheetW + EPS && item.w <= sheetL + EPS;
            if (fitsNormal) {
                bestRotated = false;
            }
            else if (fitsRotated) {
                bestRotated = true;
            }
            else {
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
 * Optimizes 2D rectangular part layouts on stock sheets using true edge-to-edge
 * Guillotine cuts (producible on any table saw, track saw, or panel saw).
 */
export function optimizeSheetCuts(options) {
    const startMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    const sheetW = Number(options.sheetWidth);
    const sheetL = Number(options.sheetLength);
    const kerf = Math.max(0, Number(options.kerf ?? 0.125));
    const respectGrain = Boolean(options.respectGrain ?? false);
    const maxPartTypes = Math.max(1, options.maxPartTypes ?? DEFAULT_MAX_PART_TYPES);
    const maxTotalPieces = Math.max(1, options.maxTotalPieces ?? DEFAULT_MAX_TOTAL_PIECES);
    if (!Number.isFinite(sheetW) || sheetW <= 0 || !Number.isFinite(sheetL) || sheetL <= 0) {
        return {
            valid: false,
            error: "sheetWidth and sheetLength must be positive finite numbers.",
            sheetWidth: sheetW,
            sheetLength: sheetL,
            kerf,
            respectGrain,
            totalPieces: 0,
            totalSheets: 0,
            totalPartArea: 0,
            totalSheetArea: 0,
            overallUtilizationPct: 0,
            overallWastePct: 0,
            sheets: [],
            unplacedParts: [],
            computeTimeMs: 0,
        };
    }
    const validParts = (options.parts ?? []).filter((p) => Number.isFinite(p.width) &&
        p.width > 0 &&
        Number.isFinite(p.length) &&
        p.length > 0 &&
        Number.isFinite(p.qty) &&
        Math.floor(p.qty) > 0);
    if (validParts.length > maxPartTypes) {
        return {
            valid: false,
            error: `Part type limit exceeded (${validParts.length} > ${maxPartTypes}).`,
            sheetWidth: sheetW,
            sheetLength: sheetL,
            kerf,
            respectGrain,
            totalPieces: 0,
            totalSheets: 0,
            totalPartArea: 0,
            totalSheetArea: 0,
            overallUtilizationPct: 0,
            overallWastePct: 0,
            sheets: [],
            unplacedParts: [],
            computeTimeMs: 0,
        };
    }
    const totalQty = validParts.reduce((acc, p) => acc + Math.floor(p.qty), 0);
    if (totalQty > maxTotalPieces) {
        return {
            valid: false,
            error: `Total piece limit exceeded (${totalQty} > ${maxTotalPieces}).`,
            sheetWidth: sheetW,
            sheetLength: sheetL,
            kerf,
            respectGrain,
            totalPieces: totalQty,
            totalSheets: 0,
            totalPartArea: 0,
            totalSheetArea: 0,
            overallUtilizationPct: 0,
            overallWastePct: 0,
            sheets: [],
            unplacedParts: [],
            computeTimeMs: 0,
        };
    }
    const expanded = [];
    const unplacedParts = [];
    validParts.forEach((part, idx) => {
        const fitsNormal = part.width <= sheetW + EPS && part.length <= sheetL + EPS;
        const fitsRotated = !respectGrain && part.length <= sheetW + EPS && part.width <= sheetL + EPS;
        const count = Math.floor(part.qty);
        const label = part.label?.trim() || `Part ${idx + 1}`;
        const partId = part.id?.trim() || `part-${idx + 1}`;
        if (!fitsNormal && !fitsRotated) {
            unplacedParts.push({
                label,
                width: part.width,
                length: part.length,
                reason: respectGrain
                    ? `Exceeds ${sheetW} x ${sheetL} sheet with respectGrain enabled.`
                    : `Exceeds ${sheetW} x ${sheetL} stock sheet dimensions.`,
            });
            return;
        }
        for (let i = 0; i < count; i++) {
            expanded.push({
                partId,
                instanceIndex: i + 1,
                label,
                w: part.width,
                h: part.length,
                colorIndex: idx,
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
            totalPartArea: 0,
            totalSheetArea: 0,
            overallUtilizationPct: 0,
            overallWastePct: 0,
            sheets: [],
            unplacedParts,
            computeTimeMs: roundTo(endMs - startMs, 2),
        };
    }
    const sortOrders = ["area-desc", "max-side-desc", "height-desc", "width-desc"];
    const splitRules = ["shorter-leftover", "longer-leftover", "horizontal-first", "vertical-first"];
    let bestSheets = null;
    let bestMetric = Number.POSITIVE_INFINITY;
    for (const so of sortOrders) {
        for (const sr of splitRules) {
            const candidate = packOnce(expanded, sheetW, sheetL, kerf, respectGrain, so, sr);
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
    const sheetArea = sheetW * sheetL;
    let totalPartArea = 0;
    const sheets = chosen.map((s, idx) => {
        const usedArea = s.placements.reduce((sum, p) => sum + p.width * p.length, 0);
        totalPartArea += usedArea;
        const wasteArea = Math.max(0, sheetArea - usedArea);
        const utilizationPct = sheetArea > 0 ? (usedArea / sheetArea) * 100 : 0;
        return {
            sheetIndex: idx + 1,
            width: sheetW,
            length: sheetL,
            placements: s.placements,
            cuts: s.cuts,
            usedArea: roundTo(usedArea, 2),
            wasteArea: roundTo(wasteArea, 2),
            utilizationPct: roundTo(utilizationPct, 1),
        };
    });
    const totalSheetArea = sheets.length * sheetArea;
    const overallUtilizationPct = totalSheetArea > 0 ? roundTo((totalPartArea / totalSheetArea) * 100, 1) : 0;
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
        totalPartArea: roundTo(totalPartArea, 2),
        totalSheetArea: roundTo(totalSheetArea, 2),
        overallUtilizationPct,
        overallWastePct,
        sheets,
        unplacedParts,
        computeTimeMs: roundTo(endMs - startMs, 2),
    };
}
/**
 * Verifies geometric soundness of a packed sheet: every placed piece stays
 * inside [0, sheet.width] x [0, sheet.length] and zero pieces overlap.
 */
export function verifySheetLayout(sheet) {
    const violations = [];
    const tol = 1e-3;
    for (const p of sheet.placements) {
        if (p.x < -tol || p.y < -tol || p.x + p.width > sheet.width + tol || p.y + p.length > sheet.length + tol) {
            violations.push(`Out of bounds: ${p.label} #${p.instanceIndex} at (${p.x}, ${p.y}) ${p.width}x${p.length}`);
        }
    }
    for (let i = 0; i < sheet.placements.length; i++) {
        const a = sheet.placements[i];
        for (let j = i + 1; j < sheet.placements.length; j++) {
            const b = sheet.placements[j];
            const overlapX = a.x < b.x + b.width - tol && a.x + a.width > b.x + tol;
            const overlapY = a.y < b.y + b.length - tol && a.y + a.length > b.y + tol;
            if (overlapX && overlapY) {
                violations.push(`Overlap between ${a.label}#${a.instanceIndex} and ${b.label}#${b.instanceIndex}`);
            }
        }
    }
    return { ok: violations.length === 0, violations };
}
const PALETTE = ["#dbeafe", "#e0f2fe", "#fef3c7", "#dcfce7", "#fce7f3", "#ede9fe"];
function escapeXml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}
/**
 * Renders a single SheetLayout into a crisp, print-ready standalone SVG string.
 */
export function renderSheetSvg(sheet, opts = {}) {
    const scale = Math.max(1, opts.scale ?? 6);
    const unit = opts.unitLabel ?? '"';
    const pad = 24;
    const wPx = Math.round(sheet.width * scale);
    const hPx = Math.round(sheet.length * scale);
    const totalW = wPx + pad * 2;
    const totalH = hPx + pad * 2 + 24;
    const partsSvg = sheet.placements
        .map((p) => {
        const rx = (pad + p.x * scale).toFixed(1);
        const ry = (pad + p.y * scale).toFixed(1);
        const rw = (p.width * scale).toFixed(1);
        const rh = (p.length * scale).toFixed(1);
        const cx = (pad + (p.x + p.width / 2) * scale).toFixed(1);
        const cy = (pad + (p.y + p.length / 2) * scale).toFixed(1);
        const fill = PALETTE[p.colorIndex % PALETTE.length];
        const dim = `${p.width}${unit} × ${p.length}${unit}${p.rotated ? " ↻" : ""}`;
        return [
            `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${fill}" stroke="#1e4d7b" stroke-width="1.2"/>`,
            `<text x="${cx}" y="${cy}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#1b2430">${escapeXml(p.label)}</text>`,
            `<text x="${cx}" y="${(Number(cy) + 14).toFixed(1)}" text-anchor="middle" font-family="Consolas, monospace" font-size="10" fill="#4d5b6b">${escapeXml(dim)}</text>`,
        ].join("");
    })
        .join("\n  ");
    const cutsSvg = sheet.cuts
        .map((c) => {
        const x1 = (pad + c.x1 * scale).toFixed(1);
        const y1 = (pad + c.y1 * scale).toFixed(1);
        const x2 = (pad + c.x2 * scale).toFixed(1);
        const y2 = (pad + c.y2 * scale).toFixed(1);
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#c84b11" stroke-width="1" stroke-dasharray="4 3"/>`;
    })
        .join("\n  ");
    return [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">`,
        `  <rect width="${totalW}" height="${totalH}" fill="#f8f7f3"/>`,
        `  <rect x="${pad}" y="${pad}" width="${wPx}" height="${hPx}" fill="#ffffff" stroke="#1b2430" stroke-width="2"/>`,
        `  ${partsSvg}`,
        `  ${cutsSvg}`,
        `  <text x="${pad}" y="${totalH - 8}" font-family="Consolas, monospace" font-size="11" fill="#4d5b6b">Sheet #${sheet.sheetIndex} (${sheet.width}${unit} × ${sheet.length}${unit}) · Utilization ${sheet.utilizationPct}% · homecutplan.com</text>`,
        `</svg>`,
    ].join("\n");
}
