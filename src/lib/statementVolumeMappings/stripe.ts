import type { FamilyMapping } from './types'

/**
 * Stripe.
 *
 * Stripe reports rather than statements: gross, count, fee and net, with an
 * interchange-plus breakdown available where the account is on IC+ pricing.
 * "Net" and "Payout" are both post-fee and neither is volume.
 */
export const STRIPE: FamilyMapping = {
  family: 'stripe',
  displayName: 'Stripe',
  verified: true,
  source: 'USCS-supplied Stripe report field mapping.',
  identifiers: [/\bstripe\b/i, /\bstripe\s+payments\b/i],
  preferredVolumeLabels: [
    { label: /\bgross\s+amount\b/i, name: 'Gross Amount' },
    { label: /^gross\b/i, name: 'Gross' },
  ],
  secondaryVolumeLabels: [],
  excludedVolumeLabels: [
    { label: /\bnet\s+amount\b/i, name: 'Net Amount', because: 'Net of fees.' },
    { label: /^net\b/i, name: 'Net', because: 'Net of fees.' },
    { label: /^payout\b/i, name: 'Payout', because: 'A payout, not sales.' },
    { label: /^balance\b/i, name: 'Balance', because: 'An account balance.' },
  ],
  feeLabels: [
    { label: /\bstripe\s+fees?\b/i, name: 'Stripe Fees' },
    { label: /^fees\b/i, name: 'Fees' },
    { label: /^fee\b/i, name: 'Fee' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [
    { label: /\binterchange\s*\/?\s*discount\s+fee\b/i, name: 'Interchange / Discount Fee' },
    { label: /\binterchange\s+fees?\b/i, name: 'Interchange Fees' },
    { label: /\bcard\s+scheme\s+fee\b/i, name: 'Card Scheme Fee' },
  ],
  transactionCountLabels: [{ label: /^count\b/i, name: 'Count' }],
  netProcessedLabels: [
    { label: /\bnet\s+amount\b/i, name: 'Net Amount' },
    { label: /^net\b/i, name: 'Net' },
  ],
  fundedLabels: [{ label: /^payout\b/i, name: 'Payout' }],
  glossary: {
    gross: 'The charge amount before fees — the volume.',
    net: 'After Stripe’s fees.',
    payout: 'The transfer to the bank.',
    'variable rate': 'The percentage component of Stripe’s IC+ pricing.',
    'fixed rate': 'The per-transaction component.',
  },
}
