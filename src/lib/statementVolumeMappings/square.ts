import type { FamilyMapping } from './types'

/**
 * Square.
 *
 * Square's "Net Total" is explicitly after fees and other withholdings, and a
 * transfer is what was paid out. Neither is processing volume.
 */
export const SQUARE: FamilyMapping = {
  family: 'square',
  displayName: 'Square',
  verified: true,
  source: 'Square support: sales summary and reports definitions.',
  identifiers: [/\bsquare\b/i, /\btotal\s+payments\s+collected\b/i],
  preferredVolumeLabels: [
    {
      label: /\btotal\s+payments\s+collected\b/i,
      name: 'Total Payments Collected',
    },
  ],
  secondaryVolumeLabels: [
    { label: /\bgross\s+sales\b/i, name: 'Gross Sales' },
    { label: /\btotal\s+sales\b/i, name: 'Total Sales' },
    { label: /\bnet\s+sales\b/i, name: 'Net Sales' },
  ],
  excludedVolumeLabels: [
    {
      label: /\bnet\s+total\b/i,
      name: 'Net Total',
      because:
        'Square defines net total after fees and other withholdings.',
    },
    {
      label: /\bamount\s+transferred\b/i,
      name: 'Amount Transferred',
      because: 'A transfer is what was paid out, not what was processed.',
    },
    {
      label: /\btransfer\s+amount\b/i,
      name: 'Transfer Amount',
      because: 'A transfer is what was paid out, not what was processed.',
    },
  ],
  feeLabels: [
    { label: /\b(square\s+)?processing\s+fees?\b/i, name: 'Processing Fees' },
    { label: /\btotal\s+fees?\b/i, name: 'Total Fees' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [],
  transactionCountLabels: [],
  netProcessedLabels: [{ label: /\bnet\s+total\b/i, name: 'Net Total' }],
  fundedLabels: [
    { label: /\bamount\s+transferred\b/i, name: 'Amount Transferred' },
  ],
  glossary: {
    'total payments collected': 'What customers actually paid, before fees.',
    'net total': 'After fees and other withholdings.',
    transfer: 'The payout to the bank.',
  },
}
