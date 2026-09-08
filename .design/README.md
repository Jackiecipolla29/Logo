# Design canvas sources

Working files behind the published design canvas — the app's screens as
editable artboards, plus exploratory directions.

| File | What it is |
|---|---|
| `Main.dc.html` | New Cost Proposal page, rebuilt from the real component source |
| `MerchantPDF.dc.html` | The merchant-facing savings document |
| `DirectionA.dc.html` | Direction: work first, result second (inputs lead, result in a rail) |
| `DirectionB.dc.html` | Direction: one screen, no scrolling |
| `DirectionC.dc.html` | Direction: merchant PDF led by the annual figure |
| `canvas.json` | Artboard positions, frame sizes, sticky notes |
| `uscs-logo.png` | Logo at canvas scale (372×95), from `src/assets/uscs-logo.png` |

These are the source of truth for the canvas. Editing the published canvas in
the browser does not update them — pull those changes back down before
re-seeding, or they will be overwritten.

Values in the artboards are lifted from `src/styles/tokens.css` and the
component modules. When the app's styling changes, these need the same change
to stay honest.

Frame sizes in `canvas.json` must match the rendered height of each artboard —
surplus paints the background, but content taller than its frame is clipped.

The seeded `.html` output is gitignored; it is rebuilt from these files by the
`design` skill's `seed-canvas.mjs`.
