/**
 * A money token before its sign is known: statements disagree on whether
 * brackets mean a debit or a credit, and the answer is a property of the
 * document, not of the token.
 */
export interface RawAmount {
  magnitude: number
  bracketed: boolean
  minus: boolean
}

export function readAmount(token: string): RawAmount {
  const t = token.trim()
  return {
    magnitude: parseFloat(t.replace(/[^0-9.]/g, '')) || 0,
    bracketed: /^\(.*\)$/.test(t),
    minus: /^-/.test(t),
  }
}

/**
 * QuickBooks brackets its debits — "($7.50)" is a charge and a bare
 * "$1,040.74" in the same table is a credit. Plenty of processors use the
 * opposite, plain-is-a-charge accounting convention. Guessing wrong flips the
 * sign of every fee on the statement.
 */
export type FeeSignConvention = 'brackets-debit' | 'brackets-credit'

/** Returns positive-is-charged under the given convention. */
export function signAmount(raw: RawAmount, convention: FeeSignConvention): number {
  if (raw.minus) return -raw.magnitude
  if (raw.bracketed) {
    return convention === 'brackets-debit' ? raw.magnitude : -raw.magnitude
  }
  return convention === 'brackets-debit' ? -raw.magnitude : raw.magnitude
}

/**
 * Picks the convention the document actually uses.
 *
 * When the statement prints its own fee total, the right convention is the one
 * that reproduces it. Otherwise fall back on the fact that a month of
 * processing is a net charge, so the convention yielding the larger total is
 * the one where charges are charges.
 */
export function resolveConvention(
  raws: RawAmount[],
  statedTotalFees?: number,
): FeeSignConvention {
  const total = (c: FeeSignConvention) =>
    raws.reduce((sum, r) => sum + signAmount(r, c), 0)
  const debit = total('brackets-debit')
  const credit = total('brackets-credit')

  if (statedTotalFees !== undefined) {
    return Math.abs(debit - statedTotalFees) <= Math.abs(credit - statedTotalFees)
      ? 'brackets-debit'
      : 'brackets-credit'
  }
  return debit >= credit ? 'brackets-debit' : 'brackets-credit'
}

/** A money value with no charge/credit convention applied — volumes, bases. */
export function plainMoney(token: string): number {
  return parseFloat(token.replace(/[^0-9.]/g, '')) || 0
}

/**
 * A money amount, with or without a dollar sign.
 *
 * Plenty of statements — Worldpay's interchange-plus detail among them — print
 * bare numbers. Requiring "$" meant those fee tables parsed as nothing at all.
 * Without a sign the decimals are required, so a transaction count can never
 * be mistaken for an amount.
 */
export const MONEY = String.raw`(?:\(?-?\$[\d,]+(?:\.\d{1,2})?\)?|\(?-?[\d,]+\.\d{2}\)?)`

export function slug(prefix: string, i: number): string {
  return `${prefix}-${i}`
}

export function normalizeLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

/**
 * Cross-checks what we parsed against the totals the statement prints for
 * itself. A mismatch means a row was missed, and the rep needs to know before
 * quoting off the numbers.
 */
export function reconcile(
  parsedVolume: number,
  parsedFees: number,
  statedVolume: number | undefined,
  statedFees: number | undefined,
): string[] {
  const warnings: string[] = []
  const off = (a: number, b: number) => Math.abs(a - b) > 0.01

  if (statedVolume !== undefined && off(parsedVolume, statedVolume)) {
    warnings.push(
      `Deposit rows total $${parsedVolume.toFixed(2)} but the statement reports $${statedVolume.toFixed(2)} processed. Check for a deposit type that did not parse.`,
    )
  }
  if (statedFees !== undefined && off(parsedFees, statedFees)) {
    warnings.push(
      `Fee rows total $${parsedFees.toFixed(2)} but the statement reports $${statedFees.toFixed(2)} in fees. Check for a fee line that did not parse.`,
    )
  }
  return warnings
}
