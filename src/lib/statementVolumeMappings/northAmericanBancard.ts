import type { FamilyMapping } from './types'

/**
 * North American Bancard / North.
 *
 * North is a brand on top of someone else's platform, so recognising the brand
 * settles nothing: the same label means different things depending on whether
 * the statement underneath is Fiserv, TSYS or North's own layout. The brand is
 * detected first, then the underlying structure decides which mapping applies.
 *
 * With no recognisable platform, this carries no volume labels of its own —
 * "Net Sales" and "Amount Submitted" are not assumed to mean anything until
 * the family underneath is known.
 */
export const NORTH_AMERICAN_BANCARD: FamilyMapping = {
  family: 'northAmericanBancard',
  displayName: 'North American Bancard',
  verified: true,
  requiresConfirmation: true,
  confirmationPrompt:
    'This is a North / North American Bancard statement. North resells other platforms, so confirm the processing volume — the underlying statement layout decides what each label means.',
  source: 'USCS-supplied North American Bancard routing rules.',
  identifiers: [
    /\bnorth\s+american\s+bancard\b/i,
    /\bNAB\b/,
    /\bnorth\s+payments\b/i,
    /\bpayanywhere\b/i,
  ],
  // Resolved against the platform's own mapping once detected.
  delegatesTo: ['fiserv', 'tsys'],
  preferredVolumeLabels: [],
  secondaryVolumeLabels: [],
  excludedVolumeLabels: [
    {
      label: /\bnet\s+deposit\b/i,
      name: 'Net Deposit',
      because: 'Funding after fees.',
    },
    {
      label: /\bamount\s+funded\b/i,
      name: 'Amount Funded',
      because: 'Funding after fees.',
    },
  ],
  feeLabels: [],
  excludedFeeLabels: [],
  passThroughFeeLabels: [],
  transactionCountLabels: [],
  netProcessedLabels: [],
  fundedLabels: [
    { label: /\bnet\s+deposit\b/i, name: 'Net Deposit' },
    { label: /\bamount\s+funded\b/i, name: 'Amount Funded' },
    { label: /^deposits\b/i, name: 'Deposits' },
  ],
  glossary: {
    'fees charged':
      'A bundled total that can hold several cost categories — never assume it is the processor’s markup.',
    'net sales':
      'Meaning depends on the platform underneath; not assumed until that is identified.',
  },
  notes:
    'Brand detection only. Routes to the Fiserv or TSYS mapping when the statement structure matches one, otherwise to agent review.',
}
