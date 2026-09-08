import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse as parseGeneric } from '../parsers/generic'
import { summarize } from '../classify'

/**
 * Two real interchange-plus statement layouts, held to what the paper says.
 *
 * They differ in exactly the ways that used to break the reader: Fiserv prints
 * a rate and a per-item on every interchange line and a `$` on every amount;
 * Worldpay prints neither a rate nor a currency symbol, and its fee summary
 * separates its own charge from interchange and from everything else. Between
 * them they pin down the two rules that matter most — never invent a rate the
 * statement did not print, and never merge one cost bucket into another.
 */
const load = (name: string) =>
  readFileSync(join(__dirname, name), 'utf8')

describe('Fiserv — interchange plus', () => {
  const parsed = parseGeneric(load('fiserv-interchange-plus.txt'))
  const totals = summarize(parsed)
  const volume = parsed.volume!

  it('takes volume from Amount Submitted, not Amount Processed', () => {
    // Amount Processed is already net of the $912.44 in fees. Quoting on it
    // would overstate the merchant's effective rate.
    expect(volume.family).toBe('fiserv')
    expect(volume.processingVolume).toBeCloseTo(28410.55, 2)
    expect(volume.source).toBe('Amount Submitted')
    expect(volume.confidence).toBe('high')
    expect(
      volume.excluded.some((e) => e.name === 'Amount Processed'),
    ).toBe(true)
  })

  it('reconciles submitted − fees = processed', () => {
    const r = volume.reconciliation!
    expect(r.holds).toBe(true)
    expect(r.volume).toBeCloseTo(28410.55, 2)
    expect(r.deductions).toBeCloseTo(912.44, 2)
    expect(r.net).toBeCloseTo(27498.11, 2)
  })

  it('preserves every interchange row with its own wording', () => {
    expect(parsed.interchangeDisclosed).toBe(true)
    expect(parsed.interchangeRows).toHaveLength(3)
    expect(parsed.interchangeRows!.map((r) => r.originalDescription)).toEqual([
      'MC-Domestic Merit III',
      'VI-Signature Preferred Retail',
      'VI-Cps/Rewards 2',
    ])
  })

  it('reads each row exactly as printed', () => {
    const [mc, sig, rewards] = parsed.interchangeRows!

    expect(mc.brand).toBe('mastercard')
    expect(mc.programName).toBe('Merit III (Card Present)')
    expect(mc.method).toBe('card-present')
    expect(mc.transactions).toBe(96)
    expect(mc.volume).toBeCloseTo(7140.25, 2)
    expect(mc.ratePct).toBeCloseTo(1.58, 2)
    expect(mc.perItem).toBeCloseTo(0.1, 2)
    expect(mc.interchangeCost).toBeCloseTo(122.42, 2)

    expect(sig.brand).toBe('visa')
    expect(sig.cardType).toBe('preferred')
    expect(sig.transactions).toBe(61)
    expect(sig.volume).toBeCloseTo(6880.1, 2)
    expect(sig.ratePct).toBeCloseTo(2.1, 2)
    expect(sig.interchangeCost).toBeCloseTo(150.58, 2)

    expect(rewards.brand).toBe('visa')
    expect(rewards.cardType).toBe('rewards')
    expect(rewards.transactions).toBe(153)
    expect(rewards.volume).toBeCloseTo(11340.2, 2)
    expect(rewards.ratePct).toBeCloseTo(1.95, 2)
    expect(rewards.interchangeCost).toBeCloseTo(236.44, 2)
  })

  it('keeps the statement’s own rate as the official one', () => {
    for (const row of parsed.interchangeRows!) {
      expect(row.rateProvenance).toBe('stated')
    }
  })

  it('does not read the interchange rows a second time as deposits', () => {
    // The card summary is the deposit detail; the interchange section is not.
    expect(totals.cardVolume).toBeCloseTo(28410.55, 2)
    expect(totals.cardTxns).toBe(345)
  })

  it('keeps each cost bucket separate', () => {
    expect(totals.interchange).toBeCloseTo(509.44, 2)
    expect(totals.networkFees).toBeCloseTo(38.12, 2)
    expect(totals.processorMarkup).toBeCloseTo(213.08, 2)
    expect(totals.transactionMarkup).toBeCloseTo(27.6, 2)
    expect(totals.monthlyFees).toBeCloseTo(9.95, 2)
    expect(totals.otherProcessing).toBeCloseTo(0, 2)
  })

  it('does not read the "Fees" summary line again as a processing cost', () => {
    // $912.44 is the statement's own total. Read a second time alongside the
    // itemised fees it would nearly double the merchant's current cost.
    expect(parsed.fees.some((f) => Math.abs(f.amount - 912.44) < 0.005)).toBe(
      false,
    )
    expect(totals.cardFees).toBeCloseTo(798.19, 2)
  })

  it('recognises interchange-plus pricing', () => {
    expect(parsed.pricingModel).toBe('interchange-plus')
  })
})

