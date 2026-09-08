import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  calcProposal,
  CARD_MIX,
  EMPTY_OFFER,
  floorRate,
  type OfferInput,
  type OfferType,
  type ProposalTotals,
  type StatementInput,
} from '../lib/pricing'
import {
  DEFAULT_COST_BASIS,
  loadCostBasis,
  persistCostBasis,
  type CostBasis,
} from '../lib/costBasis'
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
  parseStatementFile,
  summarize,
  type FeeCategory,
  type FeeOverrides,
  type ParsedStatement,
  type StatementTotals,
} from '../lib/statement'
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

export type AnalysisStatus = 'idle' | 'parsing' | 'ready' | 'error'

interface ProposalContextValue {
  contact: ContactInput
  setContactField: (field: keyof ContactInput, value: string) => void

  statement: StatementInput
  setStatementField: (field: keyof StatementInput, value: string) => void

  offer: OfferInput
  setOfferField: (field: keyof Omit<OfferInput, 'type'>, value: string) => void
  setOfferType: (type: OfferType) => void

  costBasis: CostBasis
  setCostBasisField: (field: keyof CostBasis, value: number) => void
  resetCostBasis: () => void
  /** Lowest effective rate this account can be quoted at without losing money. */
  floorRate: number

  totals: ProposalTotals

  statementFile: File | null
  analysisStatus: AnalysisStatus
  analysisError: string | null
  parsedStatement: ParsedStatement | null
  statementTotals: StatementTotals | null
  feeOverrides: FeeOverrides
  setFeeCategory: (feeId: string, category: FeeCategory) => void
  /** True once parsed card-only figures are driving the quote. */
  analysisApplied: boolean
  selectStatementFile: (file: File | null) => Promise<void>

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
  const [offer, setOffer] = useState<OfferInput>(EMPTY_OFFER)
  const [costBasis, setCostBasis] = useState<CostBasis>(loadCostBasis)

  const [statementFile, setStatementFile] = useState<File | null>(null)
  const [analysisStatus, setAnalysisStatus] = useState<AnalysisStatus>('idle')
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [parsedStatement, setParsedStatement] = useState<ParsedStatement | null>(
    null,
  )
  const [feeOverrides, setFeeOverrides] = useState<FeeOverrides>({})
  const [analysisApplied, setAnalysisApplied] = useState(false)
  /** Identifies the in-flight parse, so a superseded one cannot apply. */
  const parseToken = useRef(0)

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

  /** Sell rates are never auto-filled — switching model only clears them. */
  const setOfferType = useCallback(
    (type: OfferType) => setOffer({ ...EMPTY_OFFER, type }),
    [],
  )

  const setCostBasisField = useCallback(
    (field: keyof CostBasis, value: number) =>
      setCostBasis((prev) => {
        const next = { ...prev, [field]: value }
        persistCostBasis(next)
        return next
      }),
    [],
  )

  const resetCostBasis = useCallback(() => {
    setCostBasis(DEFAULT_COST_BASIS)
    persistCostBasis(DEFAULT_COST_BASIS)
  }, [])

  const statementTotals = useMemo(
    () => (parsedStatement ? summarize(parsedStatement, feeOverrides) : null),
    [parsedStatement, feeOverrides],
  )

  /**
   * Pushes the card-only figures from a parsed statement into the quote.
   * Called as soon as a statement is read, and again whenever the rep
   * reclassifies a line — there is no separate "apply" step.
   */
  const applyParsed = useCallback(
    (parsed: ParsedStatement, overrides: FeeOverrides) => {
      const totals = summarize(parsed, overrides)
      setStatement({
        volume: totals.cardVolume.toFixed(2),
        fees: totals.cardFees.toFixed(2),
        txns: String(totals.cardTxns),
      })
      if (parsed.merchantName) {
        setContact((prev) =>
          prev.companyName
            ? prev
            : { ...prev, companyName: parsed.merchantName! },
        )
      }
      const cards = parsed.volumes.filter((v) => v.isCard)
      if (cards.length) {
        const pick = (brand: string) =>
          cards
            .filter((v) => v.brand === brand)
            .reduce((sum, v) => sum + v.amount, 0)
        const other = cards
          .filter((v) => v.brand === 'other')
          .reduce((sum, v) => sum + v.amount, 0)
        setWorksheet((prev) => ({
          ...prev,
          volumes: {
            // Unbranded card volume rides with Visa, the dominant brand.
            visa: (pick('visa') + other).toFixed(2),
            mc: pick('mastercard').toFixed(2),
            disc: pick('discover').toFixed(2),
            amex: pick('amex').toFixed(2),
          },
          rows: {
            ...prev.rows,
            item: {
              cur: { ...prev.rows.item.cur, qty: String(totals.cardTxns) },
              pro: { ...prev.rows.item.pro, qty: String(totals.cardTxns) },
            },
          },
        }))
      }
      setAnalysisApplied(true)
    },
    [],
  )

  const setFeeCategory = useCallback(
    (feeId: string, category: FeeCategory) => {
      const next = { ...feeOverrides, [feeId]: category }
      setFeeOverrides(next)
      if (parsedStatement) applyParsed(parsedStatement, next)
    },
    [feeOverrides, parsedStatement, applyParsed],
  )

  const selectStatementFile = useCallback(
    async (file: File | null) => {
      const token = ++parseToken.current
      setStatementFile(file)
      setFeeOverrides({})
      setAnalysisApplied(false)
      setParsedStatement(null)
      setAnalysisError(null)

      if (!file) {
        setAnalysisStatus('idle')
        return
      }

      setAnalysisStatus('parsing')
      try {
        const parsed = await parseStatementFile(file)
        // A slow parse must not overwrite a newer file, or reappear after the
        // rep already removed the one it belongs to.
        if (token !== parseToken.current) return
        setParsedStatement(parsed)
        applyParsed(parsed, {})
        setAnalysisStatus('ready')
      } catch (err) {
        if (token !== parseToken.current) return
        setAnalysisError(
          err instanceof Error
            ? err.message
            : 'This statement could not be read.',
        )
        setAnalysisStatus('error')
      }
    },
    [applyParsed],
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
    () => calcProposal(statement, offer, costBasis),
    [statement, offer, costBasis],
  )

  const worksheetTotals = useMemo(() => calcWorksheet(worksheet), [worksheet])

  const updateSaved = useCallback((next: SavedProposal[]) => {
    setSavedProposals(next)
    persistSavedProposals(next)
  }, [])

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
  }, [
    contact,
    statement,
    offer,
    worksheet,
    totals.savings,
    savedProposals,
    updateSaved,
  ])

  const loadProposal = useCallback(
    (id: string) => {
      const record = savedProposals.find((p) => p.id === id)
      if (!record) return
      setContact(record.contact)
      setStatement(record.statement)
      setOffer(record.offer)
      setWorksheet(record.worksheet)
      parseToken.current++
      setStatementFile(null)
      setParsedStatement(null)
      setAnalysisStatus('idle')
      setAnalysisError(null)
      setFeeOverrides({})
      setAnalysisApplied(false)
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
    costBasis,
    setCostBasisField,
    resetCostBasis,
    floorRate: floorRate(costBasis, totals.volume, totals.txns),
    totals,
    statementFile,
    analysisStatus,
    analysisError,
    parsedStatement,
    statementTotals,
    feeOverrides,
    setFeeCategory,
    analysisApplied,
    selectStatementFile,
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
