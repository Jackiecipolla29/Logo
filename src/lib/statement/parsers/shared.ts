/**
 * Statements disagree on how they sign a fee, so the convention has to be read
 * off the document rather than assumed.
 *
 * Where a statement brackets its debits — "($7.50)" — a bare "$1,040.74" in the
 * same fee table is a credit. Where a statement never uses brackets, every fee
 * is simply a positive charge. Either way we return positive-is-charged.
 */
export function usesParenthesesForDebits(text: string): boolean {
  return /\(\$[\d,]+(?:\.\d{1,2})?\)/.test(text)
}

export function makeMoneyParser(parenDebits: boolean) {
  return (token: string): number => {
    const t = token.trim()
    const n = parseFloat(t.replace(/[^0-9.]/g, '')) || 0
    if (/^\(.*\)$/.test(t)) return n // bracketed: a charge
    if (/^-/.test(t)) return -n // explicit minus: a credit
    return parenDebits ? -n : n
  }
}

/** Plain money value with no charge/credit convention applied. */
export function plainMoney(token: string): number {
  return parseFloat(token.replace(/[^0-9.]/g, '')) || 0
}

export const MONEY = String.raw`\(?-?\$[\d,]+(?:\.\d{1,2})?\)?`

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
