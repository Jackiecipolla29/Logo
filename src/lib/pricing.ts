import { num } from './format'

/** Visa NABU / MC AANF-style network access fees, per authorization. */
export const NETWORK_PER_ITEM = 0.0195

/**
 * Pass-through estimate = blended interchange (1.61%) + network dues &
 * assessments (0.14%). Quick estimate only; the Detailed Comparison page
 * computes fees exactly, line by line.
 */
export const PASS_THROUGH_PCT = 1.75

/** Card-brand cap on surcharge-style dual-pricing spreads. */
export const DUAL_PRICING_CAP = 3

export type OfferType = 'ic' | 'dual'

export interface StatementInput {
  /** Monthly card volume. */
  volume: string
  /** Total fees the current processor charged for the month. */
  fees: string
  /** Transaction (item) count for the month. */
  txns: string
}

export interface OfferInput {
  type: OfferType
  markup: string
  item: string
  monthly: string
  equipment: string
  dualPct: string
}

export interface ProposalTotals {
  volume: number
  currentCost: number
  uscsCost: number
  savings: number
  currentRate: number
  uscsRate: number
  lowerCostPct: number
  annualSavings: number
  threeYearSavings: number
  fiveYearSavings: number
  dualPctOverCap: boolean
}

/** The mockup's `calc()`, as a pure function. */
export function calcProposal(
  statement: StatementInput,
  offer: OfferInput,
): ProposalTotals {
  const volume = num(statement.volume)
  const currentCost = num(statement.fees)
  const txns = num(statement.txns)

  let uscsCost: number
  if (offer.type === 'dual') {
    uscsCost = num(offer.monthly) + num(offer.equipment)
  } else {
    const passThrough =
      volume * (PASS_THROUGH_PCT / 100) + txns * NETWORK_PER_ITEM
    uscsCost =
      passThrough +
      volume * (num(offer.markup) / 100) +
      txns * num(offer.item) +
      num(offer.monthly) +
      num(offer.equipment)
  }

  const savings = Math.max(0, currentCost - uscsCost)

  return {
    volume,
    currentCost,
    uscsCost,
    savings,
    currentRate: volume ? (currentCost / volume) * 100 : 0,
    uscsRate: volume ? (uscsCost / volume) * 100 : 0,
    lowerCostPct: currentCost ? (savings / currentCost) * 100 : 0,
    annualSavings: savings * 12,
    threeYearSavings: savings * 36,
    fiveYearSavings: savings * 60,
    dualPctOverCap:
      offer.type === 'dual' && num(offer.dualPct) > DUAL_PRICING_CAP + 0.0001,
  }
}

/** Field defaults per pricing model — applied when the rep switches models. */
export const OFFER_DEFAULTS: Record<
  OfferType,
  Pick<OfferInput, 'markup' | 'item' | 'monthly' | 'equipment'>
> = {
  ic: { markup: '0.25', item: '0.07', monthly: '9.95', equipment: '0' },
  dual: { markup: '0.00', item: '0.00', monthly: '59.00', equipment: '0' },
}

/**
 * Card-mix split observed on typical retail statements (Visa-heavy). Used to
 * seed the comparison worksheet from the proposal's single volume figure.
 */
export const CARD_MIX = {
  visa: 0.7487,
  mc: 0.144,
  disc: 0.0525,
  amex: 0.0548,
} as const
