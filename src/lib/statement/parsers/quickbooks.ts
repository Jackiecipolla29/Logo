import {
  classifyBucket,
  classifyFee,
  detectBrand,
  detectPricingModel,
  isOneTime,
} from '../classify'
import { parseInterchangeRows } from '../interchangeRows'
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

export function matches(text: string): boolean {
  return (
    /Deposit Summary/i.test(text) &&
    /Fee Summary/i.test(text) &&
    (/Merchant Account Number/i.test(text) || /Aggregated Fee Percentage/i.test(text))
  )
}

/** "Amex Direct 9 $17,665.69 0 $0.00 9 $17,665.69" */
const DEPOSIT_RE = new RegExp(
  String.raw`^(.+?)\s+(\d+)\s+(${MONEY})\s+(\d+)\s+(${MONEY})\s+(\d+)\s+(${MONEY})$`,
)

/** "Non-Qualified Fee - Sale Txn @ 3.96% 25 $51,164.43 ($2,026.10)" */
const FEE_RE = new RegExp(
  String.raw`^(.+?)\s+(\d+)\s+(${MONEY})(?:\s+(${MONEY}))?$`,
)

// Text extractors disagree on whether the account number and the period land
// on the same visual line, so each is matched independently.
const ACCOUNT_AND_PERIOD_RE =
  /^(\d{8,})\s+(\w{3} \d{1,2},? \d{4}\s+to\s+\w{3} \d{1,2},? \d{4})$/i
const ACCOUNT_ONLY_RE = /^(\d{10,})$/
const PERIOD_ONLY_RE =
  /^(\w{3} \d{1,2},? \d{4}\s+to\s+\w{3} \d{1,2},? \d{4})$/i
const OVERALL_RE = new RegExp(String.raw`^(${MONEY})\s+(${MONEY})\s+(${MONEY})$`)

const SKIP_ROW = /^(Date|Fee Type|Deposit Type|Total|Sum of Fees|Aggregated|Activity|Overall|Important)/i

export function parse(text: string): ParsedStatement {
  const lines = normalizeLines(text)
  const warnings: string[] = []
  // Signs are resolved once the whole fee table is in hand — see below.
  const rawAmounts: RawAmount[] = []
  // Interchange detail is read first so its rows cannot be picked up a second
  // time as deposits or fees.
  const interchange = parseInterchangeRows(text)
  const volumes: VolumeLine[] = []
  const fees: FeeLine[] = []

  let merchantName: string | undefined
  let accountNumber: string | undefined
  let period: string | undefined
  let statedGrossVolume: number | undefined
  let statedTotalFees: number | undefined

  // Section boundaries — the fee and deposit tables share a row shape, so we
  // only read each row inside the section it belongs to.
  let section: 'none' | 'activity' | 'fees' | 'deposits' = 'none'

  lines.forEach((line, i) => {
    if (interchange.consumed.has(line)) return
    if (/^Activity Summary/i.test(line)) return void (section = 'activity')
    if (/^Fee Summary/i.test(line)) return void (section = 'fees')
    if (/^Deposit Summary/i.test(line)) return void (section = 'deposits')
    if (/^Overall Summary/i.test(line)) return void (section = 'none')

    const both = ACCOUNT_AND_PERIOD_RE.exec(line)
    if (both) {
      accountNumber = both[1]
      period = both[2]
      return
    }
    if (!period && PERIOD_ONLY_RE.test(line)) {
      period = line
      return
    }
    if (!accountNumber && ACCOUNT_ONLY_RE.test(line)) {
      accountNumber = line
      return
    }

    // The merchant's own name sits between the processor's contact line and
    // the mailing address.
    if (!merchantName && /^Questions\?/i.test(line) && lines[i + 1]) {
      merchantName = lines[i + 1]
      return
    }

    if (statedGrossVolume === undefined) {
      const overall = OVERALL_RE.exec(line)
      if (overall) {
        statedGrossVolume = plainMoney(overall[1])
        statedTotalFees = plainMoney(overall[2])
        return
      }
    }

    if (/^Sum of Fees/i.test(line)) {
      const m = new RegExp(String.raw`(${MONEY})$`).exec(line)
      if (m) statedTotalFees = plainMoney(m[1])
      return
    }

    if (SKIP_ROW.test(line)) return

    if (section === 'deposits') {
      const d = DEPOSIT_RE.exec(line)
      if (d) {
        const label = d[1].trim()
        const { brand, isCard } = detectBrand(label)
        volumes.push({
          id: slug('vol', volumes.length),
          label,
          brand,
          isCard,
          count: parseInt(d[6], 10),
          amount: plainMoney(d[7]),
        })
      }
      return
    }

    if (section === 'fees') {
      const f = FEE_RE.exec(line)
      if (f) {
        const label = f[1].trim()
        const count = parseInt(f[2], 10)
        // Two money columns means base volume then fee; one means fee only.
        const hasBase = f[4] !== undefined
        const baseAmount = hasBase ? plainMoney(f[3]) : null
        rawAmounts.push(readAmount(hasBase ? f[4] : f[3]))
        fees.push({
          id: slug('fee', fees.length),
          label,
          count: Number.isFinite(count) ? count : null,
          baseAmount,
          amount: 0,
          category: 'card',
          bucket: 'other-processing',
          reason: '',
          oneTime: isOneTime(label),
        })
      }
    }
  })

  // Both of these need the whole document: the sign convention is decided by
  // reconciling against the statement's own fee total, and classification
  // cross-references the deposit list.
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

  warnings.push(
    ...reconcile(
      volumes.reduce((sum, v) => sum + v.amount, 0),
      fees.reduce((sum, f) => sum + f.amount, 0),
      statedGrossVolume,
      statedTotalFees,
    ),
  )

  if (!volumes.length) {
    warnings.push(
      'No deposit summary found — card and non-card volume could not be separated automatically.',
    )
  }
  if (!fees.length) {
    warnings.push('No fee detail found — enter the fee total manually.')
  }

  return {
    processor: 'QuickBooks Payments',
    merchantName,
    accountNumber,
    period,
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
