import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse as parseGeneric } from '../statement/parsers/generic'
import { summarize } from '../statement/classify'
import { calcProposal } from '../pricing'
import { DEFAULT_COST_BASIS } from '../costBasis'
import { calcWorksheet, seedWorksheet, type WorksheetSeed } from '../worksheet'

const parsed = parseGeneric(
  readFileSync(
    join(__dirname, '../statement/__tests__/fiserv-interchange-plus.txt'),
    'utf8',
  ),
)
const t = summarize(parsed)

const brand = (name: string) =>
  parsed.volumes
    .filter((v) => v.isCard && v.brand === name)
    .reduce((sum, v) => sum + v.amount, 0)

const OFFER = { markup: '0.30', item: '0.07', monthly: '14.95', equipment: '' }

const seed: WorksheetSeed = {
  volumes: {
    visa: brand('visa').toFixed(2),
    mc: brand('mastercard').toFixed(2),
    disc: brand('discover').toFixed(2),
    amex: brand('amex').toFixed(2),
  },
  transactions: t.cardTxns,
  interchange: t.interchange,
  networkFees: t.networkFees,
  currentMarkup: t.processorMarkup,
  currentPerItem: t.transactionMarkup,
  currentMonthly: t.monthlyFees,
  currentOther: t.otherProcessing,
  offerMarkupPct: Number(OFFER.markup),
  offerPerItem: Number(OFFER.item),
  offerMonthly: Number(OFFER.monthly),
  offerEquipment: 0,
}

const w = calcWorksheet(seedWorksheet(seed))

const quote = calcProposal(
  {
    volume: String(t.cardVolume),
    fees: String(t.cardFees),
    txns: String(t.cardTxns),
    cardCost: String(t.cardCost),
  },
  { type: 'ic', ...OFFER, dualPct: '' },
  DEFAULT_COST_BASIS,
)

describe('the worksheet, seeded from a real statement', () => {
  it('carries the statement’s own per-brand volume', () => {
    expect(w.visa).toBeCloseTo(18220.3, 2)
    expect(w.mc).toBeCloseTo(7140.25, 2)
    expect(w.disc).toBeCloseTo(1050, 2)
    expect(w.amex).toBeCloseTo(2000, 2)
    expect(w.totalVolume).toBeCloseTo(t.cardVolume, 2)
  })

  it('reproduces what the merchant actually paid', () => {
    // Not a house template — the current column is the statement's own cost
    // buckets, so it has to come out at the statement's own total.
    expect(w.currentTotal).toBeCloseTo(t.cardFees, 2)
    expect(w.currentTotal).toBeCloseTo(798.19, 2)
  })

  it('holds interchange and dues identical on both sides', () => {
    expect(w.rowFees.cur_ic).toBeCloseTo(w.rowFees.pro_ic, 2)
    expect(w.rowFees.cur_dues).toBeCloseTo(w.rowFees.pro_dues, 2)
    expect(w.rowFees.cur_ic).toBeCloseTo(509.44, 2)
    expect(w.rowFees.cur_dues).toBeCloseTo(38.12, 2)
  })

  it('splits a percentage bucket back out without losing a cent', () => {
    // The markup is one dollar figure on the statement and two rate rows here.
    expect(w.rowFees.cur_bp + w.rowFees.cur_amexBp).toBeCloseTo(
      t.processorMarkup,
      2,
    )
  })

  it('prices the proposed side from the offer', () => {
    expect(w.rowFees.pro_bp + w.rowFees.pro_amexBp).toBeCloseTo(
      t.cardVolume * 0.003,
      2,
    )
    expect(w.rowFees.pro_item).toBeCloseTo(t.cardTxns * 0.07, 2)
    expect(w.rowFees.pro_stmt).toBeCloseTo(14.95, 2)
  })

  it('invents no fee the statement did not charge', () => {
    for (const id of ['pci', 'svc', 'nonEmv', 'irs', 'amexP']) {
      expect(w.rowFees[`cur_${id}`], id).toBeCloseTo(0, 2)
    }
  })

  it('agrees with the proposal to the cent', () => {
    // The whole point: an agent reading this tab and an agent reading the
    // proposal quote the merchant the same number.
    expect(w.currentTotal).toBeCloseTo(quote.currentCost, 2)
    expect(w.proposedTotal).toBeCloseTo(quote.uscsCost, 2)
    expect(w.monthlySavings).toBeCloseTo(quote.savings, 2)
    expect(w.monthlySavings).toBeCloseTo(126.3, 2)
  })

  it('saves nothing on the pass-through', () => {
    const passThrough =
      w.rowFees.cur_ic +
      w.rowFees.cur_dues -
      w.rowFees.pro_ic -
      w.rowFees.pro_dues
    expect(passThrough).toBeCloseTo(0, 2)
  })
})

describe('an unseeded worksheet', () => {
  it('starts at zero rather than at a template merchant', () => {
    const empty = calcWorksheet(
      seedWorksheet({
        volumes: { visa: '', mc: '', disc: '', amex: '' },
        transactions: 0,
        interchange: 0,
        networkFees: 0,
        currentMarkup: 0,
        currentPerItem: 0,
        currentMonthly: 0,
        currentOther: 0,
        offerMarkupPct: 0,
        offerPerItem: 0,
        offerMonthly: 0,
        offerEquipment: 0,
      }),
    )
    expect(empty.currentTotal).toBe(0)
    expect(empty.proposedTotal).toBe(0)
    expect(empty.monthlySavings).toBe(0)
  })
})
