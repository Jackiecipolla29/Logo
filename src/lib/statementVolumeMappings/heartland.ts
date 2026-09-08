import type { FamilyMapping } from './types'

/**
 * Heartland.
 *
 * Heartland genuinely uses "Total Deposits" as the month's sales volume in its
 * own effective-rate explanation. That is the opposite of what "deposits"
 * means on most other statements, which is exactly why this dictionary exists
 * — the word must never be read using another processor's rules.
 */
export const HEARTLAND: FamilyMapping = {
  family: 'heartland',
  displayName: 'Heartland',
  verified: true,
  source: 'Heartland "How to read a Heartland merchant statement".',
  identifiers: [/\bheartland\b/i],
  preferredVolumeLabels: [
    { label: /\btotal\s+sales\s+volume\b/i, name: 'Total Sales Volume' },
    { label: /\btotal\s+deposits\b/i, name: 'Total Deposits' },
  ],
  secondaryVolumeLabels: [
    { label: /\bsales\s+volume\b/i, name: 'Sales Volume' },
  ],
  excludedVolumeLabels: [
    {
      label: /\bbank\s+deposit\b/i,
      name: 'Bank Deposit',
      because:
        'A bank deposit figure from another section is not the month’s sales volume, even though Heartland’s own "Total Deposits" is.',
    },
  ],
  feeLabels: [
    { label: /\btotal\s+fees?\b/i, name: 'Total Fees' },
    { label: /\btotal\s+(service\s+)?charges?\b/i, name: 'Total Charges' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [],
  transactionCountLabels: [],
  netProcessedLabels: [],
  fundedLabels: [],
  glossary: {
    'total deposits':
      'Heartland uses this as the month’s sales volume — not a bank figure.',
    'sales volume': 'Card sales for the period.',
  },
}
