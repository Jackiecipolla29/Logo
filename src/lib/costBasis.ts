/**
 * USCS hard cost — what a card transaction actually costs us before any margin.
 *
 * These are the house defaults. They are deliberately kept in one place so the
 * whole app prices off a single cost floor, and they are editable at runtime
 * (Price Sheet → Cost Basis) for accounts on non-standard buy rates. Overrides
 * persist locally; when a real backend exists this module is the seam to swap.
 */
export interface CostBasis {
  /** Blended interchange passed through, % of card volume. */
  interchangePct: number
  /** Card-brand dues & assessments, % of card volume. */
  duesAssessmentsPct: number
  /** Per-authorization network access fee (Visa NABU / Mastercard AANF). */
  networkPerAuth: number
  /** What the account costs USCS per month to carry (gateway, support, sponsorship). */
  platformMonthlyCost: number
}

export const DEFAULT_COST_BASIS: CostBasis = {
  interchangePct: 1.61,
  duesAssessmentsPct: 0.14,
  networkPerAuth: 0.0195,
  platformMonthlyCost: 0,
}

export const COST_BASIS_FIELDS: Array<{
  key: keyof CostBasis
  label: string
  hint: string
  unit: '%' | '$'
}> = [
  {
    key: 'interchangePct',
    label: 'Blended interchange',
    hint: 'Interchange paid to issuing banks, as a % of card volume. Non-negotiable — set by the card brands.',
    unit: '%',
  },
  {
    key: 'duesAssessmentsPct',
    label: 'Dues & assessments',
    hint: 'Card-brand dues and assessments, % of card volume. Runs 0.13%–0.15% industry-wide.',
    unit: '%',
  },
  {
    key: 'networkPerAuth',
    label: 'Network per-auth fee',
    hint: 'Per-authorization network access fee — Visa NABU / Mastercard AANF equivalents.',
    unit: '$',
  },
  {
    key: 'platformMonthlyCost',
    label: 'Platform cost / month',
    hint: 'What the account costs USCS monthly to carry. Used for margin only — never billed to the merchant.',
    unit: '$',
  },
]

/** Total pass-through cost of a month of card volume. */
export function hardCost(
  basis: CostBasis,
  cardVolume: number,
  cardTxns: number,
): number {
  return (
    cardVolume * ((basis.interchangePct + basis.duesAssessmentsPct) / 100) +
    cardTxns * basis.networkPerAuth
  )
}

/** Combined pass-through rate as a percentage, for display. */
export function passThroughPct(basis: CostBasis): number {
  return basis.interchangePct + basis.duesAssessmentsPct
}

const STORAGE_KEY = 'uscs.costBasis.v1'

export function loadCostBasis(): CostBasis {
  if (typeof window === 'undefined') return DEFAULT_COST_BASIS
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_COST_BASIS
    const parsed = JSON.parse(raw) as Partial<CostBasis>
    return { ...DEFAULT_COST_BASIS, ...parsed }
  } catch {
    return DEFAULT_COST_BASIS
  }
}

export function persistCostBasis(basis: CostBasis): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(basis))
  } catch {
    // Non-fatal: the session keeps the in-memory override.
  }
}