describe('Worldpay Integrated Payments — interchange plus', () => {
  const parsed = parseGeneric(load('worldpay-interchange-plus.txt'))
  const totals = summarize(parsed)
  const volume = parsed.volume!

  it('reads bare amounts with no currency symbol', () => {
    expect(volume.family).toBe('worldpay')
    expect(volume.processingVolume).toBeCloseTo(14891.63, 2)
    expect(volume.source).toBe('Total Sales')
    expect(volume.transactionCount).toBe(133)
  })

  it('asks the agent to confirm the volume', () => {
    // Worldpay ships several statement layouts under the same brand, so a
    // clean label match is still put in front of the agent.
    expect(volume.needsConfirmation).toBe(true)
    expect(volume.confidence).toBe('review-required')
  })

  it('preserves all four interchange rows', () => {
    expect(parsed.interchangeRows).toHaveLength(4)
    expect(parsed.interchangeRows!.map((r) => r.originalDescription)).toEqual([
      'MC WORLD ELITE MERIT I',
      'VS NON QUALIFIED CONSUMER CREDIT',
      'DS PSL E-COMMERCE REWARDS',
      'AX OB CNP SVC/PROF SVC T2',
    ])
  })

  it('classifies brand, card type and acceptance off the description', () => {
    const [mc, vs, ds, ax] = parsed.interchangeRows!

    // World Elite gives the card type; Merit I gives the acceptance.
    expect(mc.brand).toBe('mastercard')
    expect(mc.cardType).toBe('world-elite')
    expect(mc.method).toBe('card-not-present')

    expect(vs.brand).toBe('visa')
    expect(vs.cardType).toBe('consumer-credit')
    // Nothing in this description says how the card was presented.
    expect(vs.method).toBe('unknown')
    expect(vs.methodProvenance).toBe('unknown')

    expect(ds.brand).toBe('discover')
    expect(ds.cardType).toBe('rewards')
    expect(ds.method).toBe('ecommerce')

    expect(ax.brand).toBe('amex')
    expect(ax.method).toBe('card-not-present')
  })

  it('reads count, volume and fee off each row', () => {
    expect(
      parsed.interchangeRows!.map((r) => [
        r.transactions,
        r.volume,
        r.interchangeCost,
      ]),
    ).toEqual([
      [20, 2254.17, 60.59],
      [77, 9040.79, 292.82],
      [1, 150, 3.15],
      [35, 3446.67, 70.7],
    ])
  })

  it('never invents an interchange rate the statement did not print', () => {
    for (const row of parsed.interchangeRows!) {
      expect(row.ratePct).toBeNull()
      expect(row.perItem).toBeNull()
      expect(row.rateProvenance).not.toBe('stated')
    }
  })

  it('offers a derived rate, labelled as derived', () => {
    const [mc] = parsed.interchangeRows!
    // 60.59 / 2,254.17 — arithmetic, not the published interchange rate.
    expect(mc.derivedRatePct).toBeCloseTo(2.688, 3)
    expect(mc.rateProvenance).toBe('derived')
  })

  it('keeps processing, interchange and other fees in separate buckets', () => {
    // Processing Fees 57.75 / Interchange Fees 540.88 / Other Fees 400.12
    // must not be merged before classification.
    expect(totals.interchange).toBeCloseTo(540.88, 2)
    expect(totals.processorMarkup).toBeCloseTo(57.75, 2)
    expect(totals.otherProcessing).toBeCloseTo(400.12, 2)
  })

  it('does not read "Total Fees" again on top of its own parts', () => {
    expect(totals.cardFees).toBeCloseTo(998.75, 2)
    expect(
      totals.interchange +
        totals.processorMarkup +
        totals.otherProcessing,
    ).toBeCloseTo(998.75, 2)
  })

  it('prefers the statement’s interchange total over the row total', () => {
    // The detail section covers part of the month; the fee summary states the
    // whole of it. Adding both would double-count.
    const rowTotal = parsed.interchangeRows!.reduce(
      (sum, r) => sum + (r.interchangeCost ?? 0),
      0,
    )
    expect(rowTotal).toBeCloseTo(427.26, 2)
    expect(totals.interchange).toBeCloseTo(540.88, 2)
  })
})
