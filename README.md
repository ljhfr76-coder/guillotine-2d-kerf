# guillotine-2d-kerf

Zero-dependency TypeScript 2D **Guillotine (edge-to-edge)** sheet-goods cut-list packing algorithm designed for real table saws and track saws.

- **Interactive Visual Planner & Printable Cut Sheets**: **[HomeCutPlan 4x8 Plywood Cut List Optimizer](https://homecutplan.com/plywood-cut-list-optimizer)**
- **Companion 1D Linear Lumber & Trim Optimizer**: **[HomeCutPlan 1D Linear Cut Optimizer](https://homecutplan.com/linear-lumber-cut-optimizer)**
- **IRC Stair Stringer & Roof Rafter Calculators**: **[HomeCutPlan Workshop Hub](https://homecutplan.com/woodworking-calculators)**

## Why True Guillotine Packing Matters
Standard rectangle packing libraries often produce pinwheel layouts that cannot be cut on a table saw or panel saw. `guillotine-2d-kerf` strictly performs edge-to-edge guillotine splits, deducts saw blade kerf (default `0.125"` / 3.2 mm) **only on internal cuts** (never outer sheet edges), and supports a **Grain Direction Lock** to disable 90° rotation for veneered plywood.

## Features
- Multi-heuristic 2D guillotine solver (Short-Axis / Long-Axis split + Best-Short-Side-Fit)
- Internal-only blade kerf compensation
- Optional grain lock (prevents 90° rotation)
- Deterministic sub-15 ms execution for up to 200 cut pieces

## Live Browser Demo & Workshop Tools
Try the full interactive SVG cut diagram generator and printable shopping checklist with zero sign-up at [homecutplan.com](https://homecutplan.com).

## License
MIT
