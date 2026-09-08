import { CHASE } from './chase'
import { FISERV } from './fiserv'
import { GENERIC } from './generic'
import { GLOBAL_PAYMENTS } from './globalPayments'
import { HEARTLAND } from './heartland'
import { QUICKBOOKS } from './quickbooks'
import { SQUARE } from './square'
import { TSYS } from './tsys'
import { UNVERIFIED_FAMILIES } from './unverified'
import {
  EMPTY_FINANCIALS,
  type FamilyMapping,
  type FieldReading,
  type NormalizedFinancials,
  type ProcessorFamily,
  type Reconciliation,
  type VolumeLabel,
  type VolumeResolution,
} from './types'

export * from './types'
export {
  FISERV,
  CHASE,
  HEARTLAND,
  SQUARE,
  QUICKBOOKS,
  TSYS,
  GLOBAL_PAYMENTS,
  GENERIC,
}

/** Verified mappings first — a verified family should win a tie. */
export const FAMILIES: FamilyMapping[] = [
  FISERV,
  CHASE,
  HEARTLAND,
  SQUARE,
  QUICKBOOKS,
  TSYS,
  GLOBAL_PAYMENTS,
  ...UNVERIFIED_FAMILIES,
]

export function detectFamily(text: string): FamilyMapping {
  for (const family of FAMILIES) {
    if (family.identifiers.some((re) => re.test(text))) return family
  }
  return GENERIC
}

/** Money sitting after a label on the same line. */
const MONEY_AFTER = String.raw`[^\d$(+-]{0,40}(\(?-?\$?[\d,]+\.\d{2}\)?)`

function readOnLine(line: string, label: RegExp): number | null {
  const m = new RegExp(label.source + MONEY_AFTER, 'i').exec(line)
  if (!m) return null
  // Label patterns may contain their own groups, so the money is always the
  // last one rather than a fixed index.
  const money = m[m.length - 1]
  if (!money) return null
  const value = parseFloat(money.replace(/[^0-9.]/g, ''))
  return Number.isFinite(value) ? value : null
}

/** Section headings, so a label can be required to appear under one. */
const COUNT_AFTER = String.raw`[^\d]{0,40}(\d[\d,]*)`

function readCountOnLine(line: string, label: RegExp): number | null {
  const m = new RegExp(label.source + COUNT_AFTER, 'i').exec(line)
  if (!m) return null
  const raw = m[m.length - 1]
  if (!raw) return null
  const value = parseInt(raw.replace(/,/g, ''), 10)
  return Number.isFinite(value) ? value : null
}

function sectionAt(lines: string[], index: number): string {
  for (let i = index; i >= 0 && i > index - 25; i--) {
    if (/summary|detail|activity|deposits?|fees?/i.test(lines[i]) && lines[i].length < 60) {
      return lines[i]
    }
  }
  return ''
}

function findLabel(
  lines: string[],
  labels: VolumeLabel[],
  read: (line: string, label: RegExp) => number | null = readOnLine,
): FieldReading | null {
  for (const candidate of labels) {
    for (let i = 0; i < lines.length; i++) {
      const amount = read(lines[i], candidate.label)
      if (amount === null) continue
      if (candidate.section && !candidate.section.test(sectionAt(lines, i))) {
        continue
      }
      return { name: candidate.name, amount }
    }
  }
  return null
}

/** A dollar of slack absorbs rounding without hiding a real mismatch. */
const RECONCILE_TOLERANCE = 1

/**
 * Confirms the candidate really is the pre-fee figure.
 *
 * submitted − fees = processed is the relationship that proves which number is
 * which. When it holds, the volume choice is not a guess about wording; it is
 * arithmetic off the statement.
 */
export function reconcile(
  submitted: number | null,
  fees: number | null,
  processed: number | null,
): Reconciliation | null {
  if (submitted === null || fees === null || processed === null) return null
  const delta = submitted - fees - processed
  return {
    submitted,
    fees,
    processed,
    delta,
    holds: Math.abs(delta) <= RECONCILE_TOLERANCE,
  }
}

/**
 * Works out the merchant's processing volume, and says where it came from.
 *
 * Never returns a number it cannot justify: an unmapped processor, or a
 * statement whose fields do not resolve, comes back as review-required so the
 * agent picks before anything reaches a merchant.
 */
