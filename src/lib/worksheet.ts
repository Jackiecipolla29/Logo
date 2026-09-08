import { signedNum } from './format'

/**
 * Row types on the rate-quote worksheet:
 *  - `fee`     — direct dollar entry, identical pass-through both sides
 *  - `rate`    — a percentage applied to a volume base (bank card or Amex)
 *  - `qtyrate` — quantity x unit rate
 */
export type WorksheetRowType = 'fee' | 'rate' | 'qtyrate'
export type WorksheetSide = 'cur' | 'pro'
export type RateBase = 'bank' | 'amex'

export interface WorksheetRowDef {
  id: string
  label: string
  type: WorksheetRowType
  base?: RateBase
}

/** Per-side editable values for one worksheet row. */
export interface WorksheetRowValues {
  fee: string
  qty: string
  rate: string
}

export type WorksheetRowState = Record<WorksheetSide, WorksheetRowValues>

export interface WorksheetVolumes {
  visa: string
  mc: string
  disc: string
  amex: string
}

export interface WorksheetState {
  volumes: WorksheetVolumes
  rows: Record<string, WorksheetRowState>
}

const blank: WorksheetRowValues = { fee: '0.00', qty: '0', rate: '0' }

/**
 * The worksheet template. Every figure starts at zero: a rate typed in here
 * before a statement is read is a claim about a merchant nobody has looked at
 * yet. `seedWorksheet` fills both sides from the parsed statement and the
 * offer; until then the agent types what is on the paper.
 */
export const WORKSHEET_ROWS: Array<
  WorksheetRowDef & { defaults: WorksheetRowState }
> = [
  {
    id: 'dues',
    label: 'VI/MC/DS Dues & Assessments',
    type: 'fee',
    defaults: { cur: { ...blank }, pro: { ...blank } },
  },
  {
    id: 'ic',
    label: 'VI/MC/DS Interchange',
    type: 'fee',
    defaults: { cur: { ...blank }, pro: { ...blank } },
  },
  {
    id: 'amexP',
    label: 'Amex Pricing Program',
    type: 'rate',
    base: 'amex',
    defaults: { cur: { ...blank }, pro: { ...blank } },
  },
  {
    id: 'bp',
    label: 'VI/MC/DS Basis Points',
    type: 'rate',
    base: 'bank',
    defaults: { cur: { ...blank }, pro: { ...blank } },
  },
  {
    id: 'amexBp',
    label: 'Amex Basis Points',
    type: 'rate',
    base: 'amex',
    defaults: { cur: { ...blank }, pro: { ...blank } },
  },
  {
    id: 'item',
    label: 'VI/MC/DS/Amex Per Item Fee',
    type: 'qtyrate',
    defaults: { cur: { ...blank }, pro: { ...blank } },
  },
  {
    id: 'nonEmv',
    label: 'Non-EMV Assessment Fee',
    type: 'qtyrate',
    defaults: { cur: { ...blank, qty: '1' }, pro: { ...blank, qty: '1' } },
  },
  {
    id: 'svc',
    label: 'Service and Regulatory Mandate Fee',
    type: 'qtyrate',
    defaults: { cur: { ...blank, qty: '1' }, pro: { ...blank, qty: '1' } },
  },
  {
    id: 'pci',
    label: 'PCI Non-Compliance Fee',
    type: 'qtyrate',
    defaults: { cur: { ...blank, qty: '1' }, pro: { ...blank, qty: '1' } },
  },
  {
    id: 'irs',
    label: 'IRS Regulatory Product Fee',
    type: 'qtyrate',
    defaults: { cur: { ...blank, qty: '1' }, pro: { ...blank, qty: '1' } },
  },
  {
    id: 'stmt',
    label: 'Statement Fee',
    type: 'qtyrate',
    defaults: { cur: { ...blank, qty: '1' }, pro: { ...blank, qty: '1' } },
  },
  {
    id: 'equip',
    label: 'Equipment / Service',
    type: 'qtyrate',
    defaults: { cur: { ...blank, qty: '1' }, pro: { ...blank, qty: '1' } },
  },
  {
    id: 'other',
    label: 'Other processor fees',
    type: 'fee',
    defaults: { cur: { ...blank }, pro: { ...blank } },
  },
]

export function createWorksheetState(): WorksheetState {
  const rows: Record<string, WorksheetRowState> = {}
  for (const row of WORKSHEET_ROWS) {
    rows[row.id] = {
      cur: { ...row.defaults.cur },
      pro: { ...row.defaults.pro },
    }
  }
  return {
    volumes: { visa: '', mc: '', disc: '', amex: '' },
    rows,
  }
}

export interface WorksheetTotals {
  visa: number
  mc: number
  disc: number
  amex: number
  /** Visa + Mastercard + Discover, the base for bank-card rates. */
  bankCard: number
  totalVolume: number
  /** Computed fee per row, keyed `${side}_${rowId}`. */
  rowFees: Record<string, number>
  currentTotal: number
  proposedTotal: number
  monthlySavings: number
  savingsPct: number
  annualSavings: number
  fiveYearSavings: number
}

