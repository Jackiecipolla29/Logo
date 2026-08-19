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
  lib/                  pure logic — pricing math, worksheet model, formatting
  hooks/                useRollingNumber (the eased figure tween)
  state/                ProposalContext — the one shared store
  components/           presentational primitives shared across pages
  features/             one folder per page area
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

## Pricing model

Quick estimate on the proposal page (`calcProposal`):

```
pass-through = volume x 1.75%  +  transactions x $0.0195
USCS cost    = pass-through + volume x markup% + transactions x per-item
               + monthly fee + equipment
```

1.75% is blended interchange (~1.61%) plus network dues and assessments
(~0.14%); $0.0195 is the per-authorization network access fee (Visa NABU /
Mastercard AANF). Dual pricing bills only the monthly fee plus equipment.

The Detailed Comparison page ignores that estimate and computes both sides
exactly from the rate-quote worksheet rows (`WORKSHEET_ROWS`), which support
three row types: a flat fee, a percentage of a volume base, or quantity x rate.

## Differences from the mockup

The mockup is a demo with values baked in. Three deliberate departures, agreed
before implementation:

1. **Starts empty.** No demo merchant, volume, or card-mix figures. Rate
   defaults (0.25% + $0.07, $9.95/mo, the USCS worksheet rates) are kept, since
   those are real field pricing rather than sample data.
2. **Saved Proposals works.** The mockup's placeholder is a real list backed by
   `localStorage`, with open and delete.
3. **The upload retains the file.** Selecting or dropping a statement keeps the
   `File` in state and shows its name and size, with a way to remove it. Parsing
   the statement is not implemented — the manual-entry panel is still the way in,
   and it opens by default on a blank proposal.
