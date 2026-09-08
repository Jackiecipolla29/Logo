import type { FamilyMapping } from './types'

/**
 * Elavon.
 *
 * Elavon prints several US layouts and the same words move between them, so a
 * match here is a candidate rather than an answer: the agent confirms the
 * volume before anything is compared.
 *
 * Its Merchant Service Charge is a bundled figure. It must never be read as
 * interchange — MSC is what Elavon charged, and the interchange inside it is
 * not stated.
 */
export const ELAVON: FamilyMapping = {
  family: 'elavon',
  displayName: 'Elavon',
  verified: true,
  requiresConfirmation: true,
  confirmationPrompt:
    'This is an Elavon statement. Elavon uses more than one US layout, so confirm which figure is the merchant’s card processing volume before comparing.',
  source: 'USCS-supplied Elavon statement field mapping.',
  identifiers: [
    /\belavon\b/i,
    /\belavon\s+merchant\s+services\b/i,
    /\bmerchant\s+service\s+charge\b/i,
    /\bMSC\s+fee\b/i,
  ],
  preferredVolumeLabels: [
    { label: /\btotal\s+sales\b/i, name: 'Total Sales' },
    { label: /\bsales\s+volume\b/i, name: 'Sales Volume' },
    { label: /\bnet\s+sales\b/i, name: 'Net Sales' },
    { label: /^sales\b/i, name: 'Sales' },
    { label: /^volume\b/i, name: 'Volume' },
  ],
  secondaryVolumeLabels: [],
  excludedVolumeLabels: [
    {
      label: /^deposits\b/i,
      name: 'Deposits',
      because: 'A funding figure — confirm against sales before using it.',
    },
    {
      label: /\bfunded\s+amount\b/i,
      name: 'Funded Amount',
      because: 'What reached the bank, after fees.',
    },
    {
      label: /\bsettlement\s+amount\b/i,
      name: 'Settlement Amount',
      because: 'Settlement is post-fee.',
    },
    {
      label: /\btotal\s+fees?\b/i,
      name: 'Total Fees',
      because: 'A cost figure, not sales.',
    },
    {
      label: /\bamount\s+due\b/i,
      name: 'Amount Due',
      because: 'What the merchant owes, not what they sold.',
    },
  ],
  // MSC is Elavon's bundled total. Card Fees, Activity Fees and Other Fees are
  // categories underneath it and are classified individually.
  feeLabels: [
    { label: /\btotal\s+fees?\b/i, name: 'Total Fees' },
    { label: /\bmerchant\s+service\s+charge\b/i, name: 'Merchant Service Charge' },
    { label: /\bMSC\s+fee\b/i, name: 'MSC Fee' },
  ],
  categoryFeeLabels: [
    { label: /\bprocessing\s+fees?\b/i, name: 'Processing Fees' },
    { label: /\bcard\s+fees?\b/i, name: 'Card Fees' },
    { label: /\bactivity\s+fees?\b/i, name: 'Activity Fees' },
    { label: /\bdiscount\s+fee\b/i, name: 'Discount Fee' },
    { label: /^discount\b/i, name: 'Discount' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [],
  transactionCountLabels: [
    { label: /\bitem\s+count\b/i, name: 'Item Count' },
    { label: /\bnumber\s+of\s+items\b/i, name: 'Number of Items' },
    { label: /^transactions\b/i, name: 'Transactions' },
  ],
  netProcessedLabels: [],
  fundedLabels: [
    { label: /\bdeposit\s+amount\b/i, name: 'Deposit Amount' },
    { label: /\bfunded\s+amount\b/i, name: 'Funded Amount' },
    { label: /\bsettlement\s+amount\b/i, name: 'Settlement Amount' },
    { label: /^deposits\b/i, name: 'Deposits' },
  ],
  glossary: {
    'merchant service charge':
      'Elavon’s bundled charge. Interchange is inside it but is not stated — never read MSC as interchange.',
    'msc fee': 'See Merchant Service Charge.',
    deposits: 'Funding, unless the statement’s own section says otherwise.',
  },
}
