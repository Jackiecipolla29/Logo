import type { FamilyMapping } from './types'

/**
 * TSYS.
 *
 * The trap here is "Amount Deducted", which is the money taken out of the
 * merchant's bank account for the month's charges — a debit, not sales. TSYS
 * states its card volume as "Amount of Sales" in the Plan Summary, alongside
 * "Number of Sales" for the count, and keeps funding in its own deposit
 * fields.
 *
 * Note that "Net Sales" is volume here while "Net Deposit" is funding: the
 * two look alike and mean opposite things, which is why the mapping is
 * explicit rather than pattern-matched on the word "net".
 */
export const TSYS: FamilyMapping = {
  family: 'tsys',
  displayName: 'TSYS',
  verified: true,
  source: 'USCS-supplied TSYS statement field mapping.',
  platformMarkers: [/\bplan\s+summary\b/i, /\bamount\s+deducted\b/i, /\bamount\s+of\s+sales\b/i],
  identifiers: [
    /\btsys\b/i,
    /\btotal\s+system\s+services\b/i,
    /\bplan\s+summary\b/i,
    /\bamount\s+deducted\b/i,
  ],
  preferredVolumeLabels: [
    // Inside the Plan Summary the meaning is unambiguous.
    {
      label: /\bamount\s+of\s+sales\b/i,
      name: 'Amount of Sales',
      section: /\bplan\s+summary\b/i,
    },
    {
      label: /\bnet\s+sales\b/i,
      name: 'Net Sales',
      section: /\bplan\s+summary\b/i,
    },
    // Same fields outside that section still beat anything else TSYS prints.
    { label: /\bamount\s+of\s+sales\b/i, name: 'Amount of Sales' },
    { label: /\bnet\s+sales\b/i, name: 'Net Sales' },
  ],
  secondaryVolumeLabels: [],
  excludedVolumeLabels: [
    {
      label: /\bamount\s+deducted\b/i,
      name: 'Amount Deducted',
      because:
        'This is what TSYS took out of the merchant’s bank account for the month’s charges — a debit, not sales volume.',
    },
    {
      label: /\bnet\s+deposit\b/i,
      name: 'Net Deposit',
      because: 'A funding figure — what reached the bank after charges.',
    },
    {
      label: /\bdiscount\s+amount\b/i,
      name: 'Discount Amount',
      because: 'The processor’s discount charge, not sales.',
    },
    {
      label: /\bdiscount\s+due\b/i,
      name: 'Discount Due',
      because: 'The processor’s discount charge, not sales.',
    },
  ],
  // Discount Due, Discount Amount and Minimum Discount are categories, not the
  // total — they are classified individually.
  feeLabels: [
    { label: /\btotal\s+fees?\b/i, name: 'Total Fees' },
    { label: /^fees\b/i, name: 'Fees' },
  ],
  categoryFeeLabels: [
    { label: /\bdiscount\s+due\b/i, name: 'Discount Due' },
    { label: /\bdiscount\s+amount\b/i, name: 'Discount Amount' },
    { label: /\bminimum\s+discount\b/i, name: 'Minimum Discount' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [],
  transactionCountLabels: [
    {
      label: /\bnumber\s+of\s+sales\b/i,
      name: 'Number of Sales',
      section: /\bplan\s+summary\b/i,
    },
    { label: /\bnumber\s+of\s+sales\b/i, name: 'Number of Sales' },
  ],
  // TSYS does not print a "processed after fees" figure; the deduction and the
  // deposit are separate concepts and both belong to funding.
  netProcessedLabels: [],
  fundedLabels: [
    { label: /\bamount\s+of\s+deposits\b/i, name: 'Amount of Deposits' },
    { label: /\bnet\s+deposit\b/i, name: 'Net Deposit' },
  ],
  glossary: {
    'amount of sales': 'Card sales for the plan — the processing volume.',
    'net sales': 'Sales net of returns, still pre-fee. Volume.',
    'amount deducted':
      'Money debited from the merchant’s bank account for applicable charges. NOT volume.',
    'net deposit': 'What reached the bank after charges.',
    'amount of deposits': 'Funding, not sales.',
    'discount due': 'The processor’s percentage charge on volume.',
    'discount %': 'The processor’s markup rate.',
  },
}