export function resolveVolume(lines: string[]): VolumeResolution {
  const text = lines.join('\n')
  const family = detectFamily(text)
  const usable = family.verified ? family : GENERIC

  const excluded: VolumeResolution['excluded'] = []
  for (const bad of usable.excludedVolumeLabels) {
    const hit = findLabel(lines, [bad])
    if (hit) {
      excluded.push({ name: hit.name, amount: hit.amount, because: bad.because })
    }
  }

  const preferred = findLabel(lines, usable.preferredVolumeLabels)
  const secondary = preferred
    ? null
    : findLabel(lines, usable.secondaryVolumeLabels)
  const chosen = preferred ?? secondary

  const fees = findLabel(lines, usable.feeLabels)
  const count = findLabel(lines, usable.transactionCountLabels, readCountOnLine)
  const netProcessed = findLabel(lines, usable.netProcessedLabels)
  const funded = findLabel(lines, usable.fundedLabels)

  // A single figure cannot be both the pre-fee volume and the post-fee net —
  // reconciling it against itself would look like proof when it is the
  // opposite: the statement only gave us the net number.
  const netIsSameField =
    !!chosen && !!netProcessed && chosen.name === netProcessed.name
  const check = netIsSameField
    ? null
    : reconcile(
        chosen?.amount ?? null,
        fees?.amount ?? null,
        netProcessed?.amount ?? null,
      )

  const buildFinancials = (confirmed: boolean): NormalizedFinancials => ({
    ...EMPTY_FINANCIALS,
    // Only a confirmed reading fills the normalized field. An unconfirmed
    // candidate stays out rather than being passed off as gross volume.
    grossCardVolume: confirmed ? (chosen?.amount ?? null) : null,
    submittedVolume:
      confirmed && /submitted/i.test(chosen?.name ?? '')
        ? (chosen?.amount ?? null)
        : null,
    processingFees: fees?.amount ?? null,
    netProcessedAmount: netProcessed?.amount ?? null,
    fundedAmount: funded?.amount ?? null,
  })

  // A processor we have not mapped never yields a confident number, however
  // familiar the wording looks.
  if (!family.verified && family.family !== 'generic') {
    return {
      family: family.family,
      familyName: family.displayName,
      familyVerified: false,
      processingVolume: null,
      source: null,
      transactionCount: count?.amount ?? null,
      transactionCountSource: count?.name ?? null,
      confidence: 'review-required',
      reconciliation: check,
      excluded,
      reviewReason: `${family.displayName} statements are not mapped yet, and its field names are not assumed to mean what another processor's do. Confirm the processing volume before quoting.`,
      financials: buildFinancials(false),
    }
  }

  if (!chosen) {
    return {
      family: family.family,
      familyName: family.displayName,
      familyVerified: family.verified,
      processingVolume: null,
      source: null,
      transactionCount: count?.amount ?? null,
      transactionCountSource: count?.name ?? null,
      confidence: 'review-required',
      reconciliation: check,
      excluded,
      reviewReason:
        'No field on this statement could be identified as pre-fee card volume. Enter it from the paper.',
      financials: buildFinancials(false),
    }
  }

  // Reconciliation proves it; a verified family plus a preferred label is
  // strong on its own; anything less asks for a second pair of eyes.
  let confidence: VolumeResolution['confidence']
  let reviewReason: string | null = null

  if (netIsSameField) {
    confidence = 'review-required'
    reviewReason = `The only figure this statement offers — "${chosen.name}" — is the one that already has fees taken out. Enter the pre-fee card volume from the paper.`
  } else if (check?.holds) {
    confidence = 'high'
  } else if (check && !check.holds) {
    confidence = 'review-required'
    reviewReason = `"${chosen.name}" minus fees does not equal the statement's net figure — out by ${check.delta.toFixed(2)}. Confirm which number is the pre-fee volume.`
  } else if (family.verified && preferred) {
    confidence = 'high'
  } else if (preferred) {
    confidence = 'medium'
  } else {
    confidence = 'review-required'
    reviewReason = `"${chosen.name}" is an ambiguous label on an unrecognised processor. Confirm it is card sales before fees.`
  }

  return {
    family: family.family,
    familyName: family.displayName,
    familyVerified: family.verified,
    processingVolume: confidence === 'review-required' ? null : chosen.amount,
    source: chosen.name,
    transactionCount: count?.amount ?? null,
    transactionCountSource: count?.name ?? null,
    confidence,
    reconciliation: check,
    excluded,
    reviewReason,
    financials: buildFinancials(confidence !== 'review-required'),
  }
}

export type { ProcessorFamily }
