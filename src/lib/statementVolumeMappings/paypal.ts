import type { FamilyMapping } from './types'

/**
 * PayPal.
 *
 * Gross Amount is the transaction amount before fees. PayPal splits its own
 * charge from the card costs it passes through, so "Passthrough Fees" —
 * interchange plus scheme fees — is mapped as pass-through rather than as
 * PayPal's margin.
 */
export const PAYPAL: FamilyMapping = {
  family: 'paypal',
  displayName: 'PayPal',
  verified: true,
  source: 'USCS-supplied PayPal statement field mapping.',
  identifiers: [
    /\bpaypal\b/i,
    /\bpaypal\s+(merchant|commerce|complete\s+payments)\b/i,
    /\bpassthrough\s+fees?\b/i,
    /\bnet\s+disbursed\s+amount\b/i,
  ],
  preferredVolumeLabels: [
    { label: /\bgross\s+amount\b/i, name: 'Gross Amount' },
    { label: /^gross\b/i, name: 'Gross' },
  ],
  secondaryVolumeLabels: [],
  excludedVolumeLabels: [
    {
      label: /\bnet\s+disbursed\s+amount\b/i,
      name: 'Net Disbursed Amount',
      because: 'What was disbursed after fees.',
    },
    {
      label: /\btotal\s+fees\s+gross\s+billed\b/i,
      name: 'Total Fees Gross Billed',
      because: 'A fee total, not sales.',
    },
    { label: /^withdrawal\b/i, name: 'Withdrawal', because: 'A payout.' },
    { label: /^balance\b/i, name: 'Balance', because: 'An account balance.' },
    { label: /^net\b/i, name: 'Net', because: 'Net of fees.' },
  ],
  feeLabels: [
    { label: /\bpaypal\s+fees?\b/i, name: 'PayPal Fees' },
    { label: /^fee\b/i, name: 'Fee' },
  ],
  excludedFeeLabels: [],
  passThroughFeeLabels: [
    { label: /\bpassthrough\s+fees?\b/i, name: 'Passthrough Fees' },
    { label: /\binterchange\s+fees?\b/i, name: 'Interchange Fees' },
    { label: /\bscheme\s+fees?\b/i, name: 'Scheme Fees' },
  ],
  transactionCountLabels: [
    { label: /\btransaction\s+count\b/i, name: 'Transaction Count' },
  ],
  netProcessedLabels: [
    { label: /\bnet\s+disbursed\s+amount\b/i, name: 'Net Disbursed Amount' },
  ],
  fundedLabels: [
    { label: /\bnet\s+disbursed\s+amount\b/i, name: 'Net Disbursed Amount' },
  ],
  glossary: {
    'gross amount': 'The transaction amount before fees — the volume.',
    'passthrough fees': 'Interchange and scheme fees PayPal passes through.',
    'paypal fees': 'PayPal’s own charge.',
    'net disbursed amount': 'What was paid out after fees.',
  },
}
