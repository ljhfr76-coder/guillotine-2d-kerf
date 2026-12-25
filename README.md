# guillotine-2d-kerf

Zero-dependency TypeScript/ESM 2D Guillotine bin-packing solver built for table saws and track saws: strict edge-to-edge through-cuts, internal-only blade kerf deduction, optional grain-direction lock, and standalone SVG rendering.

- **Interactive SVG Sandbox**: https://ljhfr76-coder.github.io/guillotine-2d-kerf/
- **Full Visual Workshop Tools**: [HomeCutPlan Plywood Optimizer](https://homecutplan.com/plywood-cut-list-optimizer) · [25 Standard Blueprints](https://homecutplan.com/plans) · [Printable SVG Charts](https://homecutplan.com/printables)

## Quick Start (ESM / jsDelivr)

```js
import { optimizeSheetCuts, renderSheetSvg } from "https://cdn.jsdelivr.net/gh/ljhfr76-coder/guillotine-2d-kerf@v1.0.0/dist/index.js";

const result = optimizeSheetCuts({
  sheetWidth: 48,
  sheetLength: 96,
  kerf: 0.125,
  respectGrain: true,
  parts: [{ label: "Side Panel", width: 23.5, length: 30, qty: 2 }],
});
console.log(result.overallUtilizationPct + "%", renderSheetSvg(result.sheets[0]).slice(0, 80));
```

## Local Development & Tests

```bash
npm test
npm run demo
```

## Zero-Permission Chrome Extension (Sideload Release)

Download `homecutplan-cws-v1.0.0.zip` from [GitHub Releases](https://github.com/ljhfr76-coder/guillotine-2d-kerf/releases), extract locally, and load unpacked in `chrome://extensions`. Declares `"permissions": []`.

## License

MIT
