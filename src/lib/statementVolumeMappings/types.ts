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
  /**
   * The statement's own grand total of fees, and nothing else. It is read for
   * reconciliation and then hidden from the fee classifier, so a summary line
   * cannot be counted again on top of the itemised fees beneath it.
   */
  feeLabels: VolumeLabel[]
  /**
   * Category subtotals — "Processing Fees", "Discount Fees", "Card Fees". Used
   * to reconcile a statement that prints no grand total, never consumed: each
   * one still has to reach the classifier on its own so interchange, markup and
   * other processing costs stay in separate buckets.
   */
  categoryFeeLabels?: VolumeLabel[]
  /** Where the statement states its transaction count, when it does. */
  transactionCountLabels: VolumeLabel[]
  /** The figure left after the statement's own deductions. */
  netProcessedLabels: VolumeLabel[]
  /** What actually reached the bank. */
  fundedLabels: VolumeLabel[]
  /**
   * Labels that look like fees but are not the cost of processing a card.
   * Toast's "Other Withholdings" is the clearest case: it can carry lending
   * repayments, delivery charges and marketplace tax.
   */
  excludedFeeLabels: ExcludedLabel[]
  /** Costs the processor bills as pass-through in one line. */
  passThroughFeeLabels: VolumeLabel[]
  /**
   * True when even a clean match must be confirmed by the agent before it
   * reaches a comparison — some families have several statement layouts and
   * the same label means different things across them.
   */
  requiresConfirmation?: boolean
  /** Shown to the agent when confirmation is required. */
  confirmationPrompt?: string
  /**
   * Brands that resell another processor's platform. The brand is detected
   * first, then the underlying layout decides which mapping actually applies.
   */
  delegatesTo?: ProcessorFamily[]
  /** Structural markers that identify this family as the underlying platform. */
  platformMarkers?: RegExp[]
  /** What this processor means by each ambiguous term. */
  glossary: Record<string, string>
  notes?: string
}

/**
 * Concepts kept apart on purpose. A missing field stays null — one concept is
 * never substituted for another just because the preferred field is absent.
 */
export interface NormalizedFinancials {
  /** Interchange and scheme fees billed as one pass-through line. */
  passThroughCosts: number | null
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
  passThroughCosts: null,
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
  /** The candidate pre-fee figure. */
  volume: number
  /**
   * Everything the statement takes off it: processing fees, any pass-through
   * billed separately, and non-processing withholdings. Toast nets lending and
   * delivery charges out too, so fees alone never balances the statement.
   */
  deductions: number
  /** The statement's own post-deduction figure. */
  net: number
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
  /**
   * Every plausible volume figure with the statement's own label, best first.
   * Where a family needs confirmation the agent picks from these rather than
   * retyping a number.
   */
  candidates: Array<{ name: string; amount: number; preferred: boolean }>
  /** True when the agent must confirm before this reaches a comparison. */
  needsConfirmation: boolean
  /** The prompt to put in front of them. */
  confirmationPrompt: string | null
  /** The underlying platform, when a reseller brand was detected. */
  platform: ProcessorFamily | null
  /** Deductions that are not processing costs, with the reason. */
  excludedFees: Array<{ name: string; amount: number; because: string }>
  /**
   * Statement lines already consumed as summary totals. The fee sweep skips
   * them — a "Fees $912.44" summary line read again alongside the itemised
   * fees would double-count the merchant's cost.
   */
  consumedLines: string[]
  financials: NormalizedFinancials
}
