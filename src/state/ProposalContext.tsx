import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  calcProposal,
  CARD_MIX,
  OFFER_DEFAULTS,
  type OfferInput,
  type OfferType,
  type ProposalTotals,
  type StatementInput,
} from '../lib/pricing'
import { num } from '../lib/format'
import {
  calcWorksheet,
  createWorksheetState,
  type WorksheetSide,
  type WorksheetState,
  type WorksheetTotals,
  type WorksheetVolumes,
} from '../lib/worksheet'
import {
  loadSavedProposals,
  newProposalId,
  persistSavedProposals,
  type ContactInput,
  type ProposalSnapshot,
  type SavedProposal,
} from '../lib/storage'

const EMPTY_CONTACT: ContactInput = {
  companyName: '',
  contactName: '',
  phone: '',
}

const EMPTY_STATEMENT: StatementInput = { volume: '', fees: '', txns: '' }

const DEFAULT_OFFER: OfferInput = {
  type: 'ic',
  ...OFFER_DEFAULTS.ic,
  dualPct: '3.00',
}

interface ProposalContextValue {
  contact: ContactInput
  setContactField: (field: keyof ContactInput, value: string) => void

  statement: StatementInput
  setStatementField: (field: keyof StatementInput, value: string) => void

  offer: OfferInput
  setOfferField: (field: keyof Omit<OfferInput, 'type'>, value: string) => void
  setOfferType: (type: OfferType) => void

  totals: ProposalTotals

  statementFile: File | null
  setStatementFile: (file: File | null) => void

  worksheet: WorksheetState
  setWorksheetVolume: (field: keyof WorksheetVolumes, value: string) => void
  setWorksheetRowValue: (
    rowId: string,
    side: WorksheetSide,
    field: 'fee' | 'qty' | 'rate',
    value: string,
  ) => void
  worksheetTotals: WorksheetTotals
  seedWorksheetFromProposal: () => void

  savedProposals: SavedProposal[]
  saveDraft: () => SavedProposal
  loadProposal: (id: string) => void
  deleteProposal: (id: string) => void
}

const ProposalContext = createContext<ProposalContextValue | null>(null)

export function ProposalProvider({ children }: { children: ReactNode }) {
  const [contact, setContact] = useState<ContactInput>(EMPTY_CONTACT)
  const [statement, setStatement] = useState<StatementInput>(EMPTY_STATEMENT)
  const [offer, setOffer] = useState<OfferInput>(DEFAULT_OFFER)
  const [statementFile, setStatementFile] = useState<File | null>(null)
  const [worksheet, setWorksheet] = useState<WorksheetState>(
    createWorksheetState,
  )
  const [savedProposals, setSavedProposals] =
    useState<SavedProposal[]>(loadSavedProposals)

  const setContactField = useCallback(
    (field: keyof ContactInput, value: string) =>
      setContact((prev) => ({ ...prev, [field]: value })),
    [],
  )

  const setStatementField = useCallback(
    (field: keyof StatementInput, value: string) =>
      setStatement((prev) => ({ ...prev, [field]: value })),
    [],
  )

  const setOfferField = useCallback(
    (field: keyof Omit<OfferInput, 'type'>, value: string) =>
      setOffer((prev) => ({ ...prev, [field]: value })),
    [],
  )

  /** Switching pricing model resets the rate fields to that model's defaults. */
  const setOfferType = useCallback(
    (type: OfferType) =>
      setOffer((prev) => ({ ...prev, type, ...OFFER_DEFAULTS[type] })),
    [],
  )

  const setWorksheetVolume = useCallback(
    (field: keyof WorksheetVolumes, value: string) =>
      setWorksheet((prev) => ({
        ...prev,
        volumes: { ...prev.volumes, [field]: value },
      })),
    [],
  )

  const setWorksheetRowValue = useCallback(
    (
      rowId: string,
      side: WorksheetSide,
      field: 'fee' | 'qty' | 'rate',
      value: string,
    ) =>
      setWorksheet((prev) => ({
        ...prev,
        rows: {
          ...prev.rows,
          [rowId]: {
            ...prev.rows[rowId],
            [side]: { ...prev.rows[rowId][side], [field]: value },
          },
        },
      })),
    [],
  )

  /** Splits the proposal's single volume across the card brands. */
  const seedWorksheetFromProposal = useCallback(() => {
    const volume = num(statement.volume)
    const txns = Math.round(num(statement.txns))
    setWorksheet((prev) => ({
      ...prev,
      volumes: {
        visa: (volume * CARD_MIX.visa).toFixed(2),
        mc: (volume * CARD_MIX.mc).toFixed(2),
        disc: (volume * CARD_MIX.disc).toFixed(2),
        amex: (volume * CARD_MIX.amex).toFixed(2),
      },
      rows: {
        ...prev.rows,
        item: {
          cur: { ...prev.rows.item.cur, qty: String(txns) },
          pro: { ...prev.rows.item.pro, qty: String(txns) },
        },
      },
    }))
  }, [statement.volume, statement.txns])

  const totals = useMemo(
    () => calcProposal(statement, offer),
    [statement, offer],
  )

  const worksheetTotals = useMemo(() => calcWorksheet(worksheet), [worksheet])

  const updateSaved = useCallback(
    (next: SavedProposal[]) => {
      setSavedProposals(next)
      persistSavedProposals(next)
    },
    [],
  )

  const saveDraft = useCallback(() => {
    const snapshot: ProposalSnapshot = { contact, statement, offer, worksheet }
    const record: SavedProposal = {
      ...snapshot,
      id: newProposalId(),
      savedAt: new Date().toISOString(),
      monthlySavings: totals.savings,
    }
    updateSaved([record, ...savedProposals])
    return record
  }, [contact, statement, offer, worksheet, totals.savings, savedProposals, updateSaved])

  const loadProposal = useCallback(
    (id: string) => {
      const record = savedProposals.find((p) => p.id === id)
      if (!record) return
      setContact(record.contact)
      setStatement(record.statement)
      setOffer(record.offer)
      setWorksheet(record.worksheet)
      setStatementFile(null)
    },
    [savedProposals],
  )

  const deleteProposal = useCallback(
    (id: string) => updateSaved(savedProposals.filter((p) => p.id !== id)),
    [savedProposals, updateSaved],
  )

  const value: ProposalContextValue = {
    contact,
    setContactField,
    statement,
    setStatementField,
    offer,
    setOfferField,
    setOfferType,
    totals,
    statementFile,
    setStatementFile,
    worksheet,
    setWorksheetVolume,
    setWorksheetRowValue,
    worksheetTotals,
    seedWorksheetFromProposal,
    savedProposals,
    saveDraft,
    loadProposal,
    deleteProposal,
  }

  return (
    <ProposalContext.Provider value={value}>
      {children}
    </ProposalContext.Provider>
  )
}

export function useProposal(): ProposalContextValue {
  const ctx = useContext(ProposalContext)
  if (!ctx) {
    throw new Error('useProposal must be used inside a ProposalProvider')
  }
  return ctx
}
