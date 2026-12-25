export interface CutPartInput {
    /** Optional stable identifier; auto-generated if omitted */
    id?: string;
    /** Human-readable label shown on cut diagrams */
    label: string;
    /** Dimension along the sheet X axis (across grain on a standard 48x96 sheet) */
    width: number;
    /** Dimension along the sheet Y axis (along grain on a standard 48x96 sheet) */
    length: number;
    /** Number of identical pieces required */
    qty: number;
}
export interface GuillotineOptions {
    /** Stock sheet width (default: 48 inches) */
    sheetWidth: number;
    /** Stock sheet length (default: 96 inches) */
    sheetLength: number;
    /** Saw blade kerf deducted ONLY on internal cut lines (default: 0.125 inches) */
    kerf?: number;
    /** When true, prevents 90-degree rotation to keep wood grain aligned (default: false) */
    respectGrain?: boolean;
    /** Optional safety limit on distinct part rows (default: 50) */
    maxPartTypes?: number;
    /** Optional safety limit on expanded piece count (default: 200) */
    maxTotalPieces?: number;
    /** Required cut parts */
    parts: CutPartInput[];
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
    usedArea: number;
    wasteArea: number;
    utilizationPct: number;
}
export interface UnplacedPart {
    label: string;
    width: number;
    length: number;
    reason: string;
}
export interface GuillotineResult {
    valid: boolean;
    error?: string;
    sheetWidth: number;
    sheetLength: number;
    kerf: number;
    respectGrain: boolean;
    totalPieces: number;
    totalSheets: number;
    totalPartArea: number;
    totalSheetArea: number;
    overallUtilizationPct: number;
    overallWastePct: number;
    sheets: SheetLayout[];
    unplacedParts: UnplacedPart[];
    computeTimeMs: number;
}
export interface SvgRenderOptions {
    /** Pixel scale per sheet unit (default: 6) */
    scale?: number;
    /** Unit suffix appended to part dimensions (default: '"') */
    unitLabel?: string;
}
