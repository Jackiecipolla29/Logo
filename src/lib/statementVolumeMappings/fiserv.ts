import type { FamilyMapping } from './types'

/**
 * Fiserv / First Data.
 *
 * The trap: "Amount Processed" reads like volume but is what remains after the
 * statement's deductions. On the USCS sample, $20,018.67 was submitted,
 * $1,233.75 in fees came out, and $18,784.92 was "processed". Dividing fees by
 * the processed figure overstates the effective rate — 6.57% instead of 6.16%.
 */
export const FISERV: FamilyMapping = {
  family: 'fiserv',
  displayName: 'Fiserv / First Data',
  verified: true,
  source: 'Fiserv merchant support terms glossary, plus a USCS-supplied statement.',
  platformMarkers: [/\bamount\s+submitted\b/i, /\bamount\s+processed\b/i],
  identifiers: [
    /\bfiserv\b/i,
    /\bfirst\s*data\b/i,
    /\bamount\s+submitted\b/i,
    /\bsubmitted\s+transactions?\b/i,
  ],
  preferredVolumeLabels: [
    { label: /\btotal\s+amount\s+submitted\b/i, name: 'Total Amount Submitted' },
    { label: /\bamount\s+submitted\b/i, name: 'Amount Submitted' },
    { label: /\bsubmitted\s+transactions?\b/i, name: 'Submitted Transactions' },
  ],
  secondaryVolumeLabels: [
    // Only where the statement's own section confirms it is card sales.
    {
      label: /\bsales\s+volume\b/i,
      name: 'Sales Volume',
      section: /\b(card|sales|summary)\b/i,
    },
  ],
  excludedVolumeLabels: [
    {
      label: /\btotal\s+amount\s+processed\b/i,
      name: 'Total Amount Processed',
      because:
        'On a Fiserv statement this is what remains after fees and adjustments, not the sales submitted.',
    },
    {
      label: /\bamount\s+processed\b/i,
      name: 'Amount Processed',
      because:
        'Fiserv reports this after applicable deductions. Amount Submitted is the sales the merchant actually put through.',
    },
    {
      label: /\bamounts?\s+funded\b/i,
      name: 'Amount Funded',
      because: 'Funding is what reached the bank, after fees.',
    },
    {
      label: /\bnet\s+total\b/i,
      name: 'Net Total',
      because: 'Net of fees.',
    },
  ],
  feeLabels: [
    { label: /\btotal\s+fees?\s*(charged)?\b/i, name: 'Total Fees' },
    { label: /\bfees?\s+charged\b/i, name: 'Fees Charged' },
    { label: /^fees\b/i, name: 'Fees' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [],
  transactionCountLabels: [],
  netProcessedLabels: [
    { label: /\btotal\s+amount\s+processed\b/i, name: 'Total Amount Processed' },
    { label: /\bamount\s+processed\b/i, name: 'Amount Processed' },
  ],
  fundedLabels: [{ label: /\bamounts?\s+funded\b/i, name: 'Amount Funded' }],
  glossary: {
    submitted: 'Card sales the merchant submitted for processing, before fees.',
    processed: 'What remains after the statement’s deductions — NOT volume.',
    funding: 'The amount deposited to the bank, after fees.',
    'net total': 'Net of fees; not a volume figure.',
  },
}
