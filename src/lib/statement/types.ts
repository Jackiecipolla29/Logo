/** Which bucket a fee falls into for the purposes of a card-processing quote. */
export type FeeCategory = 'card' | 'noncard' | 'account'

export type Brand =
  | 'visa'
  | 'mastercard'
  | 'discover'
  | 'amex'
  | 'other'
  | 'check'
  | 'ach'

/** Brands that are card processing and therefore in scope for a USCS quote. */
export const CARD_BRANDS: Brand[] = [
  'visa',
  'mastercard',
  'discover',
  'amex',
  'other',
]

export interface VolumeLine {
  id: string
  /** Label as it appears on the statement, e.g. "Visa Credit". */
  label: string
  brand: Brand
  count: number
  amount: number
  /** False for check / ACH / eCheck deposits. */
  isCard: boolean
}

export interface FeeLine {
  id: string
  label: string
  /** Item count the fee was assessed on, when the statement states one. */
  count: number | null
  /** Volume the fee was applied to, when the statement states one. */
  baseAmount: number | null
  /** Positive = charged to the merchant. Negative = credit. */
  amount: number
  category: FeeCategory
  /** Plain-language reason for the classification, shown to the rep. */
  reason: string
  /** True for credits and adjustments that will not recur next month. */
  oneTime: boolean
}

export interface ParsedStatement {
  /** Human name of the format we matched, e.g. "QuickBooks Payments". */
  processor: string
  merchantName?: string
  accountNumber?: string
  period?: string
  /** Every deposit type on the statement, card and non-card. */
  volumes: VolumeLine[]
  fees: FeeLine[]
  /** Gross processed volume the statement itself reports, when stated. */
  statedGrossVolume?: number
  /** Total fees the statement itself reports, when stated. */
  statedTotalFees?: number
  /** Anything the rep should eyeball before quoting. */
  warnings: string[]
}

export interface StatementTotals {
  cardVolume: number
  cardTxns: number
  /** Fees attributable to card processing, including account-level fees. */
  cardFees: number
  /** Card fees excluding one-time credits and adjustments. */
  recurringCardFees: number

  nonCardVolume: number
  nonCardTxns: number
  nonCardFees: number

  accountFees: number
  oneTimeAdjustments: number

  grossVolume: number
  totalFees: number

  /** Fees / volume on card only — the rate that matters for a quote. */
  cardEffectiveRate: number
  /** Card effective rate ignoring one-time credits. */
  recurringCardRate: number
  /** Fees / volume across everything, which is what the statement advertises. */
  blendedEffectiveRate: number

  hasNonCard: boolean
}

/** Category overrides the rep has applied, keyed by fee line id. */
export type FeeOverrides = Record<string, FeeCategory>

export function isCredit(line: FeeLine): boolean {
  return line.amount < 0
}
