import { AMEX_PROGRAMS } from './amex'
import { DISCOVER_PROGRAMS } from './discover'
import { MASTERCARD_PROGRAMS } from './mastercard'
import { VISA_PROGRAMS } from './visa'
import {
  type CardBrand,
  type CardType,
  type InterchangeProgram,
  type ProcessingMethod,
} from './types'

export * from './types'
export { VISA_PROGRAMS } from './visa'
export { MASTERCARD_PROGRAMS } from './mastercard'
export { DISCOVER_PROGRAMS } from './discover'
export { AMEX_PROGRAMS } from './amex'

export const PROGRAMS_BY_BRAND: Record<CardBrand, InterchangeProgram[]> = {
  visa: VISA_PROGRAMS,
  mastercard: MASTERCARD_PROGRAMS,
  discover: DISCOVER_PROGRAMS,
  amex: AMEX_PROGRAMS,
}

/**
 * Every abbreviation processors use for a card brand. Order matters: the
 * longest, least ambiguous forms are tested first so "MCRD" is not read as
 * "MC" inside another word.
 */
const BRAND_TOKENS: Array<{ brand: CardBrand; re: RegExp }> = [
  { brand: 'amex', re: /^(AMERICAN\s*EXPRESS|AMEX|AXP|AX)\b/i },
  { brand: 'discover', re: /^(DISCOVER|DISC|DSCVR|DS)\b/i },
  { brand: 'mastercard', re: /^(MASTERCARD|MASTER\s*CARD|MCRD|MSTR|MC)\b/i },
  { brand: 'visa', re: /^(VISA|VS|VI)\b/i },
]

/** Same tokens, but findable anywhere in a description. */
const BRAND_ANYWHERE: Array<{ brand: CardBrand; re: RegExp }> = [
  { brand: 'amex', re: /\b(AMERICAN\s*EXPRESS|AMEX|AXP|OPT\s*BLUE|OPTBLUE)\b/i },
  { brand: 'discover', re: /\b(DISCOVER|DISC|DSCVR)\b/i },
  { brand: 'mastercard', re: /\b(MASTERCARD|MASTER\s*CARD|MCRD|MAESTRO)\b/i },
  { brand: 'visa', re: /\b(VISA|INTERLINK)\b/i },
  // Two-letter forms only when they stand alone as a leading token.
  { brand: 'amex', re: /^\s*AX\b/i },
  { brand: 'discover', re: /^\s*DS\b/i },
  { brand: 'mastercard', re: /^\s*MC\b/i },
  { brand: 'visa', re: /^\s*(VI|VS)\b/i },
]

export function detectCardBrand(description: string): CardBrand | null {
  const text = description.trim()
  for (const { brand, re } of BRAND_TOKENS) {
    if (re.test(text)) return brand
  }
  for (const { brand, re } of BRAND_ANYWHERE) {
    if (re.test(text)) return brand
  }
  return null
}

/** Processing environments a statement can state outright, brand aside. */
const METHOD_HINTS: Array<{ re: RegExp; method: ProcessingMethod }> = [
  { re: /\bCONTACTLESS\b|\bTAP\b/i, method: 'contactless' },
  { re: /\bEMV\b|\bCHIP\b/i, method: 'emv' },
  { re: /\bSWIPED?\b|\bMAG\s*STRIPE\b/i, method: 'swiped' },
  { re: /\bTOKEN(IZED)?\b/i, method: 'tokenized' },
  { re: /\bPIN\s*(DEBIT)?\b/i, method: 'debit-pin' },
  { re: /\bSIG(NATURE)?\s*DEBIT\b/i, method: 'debit-signature' },
  { re: /\bRECURRING\b|\bREC\b/i, method: 'recurring' },
  { re: /\bMOTO\b|\bMAIL\s*ORDER\b|\bPHONE\s*ORDER\b/i, method: 'moto' },
  { re: /\bE-?COMM(ERCE)?\b|\bECI\b|\bINTERNET\b|\bWEB\b/i, method: 'ecommerce' },
  { re: /\bKEY(ED|\s*ENTER(ED)?)\b/i, method: 'keyed' },
  { re: /\bMANUAL(LY)?\s*(ENTER(ED)?|ENTRY)?\b/i, method: 'manual' },
  { re: /\bCARD\s*NOT\s*PRESENT\b|\bCNP\b/i, method: 'card-not-present' },
  { re: /\bCARD\s*PRESENT\b|\bCP\b(?!S)|\bRETAIL\b/i, method: 'card-present' },
]

