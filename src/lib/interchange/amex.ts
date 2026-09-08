import type { InterchangeProgram } from './types'

/**
 * American Express programs.
 *
 * Amex is unusual: under OptBlue the acquirer sets a discount rate rather than
 * passing through a published interchange table, and under a Direct/ESA
 * relationship Amex bills the merchant separately. Either way the wording on
 * the statement is what matters, so aliases here stay close to what processors
 * actually print.
 */
export const AMEX_PROGRAMS: InterchangeProgram[] = [
  {
    name: 'OptBlue Retail',
    brand: 'amex',
    aliases: [/\bOPT\s*BLUE\s*RETAIL\b/i, /\bAX(P)?\s*OPTBLUE\s*RETAIL\b/i],
    cardType: 'consumer-credit',
    funding: 'credit',
    issuer: 'consumer',
    method: 'card-present',
  },
  {
    name: 'OptBlue Restaurant',
    brand: 'amex',
    aliases: [/\bOPT\s*BLUE\s*REST(AURANT)?\b/i],
    cardType: 'consumer-credit',
    funding: 'credit',
    issuer: 'consumer',
    method: 'card-present',
  },
  {
    name: 'OptBlue Services',
    brand: 'amex',
    aliases: [/\bOPT\s*BLUE\s*SERVICES?\b/i],
    cardType: 'consumer-credit',
    funding: 'credit',
    issuer: 'consumer',
  },
  {
    name: 'OptBlue Card Not Present',
    brand: 'amex',
    aliases: [
      /\bOPT\s*BLUE\s*(CNP|CARD\s*NOT\s*PRESENT)\b/i,
      /\bOB\s*CNP\b/i,
    ],
    cardType: 'consumer-credit',
    funding: 'credit',
    issuer: 'consumer',
    method: 'card-not-present',
  },
  {
    name: 'OptBlue',
    brand: 'amex',
    // Processors abbreviate OptBlue to "OB": "AX OB CNP SVC/PROF SVC T2".
    aliases: [/\bOPT\s*BLUE\b/i, /\bOB\b/],
    cardType: 'consumer-credit',
    funding: 'credit',
    issuer: 'consumer',
    notes: 'Acquirer-priced Amex acceptance; the rate is set by the processor, not a published interchange table.',
  },
  {
    name: 'Amex Direct / ESA',
    brand: 'amex',
    aliases: [/\bESA\b/i, /\bAM(ERICAN\s*)?EX(PRESS)?\s*DIRECT\b/i],
    cardType: 'consumer-credit',
    funding: 'credit',
    issuer: 'consumer',
    notes: 'Billed by American Express directly — often not on the processor statement at all.',
  },
  {
    name: 'Amex Corporate',
    brand: 'amex',
    aliases: [/\bAX(P)?\s*CORP(ORATE)?\b/i, /\bAMEX\s*BUSINESS\b/i],
    cardType: 'corporate',
    funding: 'credit',
    issuer: 'commercial',
  },
  {
    name: 'Amex Prepaid',
    brand: 'amex',
    aliases: [/\bAX(P)?\s*PREPAID\b/i],
    cardType: 'prepaid',
    funding: 'prepaid',
    issuer: 'consumer',
  },
]
