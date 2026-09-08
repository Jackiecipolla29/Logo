import { describe, expect, it } from 'vitest'
import { detectFamily, resolveVolume, FAMILIES } from '../index'

const lines = (s: string) =>
  s.split('\n').map((l) => l.trim()).filter(Boolean)

describe('Fiserv / First Data', () => {
  // The case that started this: "Amount Processed" is post-fee.
  const statement = lines(`
    FISERV MERCHANT STATEMENT
    Amount Submitted $20,018.67
    Fees $1,233.75
    Amount Processed $18,784.92
  `)
  const r = resolveVolume(statement)

  it('uses Amount Submitted, not Amount Processed', () => {
    expect(r.family).toBe('fiserv')
    expect(r.processingVolume).toBeCloseTo(20018.67, 2)
    expect(r.source).toBe('Amount Submitted')
  })

  it('proves the choice arithmetically', () => {
    expect(r.reconciliation?.holds).toBe(true)
    expect(r.reconciliation?.delta).toBeCloseTo(0, 2)
    expect(r.confidence).toBe('high')
  })

  it('says what it passed over and why', () => {
    const skipped = r.excluded.find((e) => e.name === 'Amount Processed')
    expect(skipped?.amount).toBeCloseTo(18784.92, 2)
    expect(skipped?.because).toMatch(/after applicable deductions/i)
  })

  it('gives the effective rate off the pre-fee volume', () => {
    const rate = (r.financials.processingFees! / r.processingVolume!) * 100
    expect(rate).toBeCloseTo(6.16, 2)
    // The wrong denominator would read 6.57%.
    expect((1233.75 / 18784.92) * 100).toBeCloseTo(6.57, 2)
  })

  it('keeps the three concepts apart', () => {
    expect(r.financials.submittedVolume).toBeCloseTo(20018.67, 2)
    expect(r.financials.netProcessedAmount).toBeCloseTo(18784.92, 2)
    expect(r.financials.processingFees).toBeCloseTo(1233.75, 2)
  })
})

describe('Chase', () => {
  const r = resolveVolume(
    lines(`
      Chase Payment Solutions
      CREDIT CARD SUMMARY
      Total Sales $84,210.55
      FUNDING SUMMARY
      Net Funding $81,004.12
      Total Fees $3,206.43
    `),
  )
  it('uses sales, never funding', () => {
    expect(r.processingVolume).toBeCloseTo(84210.55, 2)
    expect(r.source).toBe('Total Sales')
    expect(r.financials.fundedAmount).toBeCloseTo(81004.12, 2)
    expect(r.excluded.some((e) => e.name === 'Net Funding')).toBe(true)
  })
})

describe('Heartland', () => {
  const r = resolveVolume(
    lines(`
      Heartland Payment Systems
      DEPOSIT SUMMARY
      Total Deposits $142,880.00
      Total Fees $4,102.55
    `),
  )
  it('reads Total Deposits as sales volume, as Heartland itself does', () => {
    expect(r.processingVolume).toBeCloseTo(142880, 2)
    expect(r.source).toBe('Total Deposits')
    expect(r.confidence).toBe('high')
  })
})

describe('Square', () => {
  const r = resolveVolume(
    lines(`
      Square, Inc.
      Total Payments Collected $52,400.00
      Processing Fees $1,431.52
      Net Total $50,968.48
    `),
  )
  it('uses payments collected, not net total', () => {
    expect(r.processingVolume).toBeCloseTo(52400, 2)
    expect(r.source).toBe('Total Payments Collected')
    expect(r.excluded.some((e) => e.name === 'Net Total')).toBe(true)
    expect(r.reconciliation?.holds).toBe(true)
  })
})

describe('processors we have not mapped', () => {
  it('names them but refuses to guess their field meanings', () => {
    const r = resolveVolume(
      lines(`
        Elavon Merchant Services
        Total Sales $60,000.00
        Amount Processed $57,900.00
        Total Fees $2,100.00
      `),
    )
    expect(r.familyName).toBe('Elavon')
    expect(r.familyVerified).toBe(false)
    expect(r.processingVolume).toBeNull()
    expect(r.confidence).toBe('review-required')
    expect(r.financials.grossCardVolume).toBeNull()
    expect(r.reviewReason).toMatch(/not mapped yet/i)
  })

  it('every unverified family carries no volume labels at all', () => {
    for (const family of FAMILIES.filter((f) => !f.verified)) {
      expect(family.preferredVolumeLabels, family.displayName).toEqual([])
      expect(family.secondaryVolumeLabels, family.displayName).toEqual([])
    }
  })
})

describe('when only a post-fee figure exists', () => {
  it('asks the agent rather than dividing by the wrong number', () => {
    const r = resolveVolume(
      lines(`
        Some Processor LLC
        Amount Processed $18,784.92
        Total Fees Charged $1,233.75
      `),
    )
    expect(r.processingVolume).toBeNull()
    expect(r.confidence).toBe('review-required')
    expect(r.reviewReason).toMatch(/already has fees taken out/i)
  })

  it('flags arithmetic that does not add up', () => {
    // Submitted minus fees should land on processed. $1,500 out means one of
    // the three fields is not what its label suggests.
    const r = resolveVolume(
      lines(`
        Fiserv Merchant Statement
        Amount Submitted $20,000.00
        Fees $1,000.00
        Amount Processed $17,500.00
      `),
    )
    expect(r.reconciliation?.holds).toBe(false)
    expect(r.reconciliation?.delta).toBeCloseTo(1500, 2)
    expect(r.confidence).toBe('review-required')
    expect(r.processingVolume).toBeNull()
    expect(r.reviewReason).toMatch(/out by/i)
  })
})

