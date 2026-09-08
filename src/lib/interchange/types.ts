/**
 * Interchange vocabulary.
 *
 * Interchange is the fee the card networks set and pay to the issuing bank. It
 * is identical for every processor, so it is never a source of savings on an
 * interchange-plus proposal — only the processor's markup on top of it is.
 * This module exists to describe interchange precisely enough that an agent can
 * explain where a merchant's cost actually comes from.
 */

export type CardBrand = 'visa' | 'mastercard' | 'discover' | 'amex'

export const CARD_BRAND_LABELS: Record<CardBrand, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  discover: 'Discover',
  amex: 'American Express',
}

/** Normalized card type / interchange program family. */
export type CardType =
  | 'regulated-debit'
  | 'debit'
  | 'prepaid'
  | 'consumer-credit'
  | 'rewards'
  | 'signature'
  | 'preferred'
  | 'infinite'
  | 'world'
  | 'world-elite'
  | 'commercial'
  | 'business'
  | 'corporate'
  | 'purchasing'
  | 'government'
  | 'international'
  | 'other'
  | 'unknown'

export const CARD_TYPE_LABELS: Record<CardType, string> = {
  'regulated-debit': 'Regulated Debit',
  debit: 'Non-Regulated Debit',
  prepaid: 'Prepaid',
  'consumer-credit': 'Consumer Credit',
  rewards: 'Rewards',
  signature: 'Signature',
  preferred: 'Signature Preferred',
  infinite: 'Infinite',
  world: 'World',
  'world-elite': 'World Elite',
  commercial: 'Commercial',
  business: 'Business',
  corporate: 'Corporate',
  purchasing: 'Purchasing',
  government: 'Government',
  international: 'International',
  other: 'Other',
  unknown: 'Unclassified',
}

/**
 * Broad buckets used for the card-type analysis. Two merchants running the
 * same volume can pay very different interchange purely because of this mix.
 */
export type CardTypeGroup =
  | 'debit'
  | 'consumer-credit'
  | 'rewards-premium'
  | 'commercial'
  | 'international'
  | 'other'

export const CARD_TYPE_GROUP_LABELS: Record<CardTypeGroup, string> = {
  debit: 'Debit',
  'consumer-credit': 'Standard Consumer Credit',
  'rewards-premium': 'Rewards / Premium Credit',
  commercial: 'Business / Commercial',
  international: 'International',
  other: 'Other',
}

export function cardTypeGroup(type: CardType): CardTypeGroup {
  switch (type) {
    case 'regulated-debit':
    case 'debit':
    case 'prepaid':
      return 'debit'
    case 'consumer-credit':
      return 'consumer-credit'
    case 'rewards':
    case 'signature':
    case 'preferred':
    case 'infinite':
    case 'world':
    case 'world-elite':
      return 'rewards-premium'
    case 'commercial':
    case 'business':
    case 'corporate':
    case 'purchasing':
    case 'government':
      return 'commercial'
    case 'international':
      return 'international'
    default:
      return 'other'
  }
}

/** How the transaction reached the network. */
export type ProcessingMethod =
  | 'card-present'
  | 'emv'
  | 'contactless'
  | 'swiped'
  | 'keyed'
  | 'card-not-present'
  | 'ecommerce'
  | 'recurring'
  | 'moto'
  | 'manual'
  | 'tokenized'
  | 'debit-pin'
  | 'debit-signature'
  | 'unknown'

export const PROCESSING_METHOD_LABELS: Record<ProcessingMethod, string> = {
  'card-present': 'Card Present',
  emv: 'EMV',
  contactless: 'Contactless',
  swiped: 'Swiped',
  keyed: 'Keyed',
  'card-not-present': 'Card Not Present',
  ecommerce: 'Ecommerce',
  recurring: 'Recurring',
  moto: 'MOTO',
  manual: 'Manual Entry',
  tokenized: 'Tokenized',
  'debit-pin': 'Debit PIN',
  'debit-signature': 'Debit Signature',
  unknown: 'Not stated',
}

/** Card-present and card-not-present rollup, for the acceptance summary. */
export type Acceptance = 'card-present' | 'card-not-present' | 'unknown'

export function acceptanceOf(method: ProcessingMethod): Acceptance {
  switch (method) {
    case 'card-present':
    case 'emv':
    case 'contactless':
    case 'swiped':
    case 'debit-pin':
    case 'debit-signature':
      return 'card-present'
    case 'card-not-present':
    case 'ecommerce':
    case 'recurring':
    case 'moto':
    case 'keyed':
    case 'manual':
      return 'card-not-present'
    default:
      return 'unknown'
  }
}

/**
 * A published interchange program.
 *
 * `reference` rates exist only so an agent has a sanity check when a statement
 * omits the rate. Networks revise these every April and October, so a
 * statement-supplied rate ALWAYS takes priority — see `resolveRate`.
 */
export interface InterchangeProgram {
  /** Canonical name, as the brand publishes it. */
  name: string
  brand: CardBrand
  /** Descriptions seen on real statements, matched case-insensitively. */
  aliases: RegExp[]
  cardType: CardType
  funding: 'credit' | 'debit' | 'prepaid' | 'unknown'
  issuer: 'consumer' | 'commercial' | 'unknown'
  /** Only set where the program name genuinely implies the environment. */
  method?: ProcessingMethod
  reference?: {
    pct: number
    perItem: number
    /** When this reference figure was published. */
    asOf: string
  }
  notes?: string
}

/** Where a value on a ledger row came from. */
export type Provenance = 'stated' | 'mapped' | 'derived' | 'unknown'

/** One interchange line, normalized but never losing the original wording. */
export interface InterchangeRow {
  id: string
  brand: CardBrand
  /** Verbatim, exactly as the processor printed it. */
  originalDescription: string
  /** Matched program name, when one was recognised. */
  programName: string | null
  cardType: CardType
  method: ProcessingMethod
  transactions: number | null
  volume: number | null
  /**
   * The percentage the statement itself prints, e.g. 1.51 for 1.51%. Null when
   * the statement gives only count, volume and fee — which is common, and is
   * never a licence to invent one.
   */
  ratePct: number | null
  perItem: number | null
  /** What the statement says this line cost. */
  interchangeCost: number | null
  /**
   * Cost divided by volume. This is a DERIVED figure, not the official
   * interchange rate, and must always be labelled as such wherever it is
   * shown — a published rate and an arithmetic average are different claims.
   */
  derivedRatePct: number | null
  /** Alias of derivedRatePct, kept for the ledger rollups. */
  effectiveRate: number | null
  /** Statement page the row was read from, when known. */
  page: number | null
  rateProvenance: Provenance
  typeProvenance: Provenance
  methodProvenance: Provenance
  confidence: 'high' | 'medium' | 'low'
}
