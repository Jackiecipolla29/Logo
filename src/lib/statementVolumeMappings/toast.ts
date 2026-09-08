import type { FamilyMapping } from './types'

/**
 * Toast.
 *
 * Volume is "Payments". The important rule is on the fee side: "Other
 * Withholdings" is not processing cost. It can carry Toast Capital
 * repayments, EasyPay, delivery charges, marketplace facilitator tax and
 * instant-deposit charges — none of which a merchant stops paying by changing
 * card processor. Counting it as fees would inflate their current cost and
 * invent savings.
 */
export const TOAST: FamilyMapping = {
  family: 'toast',
  displayName: 'Toast',
  verified: true,
  source: 'USCS-supplied Toast statement field mapping.',
  identifiers: [
    /\btoast\s*,?\s*inc\b/i,
    /\btoast\s+payments\b/i,
    /\bother\s+withholdings\b/i,
    /\btoast\s+capital\b/i,
    /\bpayout\s+total\b/i,
  ],
  preferredVolumeLabels: [
    { label: /\btotal\s+card\s+payments\b/i, name: 'Total Card Payments' },
    { label: /\bcard\s+payments\b/i, name: 'Card Payments' },
    { label: /^payments\b/i, name: 'Payments' },
  ],
  secondaryVolumeLabels: [],
  excludedVolumeLabels: [
    {
      label: /\bnet\s+deposits?\b/i,
      name: 'Net Deposits',
      because: 'Funding after fees and withholdings.',
    },
    {
      label: /\bpayout\s+total\b/i,
      name: 'Payout Total',
      because: 'What was paid out, not what was processed.',
    },
    {
      label: /\bpayout\s+amount\b/i,
      name: 'Payout Amount',
      because: 'What was paid out, not what was processed.',
    },
    {
      label: /\bother\s+withholdings\b/i,
      name: 'Other Withholdings',
      because: 'A deduction, not sales.',
    },
    {
      label: /\bprevious\s+credit\s+card\s+balance\b/i,
      name: 'Previous Credit Card Balance',
      because: 'A carried balance, not this month’s sales.',
    },
    { label: /^net\b/i, name: 'Net', because: 'Net of fees.' },
  ],
  feeLabels: [{ label: /^fees\b/i, name: 'Fees' }],
  categoryFeeLabels: [
    { label: /\bfee\s+adjustments?\b/i, name: 'Fee Adjustments' },
    { label: /\bmonthly\s+adjustments?\b/i, name: 'Monthly Adjustments' },
  ],
  excludedFeeLabels: [
    {
      label: /\bother\s+withholdings\b/i,
      name: 'Other Withholdings',
      because:
        'Not processing fees. Can include Toast Capital, EasyPay, delivery services, marketplace facilitator tax and instant deposit charges — none of which change with the card processor.',
    },
    {
      label: /\btoast\s+capital\b/i,
      name: 'Toast Capital',
      because: 'Lending repayment, not a processing cost.',
    },
    {
      label: /\beasy\s*pay\b/i,
      name: 'EasyPay',
      because: 'Not a card processing cost.',
    },
    {
      label: /\btoast\s+delivery\s+services\b/i,
      name: 'Toast Delivery Services',
      because: 'A delivery charge, not card processing.',
    },
    {
      label: /\bmarketplace\s+facilitator\s+tax\b/i,
      name: 'Marketplace Facilitator Tax',
      because: 'Tax, not a processing cost.',
    },
    {
      label: /\binstant\s+deposit\b/i,
      name: 'Instant Deposit',
      because: 'A funding-speed charge, not card processing.',
    },
    {
      label: /\bprevious\s+credit\s+card\s+balance\b/i,
      name: 'Previous Credit Card Balance',
      because: 'A carried balance, not this month’s processing.',
    },
  ],
  passThroughFeeLabels: [
    { label: /\binterchange\s+fees?\b/i, name: 'Interchange Fees' },
    { label: /\bnetwork\s+fees?\b/i, name: 'Network Fees' },
    { label: /^assessments\b/i, name: 'Assessments' },
  ],
  transactionCountLabels: [
    { label: /\bnumber\s+of\s+transactions\b/i, name: 'Number of Transactions' },
    { label: /^transactions\b/i, name: 'Transactions' },
  ],
  netProcessedLabels: [{ label: /^net\b/i, name: 'Net' }],
  fundedLabels: [
    { label: /\bnet\s+deposits?\b/i, name: 'Net Deposits' },
    { label: /\bpayout\s+total\b/i, name: 'Payout Total' },
    { label: /\bpayout\s+amount\b/i, name: 'Payout Amount' },
  ],
  glossary: {
    payments: 'Card payments taken — the processing volume.',
    'other withholdings':
      'NOT processing fees. Lending, delivery, tax and instant-deposit deductions.',
    'payout total': 'What Toast paid out after everything.',
  },
}
