import {
  classifyBucket,
  classifyFee,
  detectBrand,
  detectPricingModel,
  isOneTime,
} from '../classify'
import { parseInterchangeRows } from '../interchangeRows'
import { money } from '../../format'
import { resolveVolume } from '../../statementVolumeMappings'
import type { FeeLine, ParsedStatement, VolumeLine } from '../types'
import {
  MONEY,
  normalizeLines,
  plainMoney,
  readAmount,
  reconcile,
  resolveConvention,
  signAmount,
  slug,
  type RawAmount,
} from './shared'

const TOTAL_FEES_RE = new RegExp(
  String.raw`\b(total fees(?: charged)?|fees charged|total deductions|total discount)\b[^\d$]*(${MONEY})`,
  'i',
)
const TXN_RE = /\b(?:total\s+)?(?:transactions|items|item count|txn count|sales count)\b[^\d]*(\d[\d,]*)/i

/** "Visa 1,204 $52,410.19" — a brand row with a count and an amount. */
const BRAND_ROW_RE = new RegExp(
  String.raw`^(.+?)\s+(\d[\d,]*)\s+(${MONEY})$`,
)
/** "Visa $52,410.19" — a brand row with no count. */
const BRAND_AMOUNT_RE = new RegExp(String.raw`^(.+?)\s+(${MONEY})$`)

const BRAND_LABEL_RE =
  /\b(visa|master\s?card|mc|discover|disc|amex|american express|check|e-?check|ach|eft)\b/i

/**
 * Lines the fee branch should read. Credits and adjustments belong here — they
 * are exactly the lines the one-time detection exists for, and dropping them
 * leaves the effective rate overstated.
 */
const FEE_LABEL_RE =
  /\b(fees?|discount|assessment|surcharge|charge|dues|interchange|markup|pci|monthly|statement|auth\w*|batch|credit|adjustment|chargeback|refunds?|reversal|rebate|processing|settlement|service\s+costs?|setup|per\s+item)\b/i

/**
 * What disqualifies a line from being read as *volume*. Deliberately excludes
 * "credit" and "debit", which name card products — "Visa Credit 1,200
 * $120,000.00" is a deposit row, not a fee.
 */
const NOT_A_VOLUME_RE =
  /\b(fee|discount|assessment|surcharge|charge|dues|interchange|markup|pci|statement|auth|batch|adjustment|chargeback)\b/i

/** Summary rows would double-count against the detail rows beneath them. */
const SUMMARY_ROW_RE = /\b(total|sum of|subtotal|grand)\b/i

/**
 * Best-effort reader for processors we have no dedicated parser for.
 *
 * It looks for labeled totals, brand-keyed volume rows, and fee-shaped lines,
 * then hands everything to the same classifier. Anything it cannot place is
 * reported as a warning rather than silently dropped, so the rep knows to
 * check the numbers against the paper statement.
 */
