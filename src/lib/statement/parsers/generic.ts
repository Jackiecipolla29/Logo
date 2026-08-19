import { classifyFee, detectBrand, isOneTime } from '../classify'
import type { FeeLine, ParsedStatement, VolumeLine } from '../types'
import {
  MONEY,
  makeMoneyParser,
  normalizeLines,
  plainMoney,
  reconcile,
  slug,
  usesParenthesesForDebits,
} from './shared'

const TOTAL_VOLUME_RE = new RegExp(
  String.raw`\b(amount processed|total volume|gross (?:sales|volume|transaction amount)|net sales|total sales)\b[^\d$]*(${MONEY})`,
  'i',
)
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

const FEE_LABEL_RE =
  /\b(fee|discount|assessment|surcharge|charge|dues|interchange|markup|pci|monthly|statement|auth|batch)\b/i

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
  const parseMoney = makeMoneyParser(usesParenthesesForDebits(text))
  const warnings: string[] = []
  const volumes: VolumeLine[] = []
  const fees: FeeLine[] = []

  let statedGrossVolume: number | undefined
  let statedTotalFees: number | undefined
  let statedTxns: number | undefined

  for (const line of lines) {
    if (statedGrossVolume === undefined) {
      const m = TOTAL_VOLUME_RE.exec(line)
      if (m) statedGrossVolume = plainMoney(m[2])
    }
    if (statedTotalFees === undefined) {
      const m = TOTAL_FEES_RE.exec(line)
      if (m) statedTotalFees = plainMoney(m[2])
    }
    if (statedTxns === undefined) {
      const m = TXN_RE.exec(line)
      if (m) statedTxns = parseInt(m[1].replace(/,/g, ''), 10)
    }

    if (BRAND_LABEL_RE.test(line) && !FEE_LABEL_RE.test(line)) {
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
      const m = new RegExp(String.raw`^(.+?)(?:\s+(\d[\d,]*))?\s+(${MONEY})$`).exec(line)
      if (m) {
        const label = m[1].trim()
        if (/total|sum of|subtotal/i.test(label)) continue
        fees.push({
          id: slug('fee', fees.length),
          label,
          count: m[2] ? parseInt(m[2].replace(/,/g, ''), 10) : null,
          baseAmount: null,
          amount: parseMoney(m[3]),
          category: 'card',
          reason: '',
          oneTime: isOneTime(label),
        })
      }
    }
  }

  for (const fee of fees) {
    const { category, reason } = classifyFee(
      fee.label,
      fee.count,
      fee.baseAmount,
      volumes,
    )
    fee.category = category
    fee.reason = reason
  }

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

  warnings.push(
    ...reconcile(
      volumes.reduce((sum, v) => sum + v.amount, 0),
      fees.reduce((sum, f) => sum + f.amount, 0),
      statedGrossVolume,
      statedTotalFees,
    ),
  )

  if (!volumes.length && !fees.length) {
    warnings.push('Nothing could be read from this file. Enter the values manually.')
  }

  return {
    processor: 'Unrecognized format',
    volumes,
    fees,
    statedGrossVolume,
    statedTotalFees,
    warnings,
  }
}
