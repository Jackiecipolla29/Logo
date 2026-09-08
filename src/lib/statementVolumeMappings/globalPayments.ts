import type { FamilyMapping } from './types'

/**
 * Global Payments.
 *
 * Volume is card sales before the processor's fees come out. The figures to
 * avoid are the ones that already net those fees off: "Net Deposit" is what
 * reached the bank, and "Total Amount Owing" and the "Billing Summary" total
 * are cost figures, not sales.
 *
 * Bare "Sales" is anchored to the start of a line, because "Daily Sales" and
 * "Net Deposit" both sit nearby and mean different things.
 */
export const GLOBAL_PAYMENTS: FamilyMapping = {
  family: 'globalPayments',
  displayName: 'Global Payments',
  verified: true,
  source: 'USCS-supplied Global Payments statement field mapping.',
  identifiers: [
    /\bglobal\s+payments\b/i,
    /\btotal\s+amount\s+owing\b/i,
    /\binterchange\s+downgrade\s+fees?\b/i,
    /\bdial\s+authorization\s+fee\b/i,
  ],
  preferredVolumeLabels: [
    { label: /\btotal\s+sales\b/i, name: 'Total Sales' },
    { label: /\bsales\s+volume\b/i, name: 'Sales Volume' },
    { label: /\bcard\s+type\s+sales\b/i, name: 'Card Type Sales' },
    // Anchored so it cannot pick up "Daily Sales" or "Net Deposit".
    { label: /^sales\b/i, name: 'Sales' },
  ],
  secondaryVolumeLabels: [
    { label: /\bdaily\s+sales\b/i, name: 'Daily Sales' },
    { label: /^deposits\b/i, name: 'Deposits' },
  ],
  excludedVolumeLabels: [
    {
      label: /\bnet\s+deposit\b/i,
      name: 'Net Deposit',
      because:
        'What reached the bank after the processor’s fees — not gross card sales.',
    },
    {
      label: /\btotal\s+amount\s+owing\b/i,
      name: 'Total Amount Owing',
      because: 'A cost figure, not sales.',
    },
    {
      label: /\bbilling\s+summary\b/i,
      name: 'Billing Summary',
      because:
        'The billing summary totals what the merchant was charged, not what they sold.',
    },
  ],
  feeLabels: [
    { label: /\btotal\s+fees?\b/i, name: 'Total Fees' },
    { label: /\btotal\s+amount\s+owing\b/i, name: 'Total Amount Owing' },
  ],
  categoryFeeLabels: [
    { label: /\bdiscount\s+fees?\b/i, name: 'Discount Fees' },
    { label: /\bservice\s+costs?\b/i, name: 'Service Costs' },
    { label: /^fees\b/i, name: 'Fees' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [],
  transactionCountLabels: [],
  netProcessedLabels: [],
  fundedLabels: [{ label: /\bnet\s+deposit\b/i, name: 'Net Deposit' }],
  glossary: {
    sales: 'Card sales before processor fees — the processing volume.',
    'card type sales': 'Sales broken out by card brand; the sum is volume.',
    'net deposit': 'Funding after fees.',
    'total amount owing': 'What the merchant owes, not what they sold.',
    'billing summary': 'The section totalling the processor’s charges.',
    'interchange downgrade fees':
      'The extra interchange incurred when a transaction fails to qualify. Pass-through cost, not processor margin.',
    idf: 'Interchange Downgrade Fees.',
    'transaction processing': 'Per-transaction processing charges.',
    'service costs': 'Recurring service charges.',
  },
}