export function parse(text: string): ParsedStatement {
  const lines = normalizeLines(text)
  const warnings: string[] = []
  const rawAmounts: RawAmount[] = []

  // Which field is the merchant's processing volume differs by processor, and
  // several print a headline that is already net of fees. Choosing wrong
  // understates volume and inflates every rate the app reports.
  const volume = resolveVolume(lines)
  let statedGrossVolume: number | undefined =
    volume.processingVolume ?? undefined
  // Interchange detail is read first so its rows cannot be picked up a second
  // time as deposits or fees.
  const interchange = parseInterchangeRows(text)
  const volumes: VolumeLine[] = []
  const fees: FeeLine[] = []

  let statedTotalFees: number | undefined
  let statedTxns: number | undefined = volume.transactionCount ?? undefined

  const alreadyRead = new Set([...interchange.consumed, ...volume.consumedLines])

  for (const line of lines) {
    // The statement's own totals are read off every line, consumed or not:
    // they are what the parsed rows get reconciled against, and a statement
    // whose only fee figure is its total still has to produce one fee line.
    if (statedTotalFees === undefined) {
      const m = TOTAL_FEES_RE.exec(line)
      if (m) statedTotalFees = plainMoney(m[2])
    }
    // Only guess at a count when the processor mapping did not name one.
    if (statedTxns === undefined) {
      const m = TXN_RE.exec(line)
      if (m) statedTxns = parseInt(m[1].replace(/,/g, ''), 10)
    }

    // Lines already read as a summary total or as interchange detail must not
    // be read a second time as an individual fee.
    if (alreadyRead.has(line)) continue

    if (
      BRAND_LABEL_RE.test(line) &&
      !NOT_A_VOLUME_RE.test(line) &&
      !SUMMARY_ROW_RE.test(line)
    ) {
      const withCount = BRAND_ROW_RE.exec(line)
      const noCount = withCount ? null : BRAND_AMOUNT_RE.exec(line)
      const label = (withCount?.[1] ?? noCount?.[1] ?? '').trim()
      if (label && BRAND_LABEL_RE.test(label)) {
        const { brand, isCard } = detectBrand(label)
        volumes.push({
          id: slug('vol', volumes.length),
          label,
          brand,
          isCard,
          count: withCount ? parseInt(withCount[2].replace(/,/g, ''), 10) : 0,
          amount: plainMoney(withCount ? withCount[3] : (noCount?.[2] ?? '0')),
        })
        continue
      }
    }

    if (FEE_LABEL_RE.test(line)) {
      // "Discount Rate  1712  $219,373.59  $875.00" — count, the volume it was
      // charged on, then the fee. Try that shape before the simpler one so the
      // base amount does not end up glued onto the label.
      const withBase = new RegExp(
        String.raw`^(.+?)\s+(\d[\d,]*)\s+(${MONEY})\s+(${MONEY})$`,
      ).exec(line)
      const m = withBase
        ? [withBase[0], withBase[1], withBase[2], withBase[4]]
        : new RegExp(String.raw`^(.+?)(?:\s+(\d[\d,]*))?\s+(${MONEY})$`).exec(line)
      if (m) {
        const label = m[1].trim()
        if (SUMMARY_ROW_RE.test(label)) continue
        rawAmounts.push(readAmount(m[3]))
        fees.push({
          id: slug('fee', fees.length),
          label,
          count: m[2] ? parseInt(m[2].replace(/,/g, ''), 10) : null,
          baseAmount: withBase ? plainMoney(withBase[3]) : null,
          amount: 0,
          category: 'card',
          bucket: 'other-processing',
          reason: '',
          oneTime: isOneTime(label),
        })
      }
    }
  }

  // Per-item pricing and per-authorization cost both need a transaction count.
  // When the deposit rows carry none, spread the statement's stated count
  // across the card rows by volume rather than quoting against zero items.
  const cardVolumes = volumes.filter((v) => v.isCard)
  const cardCount = cardVolumes.reduce((sum, v) => sum + v.count, 0)
  const cardAmount = cardVolumes.reduce((sum, v) => sum + v.amount, 0)
  if (cardCount === 0 && statedTxns && cardAmount > 0) {
    let assigned = 0
    cardVolumes.forEach((v, i) => {
      const share =
        i === cardVolumes.length - 1
          ? statedTxns - assigned
          : Math.round(statedTxns * (v.amount / cardAmount))
      v.count = share
      assigned += share
    })
  }

  const convention = resolveConvention(rawAmounts, statedTotalFees)
  fees.forEach((fee, i) => {
    fee.amount = signAmount(rawAmounts[i], convention)
  })

  for (const fee of fees) {
    const { category, reason } = classifyFee(
      fee.label,
      fee.count,
      fee.baseAmount,
      volumes,
    )
    fee.category = category
    fee.reason = reason
    const { bucket, reason: bucketReason } = classifyBucket(fee.label, category)
    fee.bucket = bucket
    if (bucket === 'excluded' || bucket === 'interchange' || bucket === 'network') {
      fee.reason = bucketReason
    }
  }

  const pricing = detectPricingModel(fees, interchange.disclosed)

  // When we found a stated total but no itemised fees, keep the total so the
  // quote still has something to work with.
  if (!fees.length && statedTotalFees !== undefined) {
    fees.push({
      id: 'fee-total',
      label: 'Total fees charged',
      count: null,
      baseAmount: null,
      amount: statedTotalFees,
      category: 'card',
      bucket: 'other-processing',
      reason: 'Statement total — no fee detail could be read, so nothing was excluded.',
      oneTime: false,
    })
    warnings.push(
      'Only the fee total could be read. Check for ACH or check fees inside that total before quoting.',
    )
  }

  if (!volumes.length && statedGrossVolume !== undefined) {
    volumes.push({
      id: 'vol-total',
      label: 'Total processed volume',
      brand: 'other',
      isCard: true,
      count: statedTxns ?? 0,
      amount: statedGrossVolume,
      })
    warnings.push(
      'No per-brand deposit detail found — all volume was treated as card volume. Split out any ACH or check volume by hand.',
    )
  }

  // Interchange usually sits in its own section rather than the fee table, so
  // it has to join the fee total before that total is checked against the
  // statement's — otherwise every itemised-interchange statement looks short.
  const interchangeInFees = fees.some((f) => f.bucket === 'interchange')
  const ledgerInterchange = interchange.rows.reduce(
    (sum, r) => sum + (r.interchangeCost ?? 0),
    0,
  )
  const parsedFees =
    fees.reduce((sum, f) => sum + f.amount, 0) +
    (interchangeInFees ? 0 : ledgerInterchange)

  warnings.push(
    ...reconcile(
      volumes.reduce((sum, v) => sum + v.amount, 0),
      parsedFees,
      statedGrossVolume,
      // Several families print their fee total under a label the generic
      // pattern does not catch — "Fees" on Fiserv. The family mapping already
      // found it, so use that rather than skipping the check.
      statedTotalFees ?? volume.financials.processingFees ?? undefined,
    ),
  )

  if (!volumes.length && !fees.length) {
    warnings.push('Nothing could be read from this file. Enter the values manually.')
  }

  if (volume.reviewReason) warnings.push(volume.reviewReason)
  for (const skipped of volume.excluded) {
    warnings.push(
      `Ignored "${skipped.name}" (${money(skipped.amount)}) as volume — ${skipped.because}`,
    )
  }

  return {
    processor:
      volume.family !== 'generic'
        ? volume.familyName
        : 'Unrecognized format',
    volume,
    volumes,
    fees,
    statedGrossVolume,
    statedTotalFees,
    warnings,
    interchangeRows: interchange.rows,
    interchangeDisclosed: interchange.disclosed,
    pricingModel: pricing.model,
    pricingModelReason: pricing.reason,
  }
}
