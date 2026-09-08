import type { InterchangeRow } from '../interchange'
import type { VolumeResolution } from '../statementVolumeMappings'

/** Which bucket a fee falls into for the purposes of a card-processing quote. */
export type FeeCategory = 'card' | 'noncard' | 'account'

/**
 * What a fee actually is, for the interchange-versus-markup breakdown.
 *
 * The distinction the whole comparison rests on: `interchange` and `network`
 * are card costs — set by the brands, identical for every processor, and
 * therefore never a source of savings. Everything from `markup` down is the
 * processor's own pricing, which is the only part a USCS proposal can change.
 */
export type CostBucket =
  | 'interchange'
  | 'network'
  | 'markup'
  | 'transaction'
  | 'monthly'
  | 'other-processing'
  | 'noncard'
  | 'excluded'

export const COST_BUCKET_LABELS: Record<CostBucket, string> = {
  interchange: 'Interchange',
  network: 'Card brand / network fees',
  markup: 'Processor markup',
  transaction: 'Transaction markup',
  monthly: 'Monthly processing fees',
  'other-processing': 'Other processing fees',
  noncard: 'ACH / check',
  excluded: 'Not a processing cost',
}

/** Buckets that make up what the merchant pays to accept cards. */
export const CARD_COST_BUCKETS: CostBucket[] = ['interchange', 'network']
export const PROCESSOR_COST_BUCKETS: CostBucket[] = [
  'markup',
  'transaction',
  'monthly',
  'other-processing',
]

/** How the merchant's current processor prices the account. */
export type PricingModel =
  | 'interchange-plus'
  | 'flat-rate'
  | 'tiered'
  | 'billback'
  | 'enhanced-billback'
  | 'dual-pricing'
  | 'unknown'

export const PRICING_MODEL_LABELS: Record<PricingModel, string> = {
  'interchange-plus': 'Interchange Plus',
  'flat-rate': 'Flat Rate',
  tiered: 'Tiered',
  billback: 'Billback',
  'enhanced-billback': 'Enhanced Billback',
  'dual-pricing': 'Dual Pricing',
  unknown: 'Not determined',
}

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
  /** What kind of cost this is — see CostBucket. */
  bucket: CostBucket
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
  /** Every interchange line the statement itemised, in statement order. */
  interchangeRows?: InterchangeRow[]
  /** False when the processor never disclosed card-level interchange. */
  interchangeDisclosed?: boolean
  /** The pricing model the current processor appears to be using. */
  pricingModel?: PricingModel
  /** Why we concluded that, in one sentence. */
  pricingModelReason?: string
  /** Which field the processing volume came from, and how sure we are. */
  volume?: VolumeResolution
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

  /** Interchange the merchant paid, as stated on the statement. */
  interchange: number
  /** Card brand / network fees — also pass-through. */
  networkFees: number
  /** Interchange + network: the part no processor can change. */
  cardCost: number
  /** The processor's percentage markup. */
  processorMarkup: number
  /** The processor's per-transaction charges. */
  transactionMarkup: number
  /** Recurring processor fees. */
  monthlyFees: number
  /** Processor fees that did not fall into a named bucket. */
  otherProcessing: number
  /** Everything the processor controls — the only part a proposal can beat. */
  processorCost: number
  /** Deductions ignored because they are not a cost of accepting cards. */
  excludedFromCost: number
  /** True when the statement itemised interchange, so the split is reliable. */
  costSplitAvailable: boolean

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