describe('family detection', () => {
  it('identifies each mapped processor', () => {
    expect(detectFamily('Fiserv statement').family).toBe('fiserv')
    expect(detectFamily('Chase Payment Solutions').family).toBe('chase')
    expect(detectFamily('Heartland Payment Systems').family).toBe('heartland')
    expect(detectFamily('Square, Inc.').family).toBe('square')
    expect(detectFamily('QuickBooks Payments').family).toBe('quickbooks')
    expect(detectFamily('Nothing recognisable').family).toBe('generic')
  })
})

describe('TSYS', () => {
  const statement = lines(`
    TSYS MERCHANT STATEMENT
    PLAN SUMMARY
    Number of Sales 1,284
    Amount of Sales $96,412.33
    Discount % 2.35
    Discount Due $2,265.69
    DEPOSIT SUMMARY
    Amount of Deposits $96,412.33
    Amount Deducted $2,884.21
    Net Deposit $93,528.12
  `)
  const r = resolveVolume(statement)

  it('uses Amount of Sales from the Plan Summary', () => {
    expect(r.family).toBe('tsys')
    expect(r.familyVerified).toBe(true)
    expect(r.processingVolume).toBeCloseTo(96412.33, 2)
    expect(r.source).toBe('Amount of Sales')
  })

  it('never reads Amount Deducted as volume', () => {
    // It is the debit to the merchant's bank account, not sales.
    const skipped = r.excluded.find((e) => e.name === 'Amount Deducted')
    expect(skipped?.amount).toBeCloseTo(2884.21, 2)
    expect(skipped?.because).toMatch(/bank account/i)
    expect(r.processingVolume).not.toBeCloseTo(2884.21, 2)
  })

  it('keeps Net Deposit as funding, not volume', () => {
    expect(r.financials.fundedAmount).toBeCloseTo(96412.33, 2)
    expect(r.excluded.some((e) => e.name === 'Net Deposit')).toBe(true)
  })

  it('reads the transaction count TSYS states outright', () => {
    expect(r.transactionCount).toBe(1284)
    expect(r.transactionCountSource).toBe('Number of Sales')
  })

  it('treats the discount as processor pricing, not sales', () => {
    expect(r.financials.processingFees).toBeCloseTo(2265.69, 2)
    expect(r.excluded.some((e) => e.name === 'Discount Due')).toBe(true)
  })
})

describe('Global Payments', () => {
  const statement = lines(`
    GLOBAL PAYMENTS MERCHANT STATEMENT
    Total Sales $184,220.75
    Daily Sales $6,140.69
    Billing Summary $4,567.93
    Discount Fees $3,241.28
    Transaction Processing $412.60
    Service Costs $29.95
    Interchange Downgrade Fees $884.10
    Total Amount Owing $4,567.93
    Net Deposit $179,652.82
  `)
  const r = resolveVolume(statement)

  it('uses Total Sales, before fees come out', () => {
    expect(r.family).toBe('globalPayments')
    expect(r.familyVerified).toBe(true)
    expect(r.processingVolume).toBeCloseTo(184220.75, 2)
    expect(r.source).toBe('Total Sales')
  })

  it('refuses the three figures that already net fees off', () => {
    const names = r.excluded.map((e) => e.name)
    expect(names).toContain('Net Deposit')
    expect(names).toContain('Total Amount Owing')
    expect(names).toContain('Billing Summary')
    expect(r.financials.fundedAmount).toBeCloseTo(179652.82, 2)
  })

  it('does not mistake Daily Sales for the month', () => {
    expect(r.processingVolume).not.toBeCloseTo(6140.69, 2)
  })
})

describe('Global Payments fee names', () => {
  it('buckets each one where it belongs', async () => {
    const { parse } = await import('../../statement/parsers/generic')
    const { summarize } = await import('../../statement/classify')
    const parsed = parse(
      [
        'GLOBAL PAYMENTS MERCHANT STATEMENT',
        'Total Sales $184,220.75',
        'Visa 1200 $120,000.00',
        'Mastercard 800 $64,220.75',
        'Discount Fees 2000 $3,241.28',
        'Transaction Processing 2000 $412.60',
        'Service Costs 1 $29.95',
        'Settlement Fee 22 $44.00',
        'Dial Authorization Fee 140 $28.00',
        'Interchange Downgrade Fees 1 $884.10',
        'Other Fees 1 $15.00',
      ].join('\n'),
    )
    const bucketOf = (re: RegExp) =>
      parsed.fees.find((f) => re.test(f.label))?.bucket

    expect(bucketOf(/Discount Fees/)).toBe('markup')
    expect(bucketOf(/Transaction Processing/)).toBe('transaction')
    expect(bucketOf(/Settlement Fee/)).toBe('transaction')
    expect(bucketOf(/Dial Authorization/)).toBe('transaction')
    expect(bucketOf(/Service Costs/)).toBe('monthly')
    expect(bucketOf(/Other Fees/)).toBe('other-processing')

    // A downgrade fee is the extra interchange the transaction incurred, so it
    // is pass-through — it must never show up as a USCS saving.
    expect(bucketOf(/Interchange Downgrade/)).toBe('interchange')
    const totals = summarize(parsed)
    expect(totals.interchange).toBeCloseTo(884.1, 2)
    expect(totals.processorCost).toBeCloseTo(3770.83, 2)
  })
})
