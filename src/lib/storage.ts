import type { OfferInput, StatementInput } from './pricing'
import type { FeeOverrides, ParsedStatement } from './statement/types'
import type { WorksheetState } from './worksheet'

const SAVED_KEY = 'uscs.savedProposals.v1'
const DRAFT_KEY = 'uscs.workingDraft.v1'
const REP_KEY = 'uscs.rep.v1'

export interface ContactInput {
  companyName: string
  contactName: string
  phone: string
}

/** The rep sending the proposal. Carried onto the merchant PDF. */
export interface RepDetails {
  name: string
  phone: string
  email: string
}

export const EMPTY_REP: RepDetails = { name: '', phone: '', email: '' }

export interface ProposalSnapshot {
  contact: ContactInput
  statement: StatementInput
  offer: OfferInput
  worksheet: WorksheetState
  /**
   * The parsed statement, so a reopened proposal still knows what was excluded
   * — without it the merchant PDF quietly drops its ACH/check disclosure.
   */
  parsedStatement?: ParsedStatement | null
  feeOverrides?: FeeOverrides
  /**
   * Whether the agent has typed in the worksheet. Persisted so a reload does
   * not either discard their hand-priced rows or freeze a worksheet that was
   * still tracking the statement.
   */
  worksheetEdited?: boolean
}

export interface SavedProposal extends ProposalSnapshot {
  id: string
  savedAt: string
  /** Monthly savings at save time, so the list renders without recomputing. */
  monthlySavings: number
}

function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Quota or private-mode failures are non-fatal — work stays in memory.
  }
}

export function loadSavedProposals(): SavedProposal[] {
  const value = read<SavedProposal[]>(SAVED_KEY, [])
  return Array.isArray(value) ? value : []
}

export function persistSavedProposals(proposals: SavedProposal[]): void {
  write(SAVED_KEY, proposals)
}

/**
 * The proposal currently being worked on. Persisted continuously so a reload,
 * a closed tab, or a dead laptop battery does not cost the rep their work.
 */
export function loadDraft(): ProposalSnapshot | null {
  return read<ProposalSnapshot | null>(DRAFT_KEY, null)
}

export function persistDraft(draft: ProposalSnapshot): void {
  write(DRAFT_KEY, draft)
}

export function clearDraft(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(DRAFT_KEY)
  } catch {
    // Nothing to do — the next write overwrites it anyway.
  }
}

export function loadRep(): RepDetails {
  const value = read<RepDetails>(REP_KEY, EMPTY_REP)
  return { ...EMPTY_REP, ...value }
}

export function persistRep(rep: RepDetails): void {
  write(REP_KEY, rep)
}

export function newProposalId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `p-${Date.now()}-${Math.floor(Math.random() * 1e6)}`
}
