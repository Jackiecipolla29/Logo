import {
  acceptanceOf,
  cardTypeGroup,
  interpret,
  type Acceptance,
  type CardBrand,
  type CardType,
  type CardTypeGroup,
  type InterchangeRow,
  type ProcessingMethod,
} from '../interchange'
import { normalizeLines, plainMoney } from './parsers/shared'

const MONEY = String.raw`\$?-?[\d,]+\.\d{2}`
const PCT = String.raw`\d+\.\d{2,5}\s*%?`
const INT = String.raw`\d[\d,]*`

/**
 * An interchange row as processors actually print it. Column order varies, so
 * these run in order of specificity and the first that fits wins.
 *
 * The shapes below cover the common layouts:
 *   DESC  COUNT  VOLUME  RATE%  PERITEM  COST
 *   DESC  COUNT  VOLUME  RATE%  COST
 *   DESC  VOLUME  RATE%  PERITEM  COST
 *   DESC  COUNT  VOLUME  COST
 */
const ROW_PATTERNS: Array<{ re: RegExp; fields: string[] }> = [
  {
    re: new RegExp(`^(.+?)\\s+(${INT})\\s+(${MONEY})\\s+(${PCT})\\s+(${MONEY})\\s+(${MONEY})$`),
    fields: ['desc', 'count', 'volume', 'rate', 'perItem', 'cost'],
  },
  {
    re: new RegExp(`^(.+?)\\s+(${INT})\\s+(${MONEY})\\s+(${PCT})\\s+(${MONEY})$`),
    fields: ['desc', 'count', 'volume', 'rate', 'cost'],
  },
  {
    re: new RegExp(`^(.+?)\\s+(${MONEY})\\s+(${PCT})\\s+(${MONEY})\\s+(${MONEY})$`),
    fields: ['desc', 'volume', 'rate', 'perItem', 'cost'],
  },
  {
    re: new RegExp(`^(.+?)\\s+(${INT})\\s+(${MONEY})\\s+(${MONEY})$`),
    fields: ['desc', 'count', 'volume', 'cost'],
  },
]

/** Lines that look like rows but are section headings, totals, or fee lines. */
const NOT_A_ROW =
  /\b(total|subtotal|sum of|grand|page|statement|summary|description|qty|quantity|amount|volume|rate|per item)\b/i

/**
 * Only descriptions that plausibly name a card program become ledger rows.
 * Without this the fee table would be swallowed as interchange.
 */
const LOOKS_LIKE_PROGRAM =
  /\b(VISA|VI|VS|MASTERCARD|MASTER\s*CARD|MCRD|MC|DISCOVER|DISC|DS|AMEX|AMERICAN\s*EXPRESS|AXP|AX|CPS|PSL|MERIT|WORLD|SIGNATURE|INFINITE|REWARDS|BUSINESS|CORPORATE|PURCHAS|COMMERCIAL|DEBIT|CREDIT|OPT\s*BLUE|OPTBLUE|MAESTRO|INTERLINK|UCAF|GSA|ELITE|PREFERRED|RETAIL|ECOMM|E-COMM|KEY|CNP)\b/i

function pct(token: string): number {
  return parseFloat(token.replace(/[^0-9.]/g, '')) || 0
}

export interface InterchangeParseResult {
  rows: InterchangeRow[]
  /** True when the statement actually itemised interchange by card program. */
  disclosed: boolean
  /**
   * The exact lines consumed as interchange detail. The volume and fee passes
   * skip these — an interchange row read a second time as a deposit would
   * double-count the merchant's card volume.
   */
  consumed: Set<string>
}

/**
 * Reads every interchange line the statement provides.
 *
 * The original wording is preserved verbatim on every row — normalization is
 * additive, never a replacement, so an agent can always show a merchant what
 * the processor actually printed.
 */
