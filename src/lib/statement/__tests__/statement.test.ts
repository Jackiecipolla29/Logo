import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse as parseQuickBooks, matches as isQuickBooks } from '../parsers/quickbooks'
import { parse as parseGeneric } from '../parsers/generic'
import { summarize } from '../classify'

const fixture = readFileSync(
  join(__dirname, 'quickbooks-june-2026.txt'),
  'utf8',
)

/**
 * The same statement as pdf.js extracts it in the browser. Its line grouping
 * differs from the fixture above — the account number and statement period end
 * up on separate lines — so both layouts are held to the same expectations.
 */
const pdfjsFixture = readFileSync(
  join(__dirname, 'quickbooks-june-2026.pdfjs.txt'),
  'utf8',
)

describe('QuickBooks Payments statement', () => {
  const parsed = parseQuickBooks(fixture)
  const totals = summarize(parsed)

  it('is recognised by format', () => {
    expect(isQuickBooks(fixture)).toBe(true)
    expect(parsed.processor).toBe('QuickBooks Payments')
  })

  it('reads the account identity', () => {
    expect(parsed.merchantName).toBe('SAMPLE MERCHANT LLC')
    expect(parsed.accountNumber).toBe('5200000000000000')
    expect(parsed.period).toBe('Jun 01 2026 to Jun 30 2026')
  })

  it('reconciles against the statement’s own totals', () => {
    expect(parsed.warnings).toEqual([])
    expect(parsed.statedGrossVolume).toBeCloseTo(159613.12, 2)
    expect(parsed.statedTotalFees).toBeCloseTo(2097.95, 2)
    expect(totals.grossVolume).toBeCloseTo(159613.12, 2)
    expect(totals.totalFees).toBeCloseTo(2097.95, 2)
  })

  it('separates check volume from card volume', () => {
    expect(totals.cardVolume).toBeCloseTo(51164.43, 2)
    expect(totals.cardTxns).toBe(25)
    expect(totals.nonCardVolume).toBeCloseTo(108448.69, 2)
    expect(totals.nonCardTxns).toBe(11)
    expect(totals.hasNonCard).toBe(true)
  })

  it('excludes the check fee that is not labelled as one', () => {
    // "Qualified Fee - Sale txn @ 1%" has nothing in its label to mark it as a
    // check fee; only its base amount matching the Check deposit row gives it
    // away. This is the case the whole cross-reference pass exists for.
    const qualified = parsed.fees.find((f) => /^Qualified Fee/.test(f.label))
    expect(qualified?.category).toBe('noncard')
    expect(qualified?.amount).toBeCloseTo(1084.49, 2)
    expect(totals.nonCardFees).toBeCloseTo(1084.49, 2)
  })

  it('treats the monthly service fee as account-level', () => {
    const monthly = parsed.fees.find((f) => /Monthly Service/.test(f.label))
    expect(monthly?.category).toBe('account')
    expect(totals.accountFees).toBeCloseTo(20, 2)
  })

  it('flags the adjustment credit as one-time', () => {
    const credit = parsed.fees.find((f) => /Adjustment Credit/.test(f.label))
    expect(credit?.oneTime).toBe(true)
    expect(credit?.amount).toBeCloseTo(-1040.74, 2)
    expect(totals.oneTimeAdjustments).toBeCloseTo(-1040.74, 2)
  })

  it('reports the card rate, not the blended rate the statement advertises', () => {
    // The statement prints 1.30% "Aggregated Fee Percentage" across all volume.
    expect(totals.blendedEffectiveRate).toBeCloseTo(1.31, 2)
    // On card volume alone the merchant is really paying 1.98% ...
    expect(totals.cardEffectiveRate).toBeCloseTo(1.98, 2)
    // ... and 4.01% once the one-time credit stops arriving.
    expect(totals.recurringCardRate).toBeCloseTo(4.01, 2)
  })

  it('honours rep overrides', () => {
    const credit = parsed.fees.find((f) => /Adjustment Credit/.test(f.label))!
    const overridden = summarize(parsed, { [credit.id]: 'noncard' })
    expect(overridden.cardFees).toBeCloseTo(2054.2, 2)
  })
})

