import { CHASE } from './chase'
import { CLOVER } from './clover'
import { ELAVON } from './elavon'
import { FISERV } from './fiserv'
import { GENERIC } from './generic'
import { GLOBAL_PAYMENTS } from './globalPayments'
import { HEARTLAND } from './heartland'
import { QUICKBOOKS } from './quickbooks'
import { NORTH_AMERICAN_BANCARD } from './northAmericanBancard'
import { PAYPAL } from './paypal'
import { SQUARE } from './square'
import { STRIPE } from './stripe'
import { TOAST } from './toast'
import { WORLDPAY } from './worldpay'
import { TSYS } from './tsys'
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
  ELAVON,
  WORLDPAY,
  TOAST,
  PAYPAL,
  STRIPE,
  CLOVER,
  NORTH_AMERICAN_BANCARD,
  GENERIC,
}

/** Verified mappings first — a verified family should win a tie. */
export const FAMILIES: FamilyMapping[] = [
  // Reseller brands are tested first: recognising "Clover" or "North" has to
  // beat the platform markers those statements also carry.
  CLOVER,
  NORTH_AMERICAN_BANCARD,
  TOAST,
  PAYPAL,
  STRIPE,
  ELAVON,
  WORLDPAY,
  GLOBAL_PAYMENTS,
  TSYS,
  FISERV,
  CHASE,
  HEARTLAND,
  SQUARE,
  QUICKBOOKS,
]

/** Mappings a reseller brand can route to, by structure. */
const PLATFORMS: FamilyMapping[] = [FISERV, TSYS]

/**
 * Works out which platform produced a reseller's statement.
 *
 * North prints on Fiserv, TSYS or its own layout, and the labels mean
 * different things on each — so the structure decides, not the brand.
 */
export function detectPlatform(
  brand: FamilyMapping,
  text: string,
): FamilyMapping | null {
  if (!brand.delegatesTo?.length) return null
  for (const platform of PLATFORMS) {
    if (!brand.delegatesTo.includes(platform.family)) continue
    const markers = platform.platformMarkers ?? []
    if (markers.some((re) => re.test(text))) return platform
  }
  return null
}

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
  consumed?: string[],
): FieldReading | null {
  for (const candidate of labels) {
    for (let i = 0; i < lines.length; i++) {
      const amount = read(lines[i], candidate.label)
      if (amount === null) continue
      if (candidate.section && !candidate.section.test(sectionAt(lines, i))) {
        continue
      }
      consumed?.push(lines[i])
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
  volume: number | null,
  deductions: number | null,
  net: number | null,
): Reconciliation | null {
  if (volume === null || deductions === null || net === null) return null
  const delta = volume - deductions - net
  return {
    volume,
    deductions,
    net,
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
  const brand = detectFamily(text)
  // A reseller brand only tells us who sold the account; the layout underneath
  // decides what the labels mean.
  const platform = detectPlatform(brand, text)
  const family = platform ?? brand
  const usable = family.verified && family.preferredVolumeLabels.length
    ? family
    : family.preferredVolumeLabels.length
      ? family
      : GENERIC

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

  // Everything the agent could reasonably choose instead, best first. Families
  // that need confirmation present this list rather than a single answer.
  const candidates: VolumeResolution['candidates'] = []
  const seen = new Set<string>()
  for (const [labels, isPreferred] of [
    [usable.preferredVolumeLabels, true],
    [usable.secondaryVolumeLabels, false],
  ] as const) {
    for (const label of labels) {
      const hit = findLabel(lines, [label])
      if (!hit || seen.has(hit.name)) continue
      seen.add(hit.name)
      candidates.push({ ...hit, preferred: isPreferred })
    }
  }

  // Deductions that are not the cost of processing a card.
  const excludedFees: VolumeResolution['excludedFees'] = []
  for (const bad of usable.excludedFeeLabels) {
    const hit = findLabel(lines, [bad])
    if (hit) {
      excludedFees.push({ name: hit.name, amount: hit.amount, because: bad.because })
    }
  }

  const passThrough = findLabel(lines, usable.passThroughFeeLabels)

  const consumedLines: string[] = []
  // The grand total is consumed so it cannot be billed twice. A category
  // subtotal is only a fallback for reconciliation and stays visible to the
  // classifier.
  const fees =
    findLabel(lines, usable.feeLabels, readOnLine, consumedLines) ??
    findLabel(lines, usable.categoryFeeLabels ?? [], readOnLine)
  const count = findLabel(lines, usable.transactionCountLabels, readCountOnLine)
  const netProcessed = findLabel(lines, usable.netProcessedLabels)
  const funded = findLabel(lines, usable.fundedLabels)

  // A single figure cannot be both the pre-fee volume and the post-fee net —
  // reconciling it against itself would look like proof when it is the
  // opposite: the statement only gave us the net number.
  const netIsSameField =
    !!chosen && !!netProcessed && chosen.name === netProcessed.name
  // Everything the statement takes off the volume, not just the processing
  // fees — otherwise a statement that also withholds lending or delivery
  // charges never balances and a correct volume looks wrong.
  const deductions =
    fees === null && passThrough === null && !excludedFees.length
      ? null
      : (fees?.amount ?? 0) +
        (passThrough?.amount ?? 0) +
        excludedFees.reduce((sum, f) => sum + f.amount, 0)

  const check = netIsSameField
    ? null
    : reconcile(chosen?.amount ?? null, deductions, netProcessed?.amount ?? null)

  const buildFinancials = (confirmed: boolean): NormalizedFinancials => ({
    ...EMPTY_FINANCIALS,
    passThroughCosts: passThrough?.amount ?? null,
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
      candidates,
      excludedFees,
      consumedLines,
      needsConfirmation: true,
      confirmationPrompt: brand.confirmationPrompt ?? null,
      platform: platform?.family ?? null,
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
      candidates,
      excludedFees,
      consumedLines,
      needsConfirmation: true,
      confirmationPrompt: brand.confirmationPrompt ?? null,
      platform: platform?.family ?? null,
      reviewReason:
        'No field on this statement could be identified as pre-fee card volume. Enter it from the paper.',
      financials: buildFinancials(false),
    }
  }

  // Reconciliation proves it; a verified family plus a preferred label is
  // strong on its own; anything less asks for a second pair of eyes.
  let confidence: VolumeResolution['confidence']
  let reviewReason: string | null = null
  // Some families print several layouts, so even a clean match is a proposal
  // to the agent rather than an answer.
  const needsConfirmation = Boolean(brand.requiresConfirmation)

  if (needsConfirmation) {
    // Keep the best candidate visible so the agent can accept it in one click,
    // but never let it reach a comparison unconfirmed.
    confidence = 'review-required'
    reviewReason = brand.confirmationPrompt ?? null
  } else if (netIsSameField) {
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
    processingVolume:
      confidence === 'review-required' && !needsConfirmation
        ? null
        : chosen.amount,
    source: chosen.name,
    transactionCount: count?.amount ?? null,
    transactionCountSource: count?.name ?? null,
    confidence,
    reconciliation: check,
    excluded,
    candidates,
    excludedFees,
    consumedLines,
    needsConfirmation,
    confirmationPrompt: needsConfirmation
      ? (brand.confirmationPrompt ?? null)
      : null,
    platform: platform?.family ?? null,
    reviewReason,
    financials: buildFinancials(confidence !== 'review-required'),
  }
}

export type { ProcessorFamily }
