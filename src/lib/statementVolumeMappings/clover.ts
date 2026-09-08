import { FISERV } from './fiserv'
import type { FamilyMapping } from './types'

/**
 * Clover.
 *
 * Clover statements are produced on the Fiserv platform, so the field meanings
 * are Fiserv's: Amount Submitted is gross card volume, and Amount Processed is
 * what remains once fees and other deductions come out. The mapping inherits
 * Fiserv's rather than restating it, so the two cannot drift apart.
 */
export const CLOVER: FamilyMapping = {
  ...FISERV,
  family: 'clover',
  displayName: 'Clover',
  source: 'USCS-supplied Clover mapping; Clover statements use the Fiserv layout.',
  identifiers: [/\bclover\b/i, /\bclover\s+merchant\s+services\b/i],
  glossary: {
    ...FISERV.glossary,
    clover: 'Clover statements are produced on the Fiserv platform.',
  },
  notes:
    'Inherits the Fiserv mapping. If a Clover statement ever diverges from the Fiserv layout, split this file rather than editing Fiserv.',
}
