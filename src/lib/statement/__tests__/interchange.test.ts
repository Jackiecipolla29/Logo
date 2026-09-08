import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse as parseGeneric } from '../parsers/generic'
import { summarize } from '../classify'
import { buildLedger, parseInterchangeRows } from '../interchangeRows'
import {
  CARD_BRAND_LABELS,
  CARD_TYPE_GROUP_LABELS,
  PROCESSING_METHOD_LABELS,
  interpret,
  detectCardBrand,
} from '../../interchange'
import { calcProposal } from '../../pricing'
import { DEFAULT_COST_BASIS } from '../../costBasis'

const fixture = readFileSync(
  join(__dirname, 'interchange-plus-sample.txt'),
  'utf8',
)

const labels = {
  brand: CARD_BRAND_LABELS,
  type: CARD_TYPE_GROUP_LABELS,
  method: PROCESSING_METHOD_LABELS,
}

describe('brand abbreviations', () => {
  it('reads every abbreviation processors use', () => {
    for (const [text, brand] of [
      ['VI CPS RETAIL', 'visa'],
      ['VS SIGNATURE', 'visa'],
      ['VISA REWARDS 2', 'visa'],
      ['MC WORLD ELITE', 'mastercard'],
      ['MCRD MERIT III', 'mastercard'],
      ['MASTERCARD DEBIT', 'mastercard'],
      ['DS PSL RETAIL', 'discover'],
      ['DISC COMMERCIAL', 'discover'],
      ['AX OPTBLUE', 'amex'],
      ['AMEX CORPORATE', 'amex'],
      ['AMERICAN EXPRESS DIRECT', 'amex'],
    ] as const) {
      expect(detectCardBrand(text), text).toBe(brand)
    }
  })
})

describe('interpretation', () => {
  it('keeps the original wording and adds a reading beside it', () => {
    const read = interpret('MC WE CNP')
    expect(read.brand).toBe('mastercard')
    expect(read.programName).toBe('Mastercard World Elite')
    expect(read.cardType).toBe('world-elite')
    expect(read.method).toBe('card-not-present')
    expect(read.methodProvenance).toBe('stated')
  })

  it('prefers the longer, more specific program', () => {
    expect(interpret('MC WORLD ELITE').programName).toBe(
      'Mastercard World Elite',
    )
    expect(interpret('MC WORLD').programName).toBe('Mastercard World')
  })

  it('does not guess a processing method it cannot support', () => {
    // Nothing in "Signature Preferred" says how the card was presented.
    const read = interpret('VI SIGNATURE PREFERRED')
    expect(read.cardType).toBe('preferred')
    expect(read.method).toBe('unknown')
    expect(read.methodProvenance).toBe('unknown')
  })

  it('classifies nothing it does not recognise', () => {
    const read = interpret('SOME UNKNOWN PROGRAM 47B')
    expect(read.programName).toBeNull()
    expect(read.cardType).toBe('unknown')
    expect(read.method).toBe('unknown')
  })
})

describe('interchange ledger', () => {
  const { rows, disclosed } = parseInterchangeRows(fixture)
  const ledger = buildLedger(rows, disclosed, labels)

  it('preserves every interchange row rather than collapsing them', () => {
    expect(disclosed).toBe(true)
    expect(rows).toHaveLength(9)
    expect(rows.map((r) => r.originalDescription)).toContain('VI CPS RETAIL 2')
  })

  it('reads rate, per item, count, volume and cost off each row', () => {
    const row = rows.find((r) => r.originalDescription === 'VI CPS RETAIL 2')!
    expect(row.brand).toBe('visa')
    expect(row.programName).toBe('CPS/Retail 2')
    expect(row.cardType).toBe('consumer-credit')
    expect(row.method).toBe('card-present')
    expect(row.transactions).toBe(182)
    expect(row.volume).toBeCloseTo(14822.4, 2)
    expect(row.ratePct).toBeCloseTo(1.51, 2)
    expect(row.perItem).toBeCloseTo(0.1, 2)
    expect(row.interchangeCost).toBeCloseTo(242.12, 2)
    expect(row.rateProvenance).toBe('stated')
    expect(row.confidence).toBe('high')
  })

  it('totals by brand', () => {
    const visa = ledger.byBrand.find((b) => b.brand === 'visa')!
    expect(visa.volume).toBeCloseTo(119773.4, 2)
    expect(visa.transactions).toBe(916)
    expect(visa.interchange).toBeCloseTo(1349.49, 2)

    const amex = ledger.byBrand.find((b) => b.brand === 'amex')!
    expect(amex.interchange).toBeCloseTo(333.9, 2)

    expect(ledger.totalInterchange).toBeCloseTo(2964.45, 2)
    expect(ledger.effectiveRate).toBeCloseTo(1.35, 2)
  })

  it('builds a card mix an agent can read off', () => {
    const visa = ledger.brandMix.find((m) => m.key === 'visa')!
    expect(visa.share).toBeCloseTo(54.6, 1)
    const debit = ledger.typeMix.find((m) => m.key === 'debit')!
    expect(debit.share).toBeCloseTo(47.6, 1)
    // Debit is nearly half the volume, which is why this account's blended
    // interchange sits well under 2%.
    expect(debit.averageRate).toBeLessThan(1)
  })

  it('reports acceptance only for rows that actually state it', () => {
    const cp = ledger.acceptanceMix.find((m) => m.key === 'card-present')
    expect(cp?.share).toBeCloseTo(86, 0)
    expect(ledger.acceptanceMix.some((m) => m.key === 'unknown')).toBe(false)
  })
})

