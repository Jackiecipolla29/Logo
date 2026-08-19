import type {
  Brand,
  FeeCategory,
  FeeLine,
  FeeOverrides,
  ParsedStatement,
  StatementTotals,
  VolumeLine,
} from './types'

/** Deposit / fee labels that are bank-rail money movement, not card processing. */
const NON_CARD_PATTERNS: Array<{ re: RegExp; brand: Brand; what: string }> = [
  { re: /\be-?check\b/i, brand: 'check', what: 'eCheck' },
  { re: /\bcheck(s)?\b/i, brand: 'check', what: 'check' },
  { re: /\bach\b/i, brand: 'ach', what: 'ACH' },
  { re: /\beft\b/i, brand: 'ach', what: 'EFT' },
  { re: /\bbank\s+(transfer|debit|account|payment)\b/i, brand: 'ach', what: 'bank transfer' },
  { re: /\bwire\s+transfer\b/i, brand: 'ach', what: 'wire transfer' },
  { re: /\bdirect\s+debit\b/i, brand: 'ach', what: 'direct debit' },
]

const BRAND_PATTERNS: Array<{ re: RegExp; brand: Brand }> = [
  { re: /\bvisa\b/i, brand: 'visa' },
  { re: /\bmaster\s?card\b|\bmc\b/i, brand: 'mastercard' },
  { re: /\bdiscover\b|\bdisc\b/i, brand: 'discover' },
  { re: /\bamex\b|\bamerican\s+express\b/i, brand: 'amex' },
]

/** Fees that follow the account rather than the card volume. */
const ACCOUNT_FEE_PATTERNS: RegExp[] = [
  /monthly\s+(service|fee|minimum)/i,
  /statement\s+fee/i,
  /\bpci\b/i,
  /regulatory|compliance\s+fee/i,
  /membership|annual\s+fee/i,
  /gateway\s+(fee|monthly)/i,
  /account\s+(fee|maintenance)/i,
  /service\s+fee$/i,
]

/** One-off credits and true-ups that will not repeat next month. */
const ONE_TIME_PATTERNS: RegExp[] = [
  /adjustment/i,
  /\bcredit\b/i,
  /chargeback/i,
  /refund/i,
  /reversal/i,
  /retrieval/i,
  /one[-\s]?time/i,
  /setup|installation/i,
]

export function detectBrand(label: string): { brand: Brand; isCard: boolean } {
  for (const p of NON_CARD_PATTERNS) {
    if (p.re.test(label)) return { brand: p.brand, isCard: false }
  }
  for (const p of BRAND_PATTERNS) {
    if (p.re.test(label)) return { brand: p.brand, isCard: true }
  }
  return { brand: 'other', isCard: true }
}

function matchesNonCardKeyword(label: string): string | null {
  for (const p of NON_CARD_PATTERNS) {
    if (p.re.test(label)) return p.what
  }
  return null
}

const CENTS = 0.005

/**
 * Classifies a fee line as card processing, non-card (ACH/check), or
 * account-level.
 *
 * Two passes, because processors do not always name the rail in the fee label.
 * QuickBooks, for instance, bills check volume as "Qualified Fee - Sale txn @
 * 1%" with nothing in the label to say it is a check fee — the only tell is
 * that its count and base amount match the Check row in the deposit summary.
 * So after keyword matching we cross-reference every fee against the non-card
 * deposit lines.
 */
export function classifyFee(
  label: string,
  count: number | null,
  baseAmount: number | null,
  volumes: VolumeLine[],
): { category: FeeCategory; reason: string } {
  const keyword = matchesNonCardKeyword(label)
  if (keyword) {
    return {
      category: 'noncard',
      reason: `Labeled as ${keyword} — bank-rail money movement, not card processing.`,
    }
  }

  const nonCard = volumes.filter((v) => !v.isCard)
  for (const v of nonCard) {
    const countMatches = count !== null && count === v.count
    const amountMatches =
      baseAmount !== null && Math.abs(baseAmount - v.amount) < CENTS
    if (amountMatches && (countMatches || count === null)) {
      return {
        category: 'noncard',
        reason: `Base amount matches the ${v.label} deposit line exactly — this fee is charged on ${v.label.toLowerCase()} volume, not cards.`,
      }
    }
    if (countMatches && baseAmount === null && v.count > 0) {
      return {
        category: 'noncard',
        reason: `Item count matches the ${v.label} deposit line — assessed on ${v.label.toLowerCase()} transactions.`,
      }
    }
  }

  for (const re of ACCOUNT_FEE_PATTERNS) {
    if (re.test(label)) {
      return {
        category: 'account',
        reason: 'Account-level fee — charged monthly regardless of card volume.',
      }
    }
  }

  return {
    category: 'card',
    reason: 'Card processing fee.',
  }
}

export function isOneTime(label: string): boolean {
  return ONE_TIME_PATTERNS.some((re) => re.test(label))
}

/**
 * Rolls a parsed statement up into the figures a quote needs, applying any
 * category overrides the rep has made.
 */
export function summarize(
  statement: ParsedStatement,
  overrides: FeeOverrides = {},
): StatementTotals {
  const categoryOf = (line: FeeLine): FeeCategory =>
    overrides[line.id] ?? line.category

  let cardVolume = 0
  let cardTxns = 0
  let nonCardVolume = 0
  let nonCardTxns = 0

  for (const v of statement.volumes) {
    if (v.isCard) {
      cardVolume += v.amount
      cardTxns += v.count
    } else {
      nonCardVolume += v.amount
      nonCardTxns += v.count
    }
  }

  let cardOnlyFees = 0
  let nonCardFees = 0
  let accountFees = 0
  let oneTimeAdjustments = 0
  let recurringCardOnly = 0
  let recurringAccount = 0

  for (const line of statement.fees) {
    const category = categoryOf(line)
    if (category === 'noncard') {
      nonCardFees += line.amount
      continue
    }
    if (category === 'account') {
      accountFees += line.amount
      if (line.oneTime) oneTimeAdjustments += line.amount
      else recurringAccount += line.amount
      continue
    }
    cardOnlyFees += line.amount
    if (line.oneTime) oneTimeAdjustments += line.amount
    else recurringCardOnly += line.amount
  }

  const cardFees = cardOnlyFees + accountFees
  const recurringCardFees = recurringCardOnly + recurringAccount
  const grossVolume = cardVolume + nonCardVolume
  const totalFees = cardFees + nonCardFees

  return {
    cardVolume,
    cardTxns,
    cardFees,
    recurringCardFees,
    nonCardVolume,
    nonCardTxns,
    nonCardFees,
    accountFees,
    oneTimeAdjustments,
    grossVolume,
    totalFees,
    cardEffectiveRate: cardVolume ? (cardFees / cardVolume) * 100 : 0,
    recurringCardRate: cardVolume ? (recurringCardFees / cardVolume) * 100 : 0,
    blendedEffectiveRate: grossVolume ? (totalFees / grossVolume) * 100 : 0,
    hasNonCard: nonCardVolume > 0 || nonCardFees !== 0,
  }
}
