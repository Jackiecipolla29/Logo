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

### The rate worksheet

The **Rate Worksheet** tab prices both sides of the account line by line
(`WORKSHEET_ROWS`: a flat fee, a percentage of a volume base, or quantity x
rate). It is not a second opinion — `seedWorksheet` fills it from the parsed
statement and the offer, and it keeps tracking them until the agent types in it,
at which point it is theirs and only **Re-seed** overwrites it.

The current column is rebuilt from the statement's own cost buckets rather than
from a house template, so it comes out at what the merchant actually paid; a
dollar bucket becomes a rate at the same percentage on bank card and Amex
volume alike, which reproduces the bucket exactly however the mix is split.
Interchange and dues go in identically on both sides. Rows the statement did
not charge stay at zero — a PCI fee quoted here that the merchant is not paying
would invent a saving.

A panel above the worksheet says whether it still agrees with the proposal, to
the cent, and names the difference when it does not. It compares against the
*unclamped* figure, which is how it catches the case the proposal cannot show:
`calcProposal` floors a negative saving at zero for the merchant copy, so an
offer that costs the merchant more reads as "$0.00 savings" on the proposal and
as "this offer costs the merchant $52.59 a month more than they pay today" here.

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

### Interchange detail

When a statement itemises interchange, **every row is preserved**. Visa,
Mastercard, Discover and American Express are never collapsed into one generic
"Interchange" number — `lib/interchange/` holds a per-brand program knowledge
base that reads the processor's own abbreviation (`VI CPS RETAIL 2`, `MC WE
CNP`, `AX OB CNP`) and puts a plain-English reading beside it without ever
replacing the original wording.

Two rules govern what the ledger is allowed to claim:

- **A rate is only "the interchange rate" if the statement printed it.** Where a
  statement gives count, volume and fee and nothing else — Worldpay's layout
  does exactly this — the percentage is computed and labelled **derived**
  (`rateProvenance: 'derived'`), shown with a `derived` tag in the UI. A
  published rate and an arithmetic average are different claims.
- **A processing method is only assigned when something supports it.**
  `MC WORLD ELITE MERIT I` gets its card type from *World Elite* and its
  acceptance from *Merit I*; `VS NON QUALIFIED CONSUMER CREDIT` gets a card type
  and `method: 'unknown'`, because nothing in it says how the card was
  presented. Unknown is a valid answer and is reported as one.

Cost buckets stay separate through classification — `interchange`, `network`,
`markup`, `transaction`, `monthly`, `other-processing`, `noncard`, `excluded` —
and are never merged before they are classified. Worldpay's fee summary is the
worked example: *Processing Fees 57.75* is the processor's markup, *Interchange
Fees 540.88* is pass-through, *Other Fees 400.12* is everything else, and
*Total Fees 998.75* is a summary line that is deliberately **not** read again on
top of its own parts.

Because interchange is identical on every processor, it is held constant on both
sides of an interchange-plus comparison and never presented as a USCS saving.
The headline saving is the difference in processor cost, and nothing else.

### Processing volume

"Amount Processed" does not mean the same thing to two processors, so
`lib/statementVolumeMappings/` keeps a family-by-family dictionary of what each
money field means, built from processor statement guides and real statement
samples rather than from guesses. Fiserv is the clearest case:

```
Amount Submitted  $28,410.55   <- the merchant's card volume
Fees                 $912.44
Amount Processed  $27,498.11   <- already net of fees
```

Quoting on *Amount Processed* would overstate the effective rate. Each mapping
names preferred, secondary and excluded labels, and the resolver reconciles
`volume − deductions = net` against the statement's own arithmetic before
trusting a match. A family with no verified mapping, or one whose arithmetic
does not balance, produces no number — it raises **processing volume review
required** and asks the agent to pick from the labelled candidates instead.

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
break quietly. Fixtures are **redacted** of merchant name, address, and account
number:

| Fixture | What it pins down |
|---|---|
| `quickbooks-june-2026.txt` / `.pdfjs.txt` | The same real QuickBooks statement in both text-extraction layouts, and the ACH/check separation |
| `interchange-plus-sample.txt` | A full nine-row interchange ledger, brand and card-mix rollups, and the processor-cost-only savings model |
| `fiserv-interchange-plus.txt` | Real Fiserv interchange-plus structure: stated rates and per-items, `$`-prefixed amounts, and submitted vs. processed volume |
| `worldpay-interchange-plus.txt` | Real Worldpay Integrated Payments structure: bare amounts with no currency symbol, no printed rate, and a fee summary that separates processing, interchange and other fees |
| `worksheet.test.ts` | That the seeded worksheet reproduces the statement's own total and lands on the same monthly saving as the proposal, to the cent |

The last two exist specifically so the interchange reader is held to real
statement structures and not only to a fixture written to suit it.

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