describe('QuickBooks statement — no interchange detail', () => {
  const parsed = parseQuickBooks(fixture)

  it('says interchange was not provided rather than inventing rows', () => {
    expect(parsed.interchangeDisclosed).toBe(false)
    expect(parsed.interchangeRows).toEqual([])
    expect(summarize(parsed).costSplitAvailable).toBe(false)
  })

  it('reads the qualified / non-qualified split as tiered pricing', () => {
    expect(parsed.pricingModel).toBe('tiered')
  })

  it('buckets the fees it can', () => {
    const bucketOf = (re: RegExp) =>
      parsed.fees.find((f) => re.test(f.label))?.bucket
    expect(bucketOf(/Non-Qualified/)).toBe('markup')
    expect(bucketOf(/Monthly Service/)).toBe('monthly')
    expect(bucketOf(/Card Transaction Fee/)).toBe('transaction')
  })
})

describe('QuickBooks statement, as pdf.js extracts it', () => {
  const parsed = parseQuickBooks(pdfjsFixture)
  const totals = summarize(parsed)

  it('reads the same identity despite the different line layout', () => {
    expect(parsed.merchantName).toBe('SAMPLE MERCHANT LLC')
    expect(parsed.accountNumber).toBe('5200000000000000')
    expect(parsed.period).toBe('Jun 01 2026 to Jun 30 2026')
  })

  it('produces the same figures as the other layout', () => {
    expect(parsed.warnings).toEqual([])
    expect(totals.cardVolume).toBeCloseTo(51164.43, 2)
    expect(totals.cardTxns).toBe(25)
    expect(totals.cardFees).toBeCloseTo(1013.46, 2)
    expect(totals.nonCardVolume).toBeCloseTo(108448.69, 2)
    expect(totals.nonCardFees).toBeCloseTo(1084.49, 2)
    expect(totals.cardEffectiveRate).toBeCloseTo(1.98, 2)
  })
})

describe('fee sign conventions', () => {
  // QuickBooks brackets its debits. Plenty of processors do the opposite.
  // Guessing wrong flips the sign of every fee on the statement.
  it('reads plain-is-a-charge statements without inverting them', () => {
    const text = [
      'Merchant Statement',
      'Amount Processed $250,000.00',
      'Total Fees Charged $5,850.00',
      'Visa 1,200 $150,000.00',
      'Mastercard 800 $100,000.00',
      'Discount Fee 2,000 $5,900.00',
      'Goodwill Credit 1 ($50.00)',
    ].join('\n')

    const totals = summarize(parseGeneric(text))
    expect(totals.cardFees).toBeCloseTo(5850, 2)
    expect(totals.cardEffectiveRate).toBeGreaterThan(0)
  })

  it('still reads bracketed-is-a-charge statements', () => {
    const totals = summarize(parseQuickBooks(fixture))
    expect(totals.totalFees).toBeCloseTo(2097.95, 2)
  })

  it('keeps a credit line rather than dropping it', () => {
    const text = [
      'Amount Processed $100,000.00',
      'Total Fees Charged $2,950.00',
      'Visa 900 $100,000.00',
      'Discount Fee 900 $3,000.00',
      'Goodwill Credit 1 ($50.00)',
    ].join('\n')
    const parsed = parseGeneric(text)
    expect(parsed.fees.map((f) => f.label)).toContain('Goodwill Credit')
    const credit = parsed.fees.find((f) => f.label === 'Goodwill Credit')!
    expect(credit.amount).toBeCloseTo(-50, 2)
    expect(credit.oneTime).toBe(true)
  })
})

