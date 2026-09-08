import type { FamilyMapping } from './types'

/**
 * The fallback when no processor is recognised.
 *
 * Preferred labels here are only the ones that mean the same thing across
 * every family we have checked — "submitted" and "gross" are pre-fee wherever
 * they appear. Anything ambiguous ("processed", "deposits", "net sales") is
 * left to the secondary list, which never yields high confidence on its own.
 */
export const GENERIC: FamilyMapping = {
  family: 'generic',
  displayName: 'Unrecognized processor',
  verified: false,
  identifiers: [],
  preferredVolumeLabels: [
    { label: /\btotal\s+amount\s+submitted\b/i, name: 'Total Amount Submitted' },
    { label: /\bamount\s+submitted\b/i, name: 'Amount Submitted' },
    { label: /\bgross\s+transaction\s+amount\b/i, name: 'Gross Transaction Amount' },
    { label: /\bgross\s+(card\s+)?(sales|volume)\b/i, name: 'Gross Sales' },
    { label: /\btotal\s+payments\s+collected\b/i, name: 'Total Payments Collected' },
  ],
  secondaryVolumeLabels: [
    { label: /\btotal\s+sales\s+volume\b/i, name: 'Total Sales Volume' },
    { label: /\btotal\s+sales\b/i, name: 'Total Sales' },
    { label: /\btotal\s+volume\b/i, name: 'Total Volume' },
    { label: /\btotal\s+deposits\b/i, name: 'Total Deposits' },
    { label: /\bamount\s+processed\b/i, name: 'Amount Processed' },
    { label: /\bnet\s+sales\b/i, name: 'Net Sales' },
  ],
  excludedVolumeLabels: [
    {
      label: /\bnet\s+funding\b/i,
      name: 'Net Funding',
      because: 'Funding is what reached the bank, after deductions.',
    },
    {
      label: /\bnet\s+total\b/i,
      name: 'Net Total',
      because: 'Net of fees and withholdings.',
    },
    {
      label: /\bnet\s+transaction\s+amount\b/i,
      name: 'Net Transaction Amount',
      because: 'Net of fees.',
    },
    {
      label: /\bamount\s+received\b/i,
      name: 'Amount Received',
      because: 'A deposit after deductions.',
    },
    {
      label: /\bamounts?\s+funded\b/i,
      name: 'Amount Funded',
      because: 'Post-fee funding.',
    },
  ],
  feeLabels: [
    { label: /\btotal\s+fees?\s*(charged)?\b/i, name: 'Total Fees Charged' },
    { label: /\bfees?\s+charged\b/i, name: 'Fees Charged' },
    { label: /\btotal\s+deductions?\b/i, name: 'Total Deductions' },
    { label: /\bprocessing\s+fees?\b/i, name: 'Processing Fees' },
    { label: /^fees\b/i, name: 'Fees' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [],
  transactionCountLabels: [],
  netProcessedLabels: [
    { label: /\bamount\s+processed\b/i, name: 'Amount Processed' },
    { label: /\bnet\s+transaction\s+amount\b/i, name: 'Net Transaction Amount' },
    { label: /\bnet\s+total\b/i, name: 'Net Total' },
  ],
  fundedLabels: [
    { label: /\bnet\s+funding\b/i, name: 'Net Funding' },
    { label: /\bamounts?\s+funded\b/i, name: 'Amount Funded' },
  ],
  glossary: {},
}
