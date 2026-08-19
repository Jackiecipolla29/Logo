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
 * The worksheet template. Merchant-specific dollar figures start at zero — the
 * rep fills them from the statement — while rate and quantity defaults carry
 * the standard USCS rate-quote values.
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
    defaults: {
      cur: { ...blank, rate: '2.1167' },
      pro: { ...blank, rate: '2.25' },
    },
  },
  {
    id: 'bp',
    label: 'VI/MC/DS Basis Points',
    type: 'rate',
    base: 'bank',
    defaults: {
      cur: { ...blank, rate: '2.44' },
      pro: { ...blank, rate: '0.05' },
    },
  },
  {
    id: 'amexBp',
    label: 'Amex Basis Points',
    type: 'rate',
    base: 'amex',
    defaults: {
      cur: { ...blank, rate: '2.44' },
      pro: { ...blank, rate: '0.05' },
    },
  },
  {
    id: 'item',
    label: 'VI/MC/DS/Amex Per Item Fee',
    type: 'qtyrate',
    defaults: {
      cur: { ...blank, qty: '0', rate: '0.05' },
      pro: { ...blank, qty: '0', rate: '0.05' },
    },
  },
  {
    id: 'nonEmv',
    label: 'Non-EMV Assessment Fee',
    type: 'qtyrate',
    defaults: {
      cur: { ...blank, qty: '1', rate: '1' },
      pro: { ...blank, qty: '1', rate: '0' },
    },
  },
  {
    id: 'svc',
    label: 'Service and Regulatory Mandate Fee',
    type: 'qtyrate',
    defaults: {
      cur: { ...blank, qty: '1', rate: '33.5' },
      pro: { ...blank, qty: '1', rate: '0' },
    },
  },
  {
    id: 'pci',
    label: 'PCI Non-Compliance Fee',
    type: 'qtyrate',
    defaults: {
      cur: { ...blank, qty: '1', rate: '125' },
      pro: { ...blank, qty: '1', rate: '0' },
    },
  },
  {
    id: 'irs',
    label: 'IRS Regulatory Product Fee',
    type: 'qtyrate',
    defaults: {
      cur: { ...blank, qty: '0', rate: '0' },
      pro: { ...blank, qty: '1', rate: '4.95' },
    },
  },
  {
    id: 'stmt',
    label: 'Statement Fee',
    type: 'qtyrate',
    defaults: {
      cur: { ...blank, qty: '0', rate: '0' },
      pro: { ...blank, qty: '1', rate: '10' },
    },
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
