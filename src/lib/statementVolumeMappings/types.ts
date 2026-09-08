/**
 * Processor-by-processor dictionary of what a statement's money fields mean.
 *
 * The same words mean different things to different processors. "Amount
 * Processed" is pre-fee on one statement and post-fee on another; "Total
 * Deposits" is the month's sales volume to Heartland and a bank figure
 * elsewhere. A keyword rule that ignores who wrote the statement will pick the
 * wrong number, understate volume, and inflate the effective rate.
 *
 * So every family gets an explicit mapping, and a mapping is only trusted when
 * it came from that processor's own documentation or a real statement. An
 * unverified family is not guessed at — it asks the agent to confirm.
 */

export type ProcessorFamily =
  | 'fiserv'
  | 'chase'
  | 'heartland'
  | 'square'
  | 'quickbooks'
  | 'tsys'
  | 'globalPayments'
  | 'elavon'
  | 'worldpay'
  | 'toast'
  | 'paypal'
  | 'stripe'
  | 'clover'
  | 'northAmericanBancard'
  | 'generic'

export interface VolumeLabel {
  /** Matches the field label as printed. */
  label: RegExp
  /** The statement's own name for it, shown back to the agent. */
  name: string
  /**
   * Only accept the field inside this section. Chase in particular reuses
   * "Sales" in places that mean different things.
   */
  section?: RegExp
}

export type ExcludedLabel = VolumeLabel & { because: string }

export interface FamilyMapping {
  family: ProcessorFamily
  displayName: string
  /**
   * True only where the mapping is backed by the processor's own statement
   * guide or a real statement. Never set this on a guess — an unverified
   * family routes to agent review instead of producing a number.
   */
  verified: boolean
  /** Where the mapping came from, so it can be re-checked. */
  source?: string
  identifiers: RegExp[]
  preferredVolumeLabels: VolumeLabel[]
  secondaryVolumeLabels: VolumeLabel[]
  excludedVolumeLabels: ExcludedLabel[]
  feeLabels: VolumeLabel[]
  /** Where the statement states its transaction count, when it does. */
  transactionCountLabels: VolumeLabel[]
  /** The figure left after the statement's own deductions. */
  netProcessedLabels: VolumeLabel[]
  /** What actually reached the bank. */
  fundedLabels: VolumeLabel[]
  /** What this processor means by each ambiguous term. */
  glossary: Record<string, string>
  notes?: string
}

/**
 * Concepts kept apart on purpose. A missing field stays null — one concept is
 * never substituted for another just because the preferred field is absent.
 */
export interface NormalizedFinancials {
  grossCardVolume: number | null
  netCardSales: number | null
  submittedVolume: number | null
  processingFees: number | null
  interchangeCost: number | null
  networkFees: number | null
  processorFees: number | null
  netProcessedAmount: number | null
  fundedAmount: number | null
}

export const EMPTY_FINANCIALS: NormalizedFinancials = {
  grossCardVolume: null,
  netCardSales: null,
  submittedVolume: null,
  processingFees: null,
  interchangeCost: null,
  networkFees: null,
  processorFees: null,
  netProcessedAmount: null,
  fundedAmount: null,
}

export type VolumeConfidence = 'high' | 'medium' | 'review-required'

export interface FieldReading {
  name: string
  amount: number
}

export interface Reconciliation {
  submitted: number
  fees: number
  processed: number
  /** How far the arithmetic is out, in dollars. */
  delta: number
  holds: boolean
}

export interface VolumeResolution {
  family: ProcessorFamily
  familyName: string
  familyVerified: boolean
  /** The denominator for every rate in the app. Null means review required. */
  processingVolume: number | null
  /** The statement's own name for where that number came from. */
  source: string | null
  /** Transaction count, when the statement states one outright. */
  transactionCount: number | null
  /** The statement's own name for the count field. */
  transactionCountSource: string | null
  confidence: VolumeConfidence
  /** Set when submitted − fees = processed held true. */
  reconciliation: Reconciliation | null
  /** Fields that look like volume but were deliberately passed over. */
  excluded: Array<{ name: string; amount: number; because: string }>
  /** Why the agent has to choose, when they do. */
  reviewReason: string | null
  financials: NormalizedFinancials
}
