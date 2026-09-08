# USCS Cost Proposal

Internal tool for US Card Solutions agents: build a merchant cost proposal from a
processing statement, compare it line by line against the USCS offer, and print
the result as a PDF.

Implemented from the approved `uscscostproposal_2.html` mockup, which remains the
visual source of truth.

## Running it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production bundle into dist/
npm run preview    # serve the production build
npm run typecheck  # types only
npm test           # parser + classification tests
```

## Stack

- **React 19 + TypeScript**, bundled with **Vite**
- **React Router** — one route per destination in the sidebar rail
- **CSS Modules** per component, over global design tokens
- No backend. Saved proposals persist to `localStorage`.

## Layout

```
src/
  styles/tokens.css     design tokens, lifted verbatim from the mockup
  styles/global.css     reset, body, shared label/input styling
  styles/print.css      print rules, keyed off data-print attributes
  lib/costBasis.ts      USCS hard cost — the floor every quote prices off
  lib/pricing.ts        offer math, savings, margin
  lib/worksheet.ts      the line-by-line rate-quote model
  lib/statement/        statement reading: extract → parse → classify
  hooks/                useRollingNumber (the eased figure tween)
  state/                ProposalContext — the one shared store
  components/           presentational primitives shared across pages
  features/             one folder per page area, plus summary/ (merchant PDF)
```

### Conventions

- **Tokens over literals.** Colors, fonts, radius, and shadow come from
  `tokens.css`. Component modules reference `var(--blue)`, never `#2493ea`.
- **Logic stays out of components.** `lib/pricing.ts` and `lib/worksheet.ts`
  are pure and side-effect free; components read them through the context.
- **One store.** `ProposalContext` holds contact, statement, offer, and
  worksheet state so the Detailed Comparison page can seed itself from the
  proposal and Saved Proposals can round-trip a whole draft.
- **Numeric inputs are strings.** Fields hold raw text and are parsed at the
  edge with `num()`/`signedNum()`, so a half-typed `1.` doesn't collapse to `1`.
- **Print is attribute-driven.** CSS Modules hash class names, so the print
  stylesheet targets `data-print="hide" | "card" | "page" | …` instead.

## Cost basis and pricing

`lib/costBasis.ts` holds what card volume actually costs USCS. It is the single
floor the whole app prices off, and it is editable at runtime under **Price
Sheet → USCS cost basis** (overrides persist per browser; that module is the
seam to swap when a real backend exists).

| Default | Value |
|---|---|
| Blended interchange | 1.61% of card volume |
| Dues & assessments | 0.14% of card volume |
| Network per-auth fee | $0.0195 per authorization |
| Platform cost / month | $0 |

```
hard cost = volume x (interchange% + dues%) + transactions x per-auth
USCS cost = hard cost + volume x markup% + transactions x per-item
            + monthly fee + equipment
```

Sell rates — markup, per item, monthly, equipment — start **blank**. Each
account is quoted deliberately; the placeholders show typical ranges without
committing to them. The proposal page shows USCS margin and the floor rate for
the account, and warns before an offer is sent at or below cost. Dual pricing
bills the merchant only the monthly and equipment fees, with the spread carried
by the cardholder.

The Detailed Comparison page ignores this estimate and computes both sides
exactly from the rate-quote worksheet rows (`WORKSHEET_ROWS`), which support
three row types: a flat fee, a percentage of a volume base, or quantity x rate.

## Reading statements

`lib/statement/` turns an uploaded PDF or CSV into card-only quote figures.

1. **Extract** — `extractText.ts` reassembles pdf.js text runs into lines by
   baseline, so fee-table columns survive. pdf.js is imported dynamically, so
   its ~1.3MB payload only loads when a file is actually opened.
2. **Parse** — a format-specific parser if one matches (QuickBooks Payments
   today), otherwise a best-effort generic reader. Each returns deposit lines,
   fee lines, and whatever totals the statement states about itself.
3. **Reconcile** — parsed rows are checked against the statement's own printed
   totals. A mismatch becomes a visible warning rather than a silent bad quote.
   The same reconciliation settles the fee sign convention: QuickBooks brackets
   its debits, other processors bracket their credits, and the convention that
   reproduces the statement's stated total is the one that gets used.
4. **Classify** — every fee lands in `card`, `account`, or `noncard`.

### Why ACH and check fees are excluded

USCS does not replace a merchant's bank-rail processing, so quoting against
check or ACH fees would overstate the savings. Those fees are pulled out of the
comparison and the merchant PDF says so explicitly.

Catching them takes two passes, because processors do not always name the rail
in the fee label. On the QuickBooks statement used as the test fixture, check
volume is billed as *"Qualified Fee - Sale txn @ 1%"* — nothing in that label
says "check". The only tell is that its count and base amount match the Check
row in the deposit summary exactly. So after keyword matching, every fee is
cross-referenced against the non-card deposit lines.

On that statement the difference is the whole pitch: it advertises a 1.30%
aggregated fee percentage across $159,613.12 of mixed volume, but $108,448.69
of that is checks. On the $51,164.43 of actual card volume the merchant is
paying **1.98%** — and 4.01% once a one-time credit stops arriving, which the
app flags separately.

Classification is a starting point, not a verdict. The statement readout stays
collapsed by default; **Check detail** opens the per-line view where any fee can
be reclassified, and the quote updates immediately.

Adding a processor means adding a module under `lib/statement/parsers/` that
exports `matches(text)` and `parse(text)`, then listing it in `PARSERS`.

## The merchant PDF

**Generate Merchant PDF** opens `/summary`, a standalone document — no sidebar,
no worksheet, no internal figures. It carries the savings headline, a before /
after comparison, one/three/five-year projections, the offer in plain language,
and, when the statement had any, an explicit note on what check and ACH volume
was left out. Printing it (**Save as PDF**) lays out to US Letter.

Margin, pass-through cost, and floor rate are marked internal and never appear
on it.

## Tests

`npm test` covers the parsing and classification logic — the part most likely to
break quietly. Fixtures are two extractions of the same real QuickBooks
statement, one per text-extraction layout, **redacted** of merchant name,
address, and account number.

## Differences from the mockup

The mockup is a demo with values baked in. Three deliberate departures, agreed
before implementation:

1. **Starts empty.** No demo merchant, volume, or card-mix figures, and no
   pre-filled sell rates.
2. **Saved Proposals works.** The mockup's placeholder is a real list backed by
   `localStorage`, with open and delete.
3. **The upload actually reads the statement**, fills the quote with card-only
   figures, and seeds the comparison worksheet from the real card mix. The
   manual-entry panel remains, and opens by default on a blank proposal.
4. **Generate Proposal PDF** became **Generate Merchant PDF** and opens the
   merchant document described above, rather than printing the working screen.
