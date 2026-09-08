import type { FamilyMapping, ProcessorFamily } from './types'

/**
 * Processors we can recognise but have not yet mapped.
 *
 * Naming a family is safe — the logo is on the page. Claiming to know what
 * that processor means by "sales", "processed" or "deposits" is not, and a
 * wrong guess silently changes every rate the app reports. So these carry
 * identifiers only: no preferred labels, `verified: false`, and the resolver
 * routes them straight to agent review.
 *
 * To promote one, get the processor's statement guide or a real statement,
 * fill in the labels, record the source, and set verified.
 */
function unverified(
  family: ProcessorFamily,
  displayName: string,
  identifiers: RegExp[],
): FamilyMapping {
  return {
    family,
    displayName,
    verified: false,
    identifiers,
    preferredVolumeLabels: [],
    secondaryVolumeLabels: [],
    excludedVolumeLabels: [],
    feeLabels: [],
    netProcessedLabels: [],
    fundedLabels: [],
    glossary: {},
    notes:
      'Recognised but not yet mapped. Supply a statement or this processor’s statement guide and the volume fields can be defined; until then the agent confirms the figures.',
  }
}

export const TSYS = unverified('tsys', 'TSYS', [
  /\btsys\b/i,
  /\btotal\s+system\s+services\b/i,
])

export const GLOBAL_PAYMENTS = unverified('globalPayments', 'Global Payments', [
  /\bglobal\s+payments\b/i,
])

export const ELAVON = unverified('elavon', 'Elavon', [/\belavon\b/i])

export const WORLDPAY = unverified('worldpay', 'Worldpay', [
  /\bworldpay\b/i,
  /\bvantiv\b/i,
])

export const TOAST = unverified('toast', 'Toast', [
  /\btoast\s+(pos|payments|inc)\b/i,
])

export const PAYPAL = unverified('paypal', 'PayPal', [
  /\bpaypal\b/i,
  /\bbraintree\b/i,
])

export const STRIPE = unverified('stripe', 'Stripe', [/\bstripe\b/i])

export const CLOVER = unverified('clover', 'Clover', [/\bclover\b/i])

export const NORTH_AMERICAN_BANCARD = unverified(
  'northAmericanBancard',
  'North American Bancard',
  [/\bnorth\s+american\s+bancard\b/i, /\bNAB\b/, /\bpayanywhere\b/i],
)

export const UNVERIFIED_FAMILIES: FamilyMapping[] = [
  TSYS,
  GLOBAL_PAYMENTS,
  ELAVON,
  WORLDPAY,
  TOAST,
  PAYPAL,
  STRIPE,
  CLOVER,
  NORTH_AMERICAN_BANCARD,
]