describe('classification edge cases', () => {
  it('does not mistake an account fee for an ACH fee on a shared count of 1', () => {
    const text = [
      'Amount Processed $100,000.00',
      'Total Fees Charged $3,225.00',
      'Visa 900 $90,000.00',
      'ACH 1 $10,000.00',
      'Discount Fee 900 $3,000.00',
      'Monthly Service Fee 1 $225.00',
    ].join('\n')
    const parsed = parseGeneric(text)
    const monthly = parsed.fees.find((f) => /Monthly Service/.test(f.label))
    expect(monthly?.category).toBe('account')
    expect(summarize(parsed).accountFees).toBeCloseTo(225, 2)
  })

  it('treats a check card as a card, not a bank-rail check', () => {
    const text = [
      'Amount Processed $50,000.00',
      'Total Fees Charged $1,000.00',
      'Visa 500 $50,000.00',
      'Check Card Transaction Fee 500 $1,000.00',
    ].join('\n')
    const parsed = parseGeneric(text)
    const fee = parsed.fees.find((f) => /Check Card/.test(f.label))
    expect(fee?.category).toBe('card')
    expect(summarize(parsed).nonCardFees).toBeCloseTo(0, 2)
  })

  it('does not call a card-product line one-time', () => {
    const text = [
      'Amount Processed $80,000.00',
      'Total Fees Charged $2,400.00',
      'Visa 700 $80,000.00',
      'Visa Credit Interchange Fee 700 $2,400.00',
    ].join('\n')
    const parsed = parseGeneric(text)
    const fee = parsed.fees.find((f) => /Interchange/.test(f.label))
    expect(fee?.oneTime).toBe(false)
    expect(summarize(parsed).recurringCardRate).toBeGreaterThan(0)
  })
})

describe('generic fallback parser', () => {
  it('keeps ACH volume out of the card figures', () => {
    const text = [
      'Merchant Statement',
      'Amount Processed $250,000.00',
      'Total Fees Charged $6,500.00',
      'Visa 1,200 $120,000.00',
      'Mastercard 800 $80,000.00',
      'ACH 150 $50,000.00',
      'ACH Transaction Fee 150 $375.00',
      'Discount Fee 2,000 $5,900.00',
      'Monthly Service Fee 1 $225.00',
    ].join('\n')

    const parsed = parseGeneric(text)
    const totals = summarize(parsed)

    expect(totals.cardVolume).toBeCloseTo(200000, 2)
    expect(totals.nonCardVolume).toBeCloseTo(50000, 2)
    expect(totals.nonCardFees).toBeCloseTo(375, 2)
    expect(totals.cardFees).toBeCloseTo(6125, 2)
    expect(totals.accountFees).toBeCloseTo(225, 2)
  })

  it('falls back to the stated transaction count when rows carry none', () => {
    const text = [
      'Amount Processed $100,000.00',
      'Total Fees Charged $3,000.00',
      'Total Transactions 1,500',
      'Visa $60,000.00',
      'Mastercard $40,000.00',
      'Discount Fee $3,000.00',
    ].join('\n')
    const totals = summarize(parseGeneric(text))
    expect(totals.cardVolume).toBeCloseTo(100000, 2)
    // Per-item pricing is meaningless against a count of zero.
    expect(totals.cardTxns).toBe(1500)
  })

  it('does not double-count a summary row against its detail rows', () => {
    const text = [
      'Amount Processed $100,000.00',
      'Total Fees Charged $3,000.00',
      'Visa 600 $60,000.00',
      'Mastercard 400 $40,000.00',
      'Total Bank Card 1,000 $100,000.00',
      'Discount Fee 1,000 $3,000.00',
    ].join('\n')
    expect(summarize(parseGeneric(text)).cardVolume).toBeCloseTo(100000, 2)
  })

  it('warns when it can only read a total', () => {
    const parsed = parseGeneric('Amount Processed $100,000.00\nTotal Fees Charged $3,000.00')
    expect(parsed.warnings.join(' ')).toMatch(/ACH or check/i)
  })
})
