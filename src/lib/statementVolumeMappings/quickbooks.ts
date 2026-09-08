import type { FamilyMapping } from './types'

/**
 * QuickBooks Payments (Intuit).
 *
 * The statement leads with a three-figure summary — gross, fees, net — and the
 * gross figure is the volume. "Net Sales" in the activity table is after the
 * day's fees and is not a volume figure.
 */
export const QUICKBOOKS: FamilyMapping = {
  family: 'quickbooks',
  displayName: 'QuickBooks Payments',
  verified: true,
  source: 'A USCS-supplied QuickBooks Payments statement, June 2026.',
  identifiers: [/\bquickbooks\b/i, /\baggregated\s+fee\s+percentage\b/i],
  preferredVolumeLabels: [
    {
      label: /\bgross\s+transaction\s+amount\b/i,
      name: 'Gross Transaction Amount',
    },
  ],
  secondaryVolumeLabels: [
    { label: /\bamount\s+processed\b/i, name: 'Amount Processed' },
  ],
  excludedVolumeLabels: [
    {
      label: /\bnet\s+transaction\s+amount\b/i,
      name: 'Net Transaction Amount',
      because: 'QuickBooks nets the month’s fees out of this figure.',
    },
    {
      label: /\bnet\s+sales\b/i,
      name: 'Net Sales',
      because: 'Net sales in the activity table is after fees charged.',
    },
  ],
  feeLabels: [
    { label: /\btotal\s+fees?\s+charged\b/i, name: 'Total Fees Charged' },
    { label: /\bsum\s+of\s+fees\s+debited\b/i, name: 'Sum of Fees Debited' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [],
  transactionCountLabels: [],
  netProcessedLabels: [
    {
      label: /\bnet\s+transaction\s+amount\b/i,
      name: 'Net Transaction Amount',
    },
  ],
  fundedLabels: [],
  glossary: {
    'gross transaction amount': 'Sales and returns before fees — the volume.',
    'net transaction amount': 'After the month’s fees.',
    'net sales': 'A daily figure after that day’s fees.',
  },
}