export function parseInterchangeRows(text: string): InterchangeParseResult {
  const lines = normalizeLines(text)
  const rows: InterchangeRow[] = []
  const consumed = new Set<string>()

  // Track the page so a row can be traced back to the paper statement.
  let page = 1

  lines.forEach((line) => {
    const pageMatch = /^page\s+(\d+)\b/i.exec(line)
    if (pageMatch) {
      page = parseInt(pageMatch[1], 10)
      return
    }
    if (NOT_A_ROW.test(line)) return
    if (!LOOKS_LIKE_PROGRAM.test(line)) return

    for (const { re, fields } of ROW_PATTERNS) {
      const m = re.exec(line)
      if (!m) continue

      const get = (name: string): string | null => {
        const i = fields.indexOf(name)
        return i === -1 ? null : m[i + 1]
      }

      const description = (get('desc') ?? '').trim()
      if (!description || !LOOKS_LIKE_PROGRAM.test(description)) break

      const read = interpret(description)
      // A row with no recognisable brand is not interchange.
      if (!read.brand) break

      const countRaw = get('count')
      const volumeRaw = get('volume')
      const rateRaw = get('rate')
      const perItemRaw = get('perItem')
      const costRaw = get('cost')

      const transactions = countRaw
        ? parseInt(countRaw.replace(/,/g, ''), 10)
        : null
      const volume = volumeRaw ? plainMoney(volumeRaw) : null
      const cost = costRaw ? plainMoney(costRaw) : null
      const ratePct = rateRaw ? pct(rateRaw) : null
      const perItem = perItemRaw ? plainMoney(perItemRaw) : null

      rows.push({
        id: `ic-${rows.length}`,
        brand: read.brand,
        originalDescription: description,
        programName: read.programName,
        cardType: read.cardType,
        method: read.method,
        transactions,
        volume,
        ratePct,
        perItem,
        interchangeCost: cost,
        // Only ever derived — never presented as the statement's rate.
        derivedRatePct:
          volume && cost !== null ? (cost / volume) * 100 : null,
        effectiveRate: volume && cost !== null ? (cost / volume) * 100 : null,
        page,
        // A rate printed on the statement is the truth. Where the statement
        // gave only count, volume and cost, say plainly that the percentage
        // shown was worked out here rather than quoted.
        rateProvenance:
          ratePct !== null
            ? 'stated'
            : volume && cost !== null
              ? 'derived'
              : 'unknown',
        typeProvenance: read.typeProvenance,
        methodProvenance: read.methodProvenance,
        confidence:
          read.programName && ratePct !== null
            ? 'high'
            : read.programName
              ? 'medium'
              : 'low',
      })
      consumed.add(line)
      break
    }
  })

  return { rows, disclosed: rows.length > 0, consumed }
}

// ---------------------------------------------------------------------------
// Ledger rollups
// ---------------------------------------------------------------------------

export interface BrandTotal {
  brand: CardBrand
  volume: number
  transactions: number
  interchange: number
  rows: InterchangeRow[]
  /** Interchange / volume, as a percentage. */
  effectiveRate: number
}

export interface MixSlice {
  key: string
  label: string
  volume: number
  transactions: number
  share: number
  interchange: number
  /** Volume / transactions. */
  averageTicket: number
  /** Interchange / volume, as a percentage. */
  averageRate: number
}

export interface InterchangeLedger {
  rows: InterchangeRow[]
  disclosed: boolean
  byBrand: BrandTotal[]
  totalVolume: number
  totalTransactions: number
  totalInterchange: number
  /** Total interchange / total volume. */
  effectiveRate: number
  brandMix: MixSlice[]
  typeMix: MixSlice[]
  methodMix: MixSlice[]
  acceptanceMix: MixSlice[]
}

const BRAND_ORDER: CardBrand[] = ['visa', 'mastercard', 'discover', 'amex']

