import type { OfferInput, StatementInput } from './pricing'
import type { WorksheetState } from './worksheet'

const STORAGE_KEY = 'uscs.savedProposals.v1'

export interface ContactInput {
  companyName: string
  contactName: string
  phone: string
}

export interface ProposalSnapshot {
  contact: ContactInput
  statement: StatementInput
  offer: OfferInput
  worksheet: WorksheetState
}

export interface SavedProposal extends ProposalSnapshot {
  id: string
  savedAt: string
  /** Monthly savings at save time, so the list renders without recomputing. */
  monthlySavings: number
}

function safeParse(raw: string | null): SavedProposal[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as SavedProposal[]) : []
  } catch {
    return []
  }
}

export function loadSavedProposals(): SavedProposal[] {
  if (typeof window === 'undefined') return []
  return safeParse(window.localStorage.getItem(STORAGE_KEY))
}

export function persistSavedProposals(proposals: SavedProposal[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(proposals))
  } catch {
    // Quota or private-mode failures are non-fatal — the draft stays in memory.
  }
}

export function newProposalId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `p-${Date.now()}-${Math.floor(Math.random() * 1e6)}`
}
