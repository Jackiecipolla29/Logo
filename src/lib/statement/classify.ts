import type {
  Brand,
  CostBucket,
  FeeCategory,
  FeeLine,
  FeeOverrides,
  ParsedStatement,
  PricingModel,
  StatementTotals,
  VolumeLine,
} from './types'

/** Deposit / fee labels that are bank-rail money movement, not card processing. */
const NON_CARD_PATTERNS: Array<{ re: RegExp; brand: Brand; what: string }> = [
  { re: /\be-?checks?\b(?!\s*cards?\b)/i, brand: 'check', what: 'eCheck' },
  // "Check Card" is signature debit — a card product, not a bank-rail check.
  { re: /\bchecks?\b(?!\s*cards?\b)/i, brand: 'check', what: 'check' },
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

/**
 * Deductions that appear on a statement but are not the cost of accepting a
 * card: money moving back to a cardholder, held in reserve, or repaying a
 * facility. Counting any of these as a processing fee would inflate the
 * merchant's current cost and manufacture savings that do not exist.
 */
const NOT_A_PROCESSING_COST: RegExp[] = [
  /\brefunds?\b/i,
  /\breturns?\b/i,
  /\bchargebacks?\b/i,
  /\bdisputes?\b/i,
  /\bretrieval\b/i,
  /\breserves?\b/i,
  /\bholdback\b/i,
  /\b(merchant\s*)?cash\s*advance\b/i,
  /\bMCA\b/,
  /\bloan\b|\brepayment\b|\badvance\s*(payment|deduction)\b/i,
  /\bsales\s*tax\b|\bIRS\s*withholding\b|\bbackup\s*withholding\b/i,
  /\blevy\b|\bgarnish/i,
]

/** Interchange proper — what the issuing bank is paid. */
const INTERCHANGE_PATTERNS: RegExp[] = [
  /\binterchange\b/i,
  // Global Payments' abbreviation for Interchange Downgrade Fees.
  /\bIDF\b/,
  /\bIC\b(?!\+)/,
  /\bpass[\s-]?through\b/i,
]

/** Card-brand costs that ride alongside interchange, also pass-through. */
const NETWORK_PATTERNS: RegExp[] = [
  /\bdues\s*(&|and)?\s*assessments?\b/i,
  /\bassessments?\b/i,
  /\bNABU\b/i,
  /\bAANF\b/i,
  /\bAPF\b/i,
  /\bnetwork\s*(access|fee|acquirer)\b/i,
  /\bbrand\s*(usage|fee)\b/i,
  /\bcross\s*border\b/i,
  /\bacquirer\s*(processing|brand)\s*fee\b/i,
  /\blicense\s*(volume\s*)?fee\b/i,
  /\bmisuse\b|\bintegrity\s*fee\b/i,
]

/** The processor's percentage markup over cost. */
const MARKUP_PATTERNS: RegExp[] = [
  /\bbasis\s*points?\b/i,
  // Worldpay's fee summary bills its own charge as a bare "Processing Fees"
  // line alongside "Interchange Fees" and "Other Fees". Anchored, so
  // "Transaction Processing Fee" still reads as a per-item charge.
  /^processing\s+fees?$/i,
  /\bdiscount\s*(rate|fee)?\b/i,
  /\bmarkup\b/i,
  /\bqualified\s*(fee|rate)\b/i,
  /\bnon[\s-]*qualified\b/i,
  /\bmid[\s-]*qualified\b/i,
  /\bsurcharge\s*(rate|fee)\b/i,
  /\bbill\s*back\b/i,
]

/** The processor's per-transaction markup. */
const TRANSACTION_PATTERNS: RegExp[] = [
  /\bper\s*item\b/i,
  /\btransaction\s*fee\b/i,
  /\bauth(orization)?\s*fee\b/i,
  /\bbatch\s*(fee|header)\b/i,
  /\bcapture\s*fee\b/i,
  /\bdecline(d)?\s*(auth)?\s*fee\b/i,
  /\bvoice\s*auth\b/i,
  /\btransaction\s+processing\b/i,
  /\bsettlement\s+fee\b/i,
]

/** Recurring processor charges that do not scale with volume. */
const MONTHLY_PATTERNS: RegExp[] = [
  /\bmonthly\b/i,
  /\bstatement\s*fee\b/i,
  /\bservice\s*fee\b/i,
  /\bPCI\b/i,
  /\bgateway\b/i,
  /\bminimum\b/i,
  /\bmembership\b|\bannual\b/i,
  /\bregulatory\b|\bcompliance\b/i,
  /\bequipment\b|\bterminal\b|\blease\b/i,
  /\bIRS\s*regulatory\s*product\b/i,
  /\bservice\s+costs?\b/i,
]

/** One-off credits and true-ups that will not repeat next month. */
const ONE_TIME_PATTERNS: RegExp[] = [
  /adjustment/i,
  // Only a trailing "credit" — "Visa Credit Interchange Fee" is a card
  // product, not a credit memo.
  /\bcredits?\s*$/i,
  /\b(goodwill|courtesy|billing)\s+credit/i,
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

  // A base amount matching a non-card deposit row is decisive: the fee is
  // literally charged on that volume.
  for (const v of nonCard) {
    if (
      baseAmount !== null &&
      Math.abs(baseAmount - v.amount) < CENTS &&
      (count === null || count === v.count)
    ) {
      return {
        category: 'noncard',
        reason: `Base amount matches the ${v.label} deposit line exactly — this fee is charged on ${v.label.toLowerCase()} volume, not cards.`,
      }
    }
  }

  // Account-level fees are settled before the weaker count-only match below,
  // so a "Monthly Service Fee" with a count of 1 is not mistaken for an ACH
  // fee just because some non-card deposit row also has a count of 1.
  for (const re of ACCOUNT_FEE_PATTERNS) {
    if (re.test(label)) {
      return {
        category: 'account',
        reason: 'Account-level fee — charged monthly regardless of card volume.',
      }
    }
  }

  // Matching on count alone is circumstantial, so it only applies when the
  // count is not also shared with a card deposit row and is not simply 1.
  const cardCounts = new Set(volumes.filter((v) => v.isCard).map((v) => v.count))
  for (const v of nonCard) {
    if (
      count !== null &&
      count === v.count &&
      count > 1 &&
      baseAmount === null &&
      !cardCounts.has(count)
    ) {
      return {
        category: 'noncard',
        reason: `Item count matches the ${v.label} deposit line — assessed on ${v.label.toLowerCase()} transactions.`,
      }
    }
  }

  return {
    category: 'card',
    reason: 'Card processing fee.',
  }
}

/**
 * Sorts a fee into the interchange / network / markup breakdown.
 *
 * Order is deliberate: things that are not processing costs leave first, then
 * pass-through card costs, then the processor's own pricing. A fee already
 * known to be ACH or check keeps that answer.
 */
export function classifyBucket(
  label: string,
  category: FeeCategory,
): { bucket: CostBucket; reason: string } {
  if (category === 'noncard') {
    return { bucket: 'noncard', reason: 'ACH or check fee — outside a card quote.' }
  }
  if (NOT_A_PROCESSING_COST.some((re) => re.test(label))) {
    return {
      bucket: 'excluded',
      reason:
        'Not a card processing cost — excluded so it cannot inflate the current cost.',
    }
  }
  if (INTERCHANGE_PATTERNS.some((re) => re.test(label))) {
    return {
      bucket: 'interchange',
      reason: 'Interchange — set by the card brands and identical for every processor.',
    }
  }
  if (NETWORK_PATTERNS.some((re) => re.test(label))) {
    return {
      bucket: 'network',
      reason: 'Card brand / network fee — pass-through, the same on any processor.',
    }
  }
  if (MARKUP_PATTERNS.some((re) => re.test(label))) {
    return { bucket: 'markup', reason: "The processor's markup over cost." }
  }
  if (TRANSACTION_PATTERNS.some((re) => re.test(label))) {
    return { bucket: 'transaction', reason: "The processor's per-transaction charge." }
  }
  if (MONTHLY_PATTERNS.some((re) => re.test(label))) {
    return { bucket: 'monthly', reason: 'Recurring processor fee.' }
  }
  return { bucket: 'other-processing', reason: 'Processor fee.' }
}

/**
 * Works out how the current processor prices the account.
 *
 * Itemised interchange alongside a separate markup is interchange-plus; a
 * qualified / mid / non-qualified split is tiered; a single blended percentage
 * with nothing else is flat rate.
 */
export function detectPricingModel(
  fees: FeeLine[],
  interchangeDisclosed: boolean,
): { model: PricingModel; reason: string } {
  const labels = fees.map((f) => f.label).join(' | ')

  if (/\bdual\s*pric|cash\s*discount/i.test(labels)) {
    return { model: 'dual-pricing', reason: 'The statement names a dual pricing or cash discount program.' }
  }
  if (/\benhanced\s*bill\s*back\b/i.test(labels)) {
    return { model: 'enhanced-billback', reason: 'The statement names enhanced billback.' }
  }
  if (/\bbill\s*back\b/i.test(labels)) {
    return { model: 'billback', reason: 'The statement names billback pricing.' }
  }

  const tiered =
    /\bnon[\s-]*qualified\b/i.test(labels) ||
    /\bmid[\s-]*qualified\b/i.test(labels)
  if (tiered) {
    return {
      model: 'tiered',
      reason:
        'Fees are split into qualified and non-qualified tiers, which is tiered pricing rather than pass-through.',
    }
  }

  if (interchangeDisclosed) {
    return {
      model: 'interchange-plus',
      reason:
        'Interchange is itemised by card program with the markup billed separately.',
    }
  }

  const hasBlendedRate = fees.some((f) => f.bucket === 'markup')
  if (hasBlendedRate) {
    return {
      model: 'flat-rate',
      reason:
        'A single blended rate is charged with no interchange detail disclosed.',
    }
  }

  return { model: 'unknown', reason: 'Not enough detail on the statement to tell.' }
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

  const buckets: Record<string, number> = {
    interchange: 0,
    network: 0,
    markup: 0,
    transaction: 0,
    monthly: 0,
    'other-processing': 0,
    excluded: 0,
  }

  for (const line of statement.fees) {
    const category = categoryOf(line)
    if (category === 'noncard') {
      nonCardFees += line.amount
      continue
    }
    if (line.bucket === 'excluded') {
      // A refund or chargeback is money moving, not a fee for accepting a
      // card. Leaving it in would invent savings.
      buckets.excluded += line.amount
      continue
    }
    if (line.bucket in buckets) buckets[line.bucket] += line.amount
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

  // Interchange usually lives in its own itemised section rather than as a fee
  // line, so the ledger is the authority when the statement disclosed it.
  const ledgerInterchange = (statement.interchangeRows ?? []).reduce(
    (sum, r) => sum + (r.interchangeCost ?? 0),
    0,
  )
  const interchange =
    buckets.interchange > 0 ? buckets.interchange : ledgerInterchange
  const cardCost = interchange + buckets.network
  const processorCost =
    buckets.markup +
    buckets.transaction +
    buckets.monthly +
    buckets['other-processing']
  // Only trust the split when the statement actually itemised interchange —
  // otherwise a quote against markup alone would be built on a guess.
  const costSplitAvailable = interchange > 0

  // When interchange is itemised in its own section rather than as a fee line,
  // it is still part of what the merchant paid — without it the total cost
  // comes out short and the processor's share reads as zero.
  const interchangeOutsideFees = buckets.interchange === 0 ? ledgerInterchange : 0
  const cardFees = cardOnlyFees + accountFees + interchangeOutsideFees
  const recurringCardFees =
    recurringCardOnly + recurringAccount + interchangeOutsideFees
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
    interchange,
    networkFees: buckets.network,
    cardCost,
    processorMarkup: buckets.markup,
    transactionMarkup: buckets.transaction,
    monthlyFees: buckets.monthly,
    otherProcessing: buckets['other-processing'],
    processorCost,
    excludedFromCost: buckets.excluded,
    costSplitAvailable,
  }
}