function slice(
  key: string,
  label: string,
  rows: InterchangeRow[],
  totalVolume: number,
): MixSlice {
  const volume = rows.reduce((s, r) => s + (r.volume ?? 0), 0)
  const transactions = rows.reduce((s, r) => s + (r.transactions ?? 0), 0)
  const interchange = rows.reduce((s, r) => s + (r.interchangeCost ?? 0), 0)
  return {
    key,
    label,
    volume,
    transactions,
    interchange,
    share: totalVolume ? (volume / totalVolume) * 100 : 0,
    averageTicket: transactions ? volume / transactions : 0,
    averageRate: volume ? (interchange / volume) * 100 : 0,
  }
}

function groupBy<K extends string>(
  rows: InterchangeRow[],
  keyOf: (row: InterchangeRow) => K,
): Map<K, InterchangeRow[]> {
  const map = new Map<K, InterchangeRow[]>()
  for (const row of rows) {
    const k = keyOf(row)
    const bucket = map.get(k)
    if (bucket) bucket.push(row)
    else map.set(k, [row])
  }
  return map
}

export function buildLedger(
  rows: InterchangeRow[],
  disclosed: boolean,
  labels: {
    brand: Record<CardBrand, string>
    type: Record<CardTypeGroup, string>
    method: Record<ProcessingMethod, string>
  },
): InterchangeLedger {
  const totalVolume = rows.reduce((s, r) => s + (r.volume ?? 0), 0)
  const totalTransactions = rows.reduce((s, r) => s + (r.transactions ?? 0), 0)
  const totalInterchange = rows.reduce((s, r) => s + (r.interchangeCost ?? 0), 0)

  const byBrandMap = groupBy<CardBrand>(rows, (r) => r.brand)
  const byBrand: BrandTotal[] = BRAND_ORDER.filter((b) => byBrandMap.has(b)).map(
    (brand) => {
      const brandRows = byBrandMap.get(brand)!
      const volume = brandRows.reduce((s, r) => s + (r.volume ?? 0), 0)
      const interchange = brandRows.reduce(
        (s, r) => s + (r.interchangeCost ?? 0),
        0,
      )
      return {
        brand,
        rows: brandRows,
        volume,
        transactions: brandRows.reduce((s, r) => s + (r.transactions ?? 0), 0),
        interchange,
        effectiveRate: volume ? (interchange / volume) * 100 : 0,
      }
    },
  )

  const typeMap = groupBy<CardTypeGroup>(rows, (r) => cardTypeGroup(r.cardType))
  const methodMap = groupBy<ProcessingMethod>(rows, (r) => r.method)
  const acceptanceMap = groupBy<Acceptance>(rows, (r) => acceptanceOf(r.method))

  const acceptanceLabels: Record<Acceptance, string> = {
    'card-present': 'Card Present',
    'card-not-present': 'Card Not Present',
    unknown: 'Not stated',
  }

  return {
    rows,
    disclosed,
    byBrand,
    totalVolume,
    totalTransactions,
    totalInterchange,
    effectiveRate: totalVolume ? (totalInterchange / totalVolume) * 100 : 0,
    brandMix: byBrand.map((b) =>
      slice(b.brand, labels.brand[b.brand], b.rows, totalVolume),
    ),
    typeMix: [...typeMap.entries()]
      .map(([k, rs]) => slice(k, labels.type[k], rs, totalVolume))
      .sort((a, b) => b.volume - a.volume),
    methodMix: [...methodMap.entries()]
      .filter(([k]) => k !== 'unknown')
      .map(([k, rs]) => slice(k, labels.method[k], rs, totalVolume))
      .sort((a, b) => b.volume - a.volume),
    acceptanceMix: [...acceptanceMap.entries()]
      .filter(([k]) => k !== 'unknown')
      .map(([k, rs]) => slice(k, acceptanceLabels[k], rs, totalVolume))
      .sort((a, b) => b.volume - a.volume),
  }
}

export type { CardType }
