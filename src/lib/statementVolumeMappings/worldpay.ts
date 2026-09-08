import type { FamilyMapping } from './types'

/**
 * Worldpay / Vantiv / FIS.
 *
 * Worldpay has several statement subtypes and "Amount Processed" is one of its
 * volume candidates — the opposite of what the same words mean on a Fiserv
 * statement. That is precisely the assumption this dictionary exists to
 * prevent, so Worldpay always goes to the agent with its candidates listed.
 */
export const WORLDPAY: FamilyMapping = {
  family: 'worldpay',
  displayName: 'Worldpay',
  verified: true,
  requiresConfirmation: true,
  confirmationPrompt:
    'We recognized this as a Worldpay statement. Please confirm the merchant’s card processing volume.',
  source: 'USCS-supplied Worldpay statement field mapping.',
  identifiers: [
    /\bworldpay\b/i,
    /\bworldpay\s+(from|by)\s+FIS\b/i,
    /\bvantiv\b/i,
    /\bFIS\s*\/\s*worldpay\b/i,
  ],
  preferredVolumeLabels: [
    { label: /\btotal\s+sales\b/i, name: 'Total Sales' },
    { label: /\bgross\s+sales\b/i, name: 'Gross Sales' },
    { label: /\bsales\s+volume\b/i, name: 'Sales Volume' },
    { label: /\bsales\s+amount\b/i, name: 'Sales Amount' },
    { label: /\bnet\s+sales\b/i, name: 'Net Sales' },
    { label: /\btransaction\s+value\b/i, name: 'Transaction Value' },
    { label: /^sales\b/i, name: 'Sales' },
    // Listed by Worldpay as a volume candidate — but only ever a candidate,
    // because the same words are post-fee on other processors.
    { label: /\bamount\s+processed\b/i, name: 'Amount Processed' },
  ],
  secondaryVolumeLabels: [],
  excludedVolumeLabels: [
    {
      label: /\bnet\s+deposit\b/i,
      name: 'Net Deposit',
      because: 'Funding after fees.',
    },
    {
      label: /\bsettlement\s+amount\b/i,
      name: 'Settlement Amount',
      because: 'Settlement is post-fee.',
    },
    {
      label: /\bamount\s+funded\b/i,
      name: 'Amount Funded',
      because: 'Funding after fees.',
    },
  ],
  // The statement's own total only. Processing, Discount, Service, Transaction
  // and Monthly Fees are itemised categories and must reach the classifier
  // separately rather than being read as the total.
  feeLabels: [{ label: /\btotal\s+fees?\b/i, name: 'Total Fees' }],
  categoryFeeLabels: [
    { label: /\bprocessing\s+fees?\b/i, name: 'Processing Fees' },
    { label: /\bdiscount\s+fees?\b/i, name: 'Discount Fees' },
    { label: /\bservice\s+fees?\b/i, name: 'Service Fees' },
    { label: /\btransaction\s+fees?\b/i, name: 'Transaction Fees' },
    { label: /\bmonthly\s+fees?\b/i, name: 'Monthly Fees' },
    { label: /^discount\b/i, name: 'Discount' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [
    { label: /\binterchange\s+(fees?|charges?)\b/i, name: 'Interchange Fees' },
    { label: /^interchange\b/i, name: 'Interchange' },
    { label: /\bdues\s+and\s+assessments\b/i, name: 'Dues and Assessments' },
    { label: /^assessments\b/i, name: 'Assessments' },
    { label: /\bnetwork\s+fees?\b/i, name: 'Network Fees' },
    { label: /\bassociation\s+fees?\b/i, name: 'Association Fees' },
  ],
  transactionCountLabels: [
    { label: /\bnumber\s+of\s+sales\b/i, name: 'Number of Sales' },
    { label: /\bitem\s+count\b/i, name: 'Item Count' },
    { label: /^transactions\b/i, name: 'Transactions' },
  ],
  netProcessedLabels: [],
  fundedLabels: [
    { label: /\bnet\s+deposit\b/i, name: 'Net Deposit' },
    { label: /\bamount\s+funded\b/i, name: 'Amount Funded' },
    { label: /\bsettlement\s+amount\b/i, name: 'Settlement Amount' },
    { label: /^settlement\b/i, name: 'Settlement' },
  ],
  glossary: {
    'amount processed':
      'A Worldpay volume candidate — but never assume it, because the same words are post-fee on Fiserv.',
    'net deposit': 'Funding after fees.',
  },
}