/**
 * Reads a processing method straight out of the description.
 *
 * Returns `null` rather than a guess — an unsupported method on a proposal is
 * worse than no method at all.
 */
export function detectProcessingMethod(
  description: string,
): ProcessingMethod | null {
  for (const { re, method } of METHOD_HINTS) {
    if (re.test(description)) return method
  }
  return null
}

export interface ProgramMatch {
  program: InterchangeProgram
  brand: CardBrand
}

/**
 * Finds the published program a statement description refers to.
 *
 * Brand is resolved first so "MC WORLD" cannot match a Visa program, then the
 * longest-matching alias wins — "World Elite" must beat "World".
 */
export function matchProgram(description: string): ProgramMatch | null {
  const brand = detectCardBrand(description)
  const pools: CardBrand[] = brand
    ? [brand]
    : ['visa', 'mastercard', 'discover', 'amex']

  let best: ProgramMatch | null = null
  let bestScore = -1

  for (const b of pools) {
    for (const program of PROGRAMS_BY_BRAND[b]) {
      for (const alias of program.aliases) {
        const m = alias.exec(description)
        if (!m) continue
        // Longer matches are more specific, and a brand-confirmed pool wins.
        const score = m[0].length + (brand === b ? 100 : 0)
        if (score > bestScore) {
          bestScore = score
          best = { program, brand: b }
        }
      }
    }
  }
  return best
}

export interface Interpretation {
  brand: CardBrand | null
  programName: string | null
  cardType: CardType
  method: ProcessingMethod
  typeProvenance: 'mapped' | 'unknown'
  methodProvenance: 'stated' | 'mapped' | 'unknown'
  reference?: InterchangeProgram['reference']
  notes?: string
}

/**
 * Turns a processor's wording into USCS terms without ever discarding it.
 *
 * A method stated in the description outranks one implied by the program,
 * because the statement is describing what actually happened.
 */
export function interpret(description: string): Interpretation {
  const match = matchProgram(description)
  const statedMethod = detectProcessingMethod(description)

  if (!match) {
    return {
      brand: detectCardBrand(description),
      programName: null,
      cardType: 'unknown',
      method: statedMethod ?? 'unknown',
      typeProvenance: 'unknown',
      methodProvenance: statedMethod ? 'stated' : 'unknown',
    }
  }

  // A description can name two programs: one that fixes the card type and
  // another that fixes the environment. "MC WORLD ELITE MERIT I" is World
  // Elite for the card and Merit I for how it was accepted, and the card
  // program wins the type while the environment program supplies the method.
  const methodFromOtherProgram = (): ProcessingMethod | null => {
    for (const program of PROGRAMS_BY_BRAND[match.brand]) {
      if (!program.method || program === match.program) continue
      if (program.aliases.some((a) => a.test(description))) return program.method
    }
    return null
  }

  const inheritedMethod = match.program.method ?? methodFromOtherProgram()
  const method = statedMethod ?? inheritedMethod ?? 'unknown'
  return {
    brand: match.brand,
    programName: match.program.name,
    cardType: match.program.cardType,
    method,
    typeProvenance: 'mapped',
    methodProvenance: statedMethod
      ? 'stated'
      : inheritedMethod
        ? 'mapped'
        : 'unknown',
    reference: match.program.reference,
    notes: match.program.notes,
  }
}
