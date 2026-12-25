import type { GuillotineOptions, GuillotineResult, SheetLayout, SvgRenderOptions } from "./types.js";
export type { CutLine, CutPartInput, FreeRect, GuillotineOptions, GuillotineResult, PlacedPart, SheetLayout, SvgRenderOptions, UnplacedPart, } from "./types.js";
/**
 * Optimizes 2D rectangular part layouts on stock sheets using true edge-to-edge
 * Guillotine cuts (producible on any table saw, track saw, or panel saw).
 */
export declare function optimizeSheetCuts(options: GuillotineOptions): GuillotineResult;
/**
 * Verifies geometric soundness of a packed sheet: every placed piece stays
 * inside [0, sheet.width] x [0, sheet.length] and zero pieces overlap.
 */
export declare function verifySheetLayout(sheet: SheetLayout): {
    ok: boolean;
    violations: string[];
};
/**
 * Renders a single SheetLayout into a crisp, print-ready standalone SVG string.
 */
export declare function renderSheetSvg(sheet: SheetLayout, opts?: SvgRenderOptions): string;
