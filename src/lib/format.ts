/** Currency formatting used for every figure in the app. */
export function money(v: number): string {
  // Guard against negative zero, which formats as "-$0.00".
  const n = Object.is(v, -0) || Math.abs(v) < 0.005 ? 0 : v
  return (
    '$' +
    n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  )
}

/** Percent with the mockup's fixed two-decimal precision. */
export function percent(v: number): string {
  return v.toFixed(2) + '%'
}

/**
 * Parse a user-typed money/number field. Mirrors the mockup's `num()` — strips
 * everything that is not a digit or decimal point so "$706,467.37" reads back
 * as 706467.37, and returns 0 for anything unparseable.
 */
export function num(value: string | number | undefined | null): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (!value) return 0
  return parseFloat(String(value).replace(/[^0-9.]/g, '')) || 0
}

/** Same as `num` but keeps a leading minus, for worksheet rate/qty fields. */
export function signedNum(value: string | number | undefined | null): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (!value) return 0
  return parseFloat(String(value).replace(/[^0-9.-]/g, '')) || 0
}

/** Strip formatting characters as the user types, without forcing a value. */
export function sanitizeNumeric(value: string): string {
  return value.replace(/[^0-9.]/g, '')
}

/** Same, but keeps a leading minus — fee totals can be a net credit. */
export function sanitizeSignedNumeric(value: string): string {
  const negative = value.trimStart().startsWith('-')
  return (negative ? '-' : '') + value.replace(/[^0-9.]/g, '')
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
