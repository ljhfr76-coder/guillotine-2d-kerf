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

<!-- wave3-homecutplan-links -->
## Related Structural & Finish Carpentry Reference Tools

All engineering models below run 100% client-side at [HomeCutPlan](https://homecutplan.com) with free embeddable widgets and zero login:

- **IRC R507.6 Deck Joist Span & L/4 Cantilever Checker**: [Deck Joist Span Calculator](https://homecutplan.com/deck-joist-span-calculator) — covers #2 Southern Pine, Douglas Fir-Larch, Hem-Fir, and SPF across 12"/16"/24" OC and 40/50/60 psf live loads.
- **3D Spherical Trig Crown Molding Saw Angles**: [Crown Molding Angle Calculator](https://homecutplan.com/crown-molding-angle-calculator) — exact compound miter (`atan(sin(S)/tan(C/2))`) and bevel (`asin(cos(S)*cos(C/2))`) angles for 38°/52°, 45°/45°, and non-square walls.
- **Euler-Bernoulli Shelf Sag & Parallel Axis Theorem**: [Shelving Span & Sag Calculator](https://homecutplan.com/shelving-span-sag-calculator)
- **Free Embeddable Carpentry Widgets (25 Calculators)**: [HomeCutPlan Embed Directory](https://homecutplan.com/widgets)
- **IRC R502.3.1 Interior Floor Joist Spans (L/360 vs L/480 Tile Stiffness)**: [Floor Joist Span Calculator](https://homecutplan.com/floor-joist-span-calculator) — compares 30 psf sleeping vs 40 psf living loads, 10/20 psf dead loads, and ceramic/stone tile L/480 deflection limits.
- **Cylindrical Concrete Piers, Flared Bells & IRC R401.4.1 Soil Bearing**: [Concrete Footing & Sonotube Pier Calculator](https://homecutplan.com/concrete-footing-sonotube-calculator) — exact straight cylinder, flared bell frustum, and square spread footing volume + 40/50/60/80 lb bag counts.
- **Printable Vector Workshop Blueprints**: [HomeCutPlan Printable Shop Charts](https://homecutplan.com/printables) — free crisp SVG & print-ready span, crown angle, lumber size, and concrete bag reference sheets.