/** The mockup's `calcWorksheet()`, as a pure function. */
export function calcWorksheet(state: WorksheetState): WorksheetTotals {
  const visa = signedNum(state.volumes.visa)
  const mc = signedNum(state.volumes.mc)
  const disc = signedNum(state.volumes.disc)
  const amex = signedNum(state.volumes.amex)
  const bankCard = visa + mc + disc
  const totalVolume = bankCard + amex

  const rowFees: Record<string, number> = {}
  const totals: Record<WorksheetSide, number> = { cur: 0, pro: 0 }

  for (const side of ['cur', 'pro'] as const) {
    for (const row of WORKSHEET_ROWS) {
      const values = state.rows[row.id]?.[side]
      if (!values) continue
      let fee = 0
      if (row.type === 'fee') {
        fee = signedNum(values.fee)
      } else if (row.type === 'rate') {
        const base = row.base === 'amex' ? amex : bankCard
        fee = base * (signedNum(values.rate) / 100)
      } else {
        fee = signedNum(values.qty) * signedNum(values.rate)
      }
      rowFees[`${side}_${row.id}`] = fee
      totals[side] += fee
    }
  }

  const monthlySavings = totals.cur - totals.pro

  return {
    visa,
    mc,
    disc,
    amex,
    bankCard,
    totalVolume,
    rowFees,
    currentTotal: totals.cur,
    proposedTotal: totals.pro,
    monthlySavings,
    savingsPct: totals.cur ? (monthlySavings / totals.cur) * 100 : 0,
    annualSavings: monthlySavings * 12,
    fiveYearSavings: monthlySavings * 60,
  }
}

/**
 * Everything the worksheet needs to price both sides of one account.
 *
 * The pass-through figures are deliberately separate from the processor's
 * own charges: interchange and network fees are set by the card brands and go
 * in identically on both sides, so no part of the saving can come from them.
 */
export interface WorksheetSeed {
  /** Per-brand card volume, as read from the statement. */
  volumes: WorksheetVolumes
  transactions: number

  /** Pass-through — the same number on both sides. */
  interchange: number
  networkFees: number

  /** What the current processor charges on top of that. */
  currentMarkup: number
  currentPerItem: number
  currentMonthly: number
  currentOther: number

  /** The USCS offer, as typed on the proposal. */
  offerMarkupPct: number
  offerPerItem: number
  offerMonthly: number
  offerEquipment: number
}

const money2 = (n: number) => n.toFixed(2)
const rate4 = (n: number) => Number(n.toFixed(4)).toString()

/**
 * Fills both sides of the worksheet from a parsed statement and the offer.
 *
 * The current side is reconstructed from the statement's own cost buckets
 * rather than from a house template, so its total comes out equal to what the
 * merchant actually paid. A percentage bucket is converted back to a rate at
 * the same percentage on bank card and Amex volume alike, which reproduces the
 * bucket's dollars exactly however the mix is split.
 *
 * Rows the statement did not itemise are zeroed, not guessed at: a PCI fee
 * quoted here that the merchant is not actually paying would invent a saving.
 */
export function seedWorksheet(seed: WorksheetSeed): WorksheetState {
  const state = createWorksheetState()
  state.volumes = { ...seed.volumes }

  const bankCard =
    signedNum(seed.volumes.visa) +
    signedNum(seed.volumes.mc) +
    signedNum(seed.volumes.disc)
  const total = bankCard + signedNum(seed.volumes.amex)
  const txns = Math.round(seed.transactions)

  const set = (id: string, side: WorksheetSide, values: Partial<WorksheetRowValues>) => {
    const row = state.rows[id]
    if (row) row[side] = { ...row[side], ...values }
  }

  // Pass-through, held identical. Whatever the agent edits after this, the
  // starting point cannot present a card-brand cost as something USCS beats.
  for (const side of ['cur', 'pro'] as const) {
    set('ic', side, { fee: money2(seed.interchange) })
    set('dues', side, { fee: money2(seed.networkFees) })
    set('item', side, { qty: String(txns) })
  }

  // Current side, from the statement's buckets.
  const currentMarkupPct = total ? (seed.currentMarkup / total) * 100 : 0
  set('bp', 'cur', { rate: rate4(currentMarkupPct) })
  set('amexBp', 'cur', { rate: rate4(currentMarkupPct) })
  set('item', 'cur', { rate: txns ? rate4(seed.currentPerItem / txns) : '0' })
  set('stmt', 'cur', { qty: '1', rate: money2(seed.currentMonthly) })
  set('other', 'cur', { fee: money2(seed.currentOther) })

  // Proposed side, from the offer.
  set('bp', 'pro', { rate: rate4(seed.offerMarkupPct) })
  set('amexBp', 'pro', { rate: rate4(seed.offerMarkupPct) })
  set('item', 'pro', { rate: rate4(seed.offerPerItem) })
  set('stmt', 'pro', { qty: '1', rate: money2(seed.offerMonthly) })
  set('equip', 'pro', { qty: '1', rate: money2(seed.offerEquipment) })

  return state
}
