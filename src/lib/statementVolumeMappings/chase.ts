import type { FamilyMapping } from './types'

/**
 * Chase Payment Solutions / Paymentech.
 *
 * Chase's batch "Sales" field is sales less returns, which is the right
 * denominator. Its funding figures are money received after adjustments and
 * fees, and must not be used as volume. Section context matters here more than
 * on most statements, because "Sales" appears in several places.
 */
export const CHASE: FamilyMapping = {
  family: 'chase',
  displayName: 'Chase Payment Solutions',
  verified: true,
  source: 'Chase merchant services statement support documentation.',
  identifiers: [
    /\bchase\s+(payment\s+solutions|merchant\s+services|paymentech)\b/i,
    /\bpaymentech\b/i,
    /\bnet\s+funding\b/i,
  ],
  preferredVolumeLabels: [
    {
      label: /\btotal\s+sales\b/i,
      name: 'Total Sales',
      section: /\b(credit\s*card|deposit|sales)\s+summary\b/i,
    },
    {
      label: /\bnet\s+sales\b/i,
      name: 'Net Sales',
      section: /\b(credit\s*card|deposit|sales)\s+summary\b/i,
    },
    { label: /\btotal\s+sales\b/i, name: 'Total Sales' },
    { label: /\bnet\s+sales\b/i, name: 'Net Sales' },
  ],
  secondaryVolumeLabels: [
    { label: /\bsales\s+(amount|volume)\b/i, name: 'Sales' },
  ],
  excludedVolumeLabels: [
    {
      label: /\bnet\s+funding\b/i,
      name: 'Net Funding',
      because:
        'Chase funding is the money received after adjustments and fees, not what was processed.',
    },
    {
      label: /\bamount\s+received\b/i,
      name: 'Amount Received',
      because: 'A deposit after deductions, not processing volume.',
    },
    {
      label: /\bfunding\s+summary\b/i,
      name: 'Funding Summary total',
      because: 'Funding totals are post-fee.',
    },
  ],
  feeLabels: [{ label: /\btotal\s+fees?\b/i, name: 'Total Fees' }],
  categoryFeeLabels: [{ label: /\bservice\s+charges?\b/i, name: 'Service Charges' }],
  excludedFeeLabels: [],
  passThroughFeeLabels: [],
  transactionCountLabels: [],
  netProcessedLabels: [],
  fundedLabels: [
    { label: /\bnet\s+funding\b/i, name: 'Net Funding' },
    { label: /\bamount\s+received\b/i, name: 'Amount Received' },
  ],
  glossary: {
    sales: 'Sales less returns for the batch — the volume figure.',
    'net funding': 'Money received after adjustments and fees.',
    'amount received': 'The deposit after deductions.',
  },
}