describe('cost split', () => {
  const parsed = parseGeneric(fixture)
  const totals = summarize(parsed)

  it('does not double-count interchange rows as deposits', () => {
    expect(totals.cardVolume).toBeCloseTo(219373.59, 2)
    expect(totals.cardTxns).toBe(1712)
  })

  it('separates pass-through card cost from processor cost', () => {
    expect(totals.interchange).toBeCloseTo(2964.45, 2)
    expect(totals.networkFees).toBeCloseTo(369.24, 2)
    expect(totals.cardCost).toBeCloseTo(3333.69, 2)
    expect(totals.processorMarkup).toBeCloseTo(875, 2)
    expect(totals.transactionMarkup).toBeCloseTo(160, 2)
    expect(totals.monthlyFees).toBeCloseTo(44.95, 2)
    expect(totals.processorCost).toBeCloseTo(1079.95, 2)
    expect(totals.costSplitAvailable).toBe(true)
  })

  it('keeps refunds and chargebacks out of the processing cost', () => {
    expect(totals.excludedFromCost).toBeCloseTo(2390, 2)
    const refunds = parsed.fees.find((f) => /refund/i.test(f.label))
    expect(refunds?.bucket).toBe('excluded')
  })

  it('counts itemised interchange toward what the merchant actually paid', () => {
    // Interchange sits in its own section, not the fee table. Leaving it out
    // made the total cost read short and the processor's share read as zero.
    expect(totals.cardFees).toBeCloseTo(4413.64, 2)
    expect(totals.cardFees).toBeCloseTo(totals.cardCost + totals.processorCost, 2)
  })

  it('recognises interchange-plus pricing', () => {
    expect(parsed.pricingModel).toBe('interchange-plus')
  })
})

describe('savings come from processor cost, never interchange', () => {
  const parsed = parseGeneric(fixture)
  const t = summarize(parsed)

  const quote = calcProposal(
    {
      volume: String(t.cardVolume),
      fees: String(t.cardCost + t.processorCost),
      txns: String(t.cardTxns),
      cardCost: String(t.cardCost),
    },
    {
      type: 'ic',
      markup: '0.25',
      item: '0.07',
      monthly: '9.95',
      equipment: '',
      dualPct: '',
    },
    DEFAULT_COST_BASIS,
  )

  it('holds card cost identical on both sides', () => {
    expect(quote.cardCostStated).toBe(true)
    expect(quote.cardCost).toBeCloseTo(3333.69, 2)
  })

  it('saves only the difference in processor cost', () => {
    expect(quote.currentProcessorCost).toBeCloseTo(1079.95, 2)
    // 219,373.59 x 0.25% + 1,712 x $0.07 + $9.95
    expect(quote.uscsProcessorCost).toBeCloseTo(678.22, 2)
    expect(quote.processorSavings).toBeCloseTo(401.73, 2)
    // The headline saving equals the processor-cost saving exactly — no part
    // of it comes from interchange.
    expect(quote.savings).toBeCloseTo(quote.processorSavings, 2)
  })

  it('falls back to an estimate when interchange was never disclosed', () => {
    const est = calcProposal(
      { volume: '100000', fees: '3000', txns: '1000' },
      {
        type: 'ic',
        markup: '0.25',
        item: '0.07',
        monthly: '9.95',
        equipment: '',
        dualPct: '',
      },
      DEFAULT_COST_BASIS,
    )
    expect(est.cardCostStated).toBe(false)
    expect(est.cardCost).toBeCloseTo(1769.5, 2)
  })
})

describe('a statement with no interchange detail', () => {
  it('says so instead of inventing card-level rows', () => {
    const text = [
      'Amount Processed $100,000.00',
      'Total Fees Charged $2,900.00',
      'Visa 900 $100,000.00',
      'Discount Fee 900 $2,900.00',
    ].join('\n')
    const parsed = parseGeneric(text)
    expect(parsed.interchangeDisclosed).toBe(false)
    expect(parsed.interchangeRows).toHaveLength(0)
    expect(parsed.pricingModel).toBe('flat-rate')
    expect(summarize(parsed).costSplitAvailable).toBe(false)
  })

  it('reads a tiered statement as tiered', () => {
    const text = [
      'Visa 900 $100,000.00',
      'Qualified Discount 700 $1,900.00',
      'Mid-Qualified Surcharge 120 $420.00',
      'Non-Qualified Surcharge 80 $560.00',
    ].join('\n')
    expect(parseGeneric(text).pricingModel).toBe('tiered')
  })
})
