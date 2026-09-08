import { num, signedNum } from './format'
import { hardCost, passThroughPct, type CostBasis } from './costBasis'

/** Card-brand cap on surcharge-style dual-pricing spreads. */
export const DUAL_PRICING_CAP = 3

export type OfferType = 'ic' | 'dual'

export interface StatementInput {
  /** Card-only monthly volume — ACH/check volume is excluded upstream. */
  volume: string
  /** Card-only fees the current processor charged for the month. */
  fees: string
  /** Card transaction count for the month. */
  txns: string
  /**
   * Interchange and network fees the merchant paid, when the statement
   * itemised them. These are pass-through: they do not change when the
   * processor changes, so they are held constant on both sides of the
   * comparison rather than counted as savings.
   */
  cardCost?: string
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
  txns: number
  currentCost: number
  uscsCost: number
  /**
   * The saving as quoted, floored at zero — the merchant document never shows
   * a negative saving.
   */
  savings: number
  /**
   * What the offer actually does to the merchant's monthly cost, unclamped.
   * Negative means the offer is more expensive than what they pay today, which
   * the agent has to see even though the merchant copy will not show it.
   */
  netChange: number
  currentRate: number
  uscsRate: number
  lowerCostPct: number
  annualSavings: number
  threeYearSavings: number
  fiveYearSavings: number
  dualPctOverCap: boolean

  /** What the card volume costs USCS before margin. */
  hardCost: number
  /** USCS gross profit on the deal, per month. */
  margin: number
  /** Margin as a % of card volume — the basis points we actually keep. */
  marginPct: number
  /** True when the offer prices at or below what the account costs us. */
  belowCost: boolean
  /** True once the rep has entered enough to quote. */
  hasOffer: boolean

  /**
   * Pass-through card cost held constant on both sides. Taken from the
   * statement when it disclosed interchange, otherwise estimated.
   */
  cardCost: number
  /** True when cardCost came from the statement rather than an estimate. */
  cardCostStated: boolean
  /** What the current processor charges on top of card cost. */
  currentProcessorCost: number
  /** What USCS would charge on top of the same card cost. */
  uscsProcessorCost: number
  /** The real saving: the difference in processor cost, nothing else. */
  processorSavings: number
  /** Current processor cost as a percentage of volume. */
  currentMarkupPct: number
  /** USCS processor cost as a percentage of volume. */
  uscsMarkupPct: number
}

/**
 * Prices the offer against the merchant's current card-only cost.
 *
 * Interchange+ bills pass-through at cost and adds the markup, so the merchant
 * pays hard cost + margin. Dual pricing moves the processing cost to the
 * cardholder, so the merchant pays only the monthly and equipment fees.
 */
export function calcProposal(
  statement: StatementInput,
  offer: OfferInput,
  basis: CostBasis,
): ProposalTotals {
  const volume = num(statement.volume)
  // Fees can be a net credit on a month of heavy adjustments, so the sign has
  // to survive being round-tripped through the text field.
  const currentCost = signedNum(statement.fees)
  const txns = num(statement.txns)

  // Interchange and network fees are set by the card brands. They are the same
  // whoever processes the account, so they are held constant on both sides —
  // presenting them as a USCS saving would be claiming we control Visa's
  // pricing. When the statement itemised them we use its figures; otherwise we
  // fall back to the house cost basis and say so.
  const statedCardCost = statement.cardCost ? num(statement.cardCost) : 0
  const cardCostStated = statedCardCost > 0
  const cardCost = cardCostStated ? statedCardCost : hardCost(basis, volume, txns)

  const monthly = num(offer.monthly)
  const equipment = num(offer.equipment)

  // What the current processor keeps: everything the merchant paid that was
  // not pass-through.
  const currentProcessorCost = Math.max(0, currentCost - cardCost)

  let uscsProcessorCost: number
  let uscsCost: number
  let revenue: number

  if (offer.type === 'dual') {
    // Dual pricing moves processing cost to the cardholder; the merchant is
    // left with the monthly and equipment fees.
    uscsProcessorCost = monthly + equipment
    uscsCost = monthly + equipment
    revenue = volume * (num(offer.dualPct) / 100) + monthly + equipment
  } else {
    const markupRevenue =
      volume * (num(offer.markup) / 100) + txns * num(offer.item)
    uscsProcessorCost = markupRevenue + monthly + equipment
    uscsCost = cardCost + uscsProcessorCost
    revenue = markupRevenue + monthly + equipment
  }

  const margin =
    revenue - basis.platformMonthlyCost - (offer.type === 'dual' ? cardCost : 0)

  // Under interchange-plus the whole saving is the difference in processor
  // cost, because card cost is identical on both sides.
  const processorSavings = Math.max(0, currentProcessorCost - uscsProcessorCost)
  const netChange = currentCost - uscsCost
  const savings = Math.max(0, netChange)

  const hasOffer =
    offer.type === 'dual'
      ? offer.monthly.trim() !== ''
      : offer.markup.trim() !== '' || offer.item.trim() !== ''

  return {
    volume,
    txns,
    currentCost,
    uscsCost,
    savings,
    netChange,
    currentRate: volume ? (currentCost / volume) * 100 : 0,
    uscsRate: volume ? (uscsCost / volume) * 100 : 0,
    lowerCostPct: currentCost ? (savings / currentCost) * 100 : 0,
    annualSavings: savings * 12,
    threeYearSavings: savings * 36,
    fiveYearSavings: savings * 60,
    dualPctOverCap:
      offer.type === 'dual' && num(offer.dualPct) > DUAL_PRICING_CAP + 0.0001,
    hardCost: cardCost,
    margin,
    marginPct: volume ? (margin / volume) * 100 : 0,
    belowCost: hasOffer && volume > 0 && margin <= 0,
    hasOffer,
    cardCost,
    cardCostStated,
    currentProcessorCost,
    uscsProcessorCost,
    processorSavings,
    currentMarkupPct: volume ? (currentProcessorCost / volume) * 100 : 0,
    uscsMarkupPct: volume ? (uscsProcessorCost / volume) * 100 : 0,
  }
}

/**
 * The cheapest the account can be quoted without losing money — pass-through
 * plus platform cost, expressed as an effective rate.
 */
export function floorRate(
  basis: CostBasis,
  volume: number,
  txns: number,
): number {
  if (!volume) return passThroughPct(basis)
  return ((hardCost(basis, volume, txns) + basis.platformMonthlyCost) / volume) * 100
}

/** Sell rates start blank — the rep quotes each account deliberately. */
export const EMPTY_OFFER: OfferInput = {
  type: 'ic',
  markup: '',
  item: '',
  monthly: '',
  equipment: '',
  dualPct: '',
}

/**
 * Card-mix split observed on typical retail statements (Visa-heavy). Only used
 * to seed the comparison worksheet when a parsed statement gives no real mix.
 */
export const CARD_MIX = {
  visa: 0.7487,
  mc: 0.144,
  disc: 0.0525,
  amex: 0.0548,
} as const
