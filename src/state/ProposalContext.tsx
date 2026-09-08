import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
import { num, signedNum } from '../lib/format'
import {
  calcWorksheet,
  createWorksheetState,
  seedWorksheet,
  type WorksheetSeed,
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
  buildLedger,
  type InterchangeLedger,
} from '../lib/statement/interchangeRows'
import {
  CARD_BRAND_LABELS,
  CARD_TYPE_GROUP_LABELS,
  PROCESSING_METHOD_LABELS,
} from '../lib/interchange'
import {
  clearDraft,
  loadDraft,
  loadRep,
  loadSavedProposals,
  newProposalId,
  persistDraft,
  persistRep,
  persistSavedProposals,
  type ContactInput,
  type ProposalSnapshot,
  type RepDetails,
  type SavedProposal,
} from '../lib/storage'

const EMPTY_CONTACT: ContactInput = {
  companyName: '',
  contactName: '',
  phone: '',
}

const EMPTY_STATEMENT: StatementInput = { volume: '', fees: '', txns: '' }

export type AnalysisStatus = 'idle' | 'parsing' | 'ready' | 'error'

/** What the agent chooses to put in the merchant's copy. */
export interface PdfOptions {
  /** Page 2: card mix and total interchange. */
  includeCardMix: boolean
  /** Page 3: every interchange program, for agents who want the full table. */
  includeFullInterchange: boolean
}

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
  /** Every interchange line the statement disclosed, rolled up for display. */
  interchangeLedger: InterchangeLedger | null
  feeOverrides: FeeOverrides
  setFeeCategory: (feeId: string, category: FeeCategory) => void
  /** True once parsed card-only figures are driving the quote. */
  analysisApplied: boolean
  /**
   * Whether the agent has signed off on the processing volume. Families with
   * several statement layouts never reach a merchant unconfirmed.
   */
  volumeConfirmed: boolean
  confirmVolume: () => void
  /** Choose a different candidate as the processing volume. */
  pickVolumeCandidate: (amount: number, name: string) => void
  /** True when a comparison must not be generated yet. */
  volumeNeedsConfirmation: boolean
  selectStatementFile: (file: File | null) => Promise<void>

  /** Whether the statement figures are on screen. Lives here so it survives
   *  navigating between pages. */
  manualOpen: boolean
  setManualOpen: (open: boolean) => void

  rep: RepDetails
  setRepField: (field: keyof RepDetails, value: string) => void

  /** Merchant PDF options the agent chooses per proposal. */
  pdfOptions: PdfOptions
  setPdfOption: (option: keyof PdfOptions, value: boolean) => void

  /** Clears the working proposal and its saved draft. */
  startNewProposal: () => void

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
  /** True once the agent has typed in the worksheet. */
  worksheetEdited: boolean
  /** True when the per-brand split is a typical mix, not this merchant's. */
  worksheetMixAssumed: boolean
  /** True when the pass-through rows are an estimate, not statement figures. */
  worksheetCardCostEstimated: boolean

  savedProposals: SavedProposal[]
  saveDraft: () => SavedProposal
  loadProposal: (id: string) => void
  deleteProposal: (id: string) => void
}

const ProposalContext = createContext<ProposalContextValue | null>(null)

export function ProposalProvider({ children }: { children: ReactNode }) {
  // A reload should never cost the rep their work, so the proposal in progress
  // is rehydrated from the persisted draft.
  const draft = useRef<ProposalSnapshot | null>(loadDraft()).current

  const [contact, setContact] = useState<ContactInput>(
    draft?.contact ?? EMPTY_CONTACT,
  )
  const [statement, setStatement] = useState<StatementInput>(
    draft?.statement ?? EMPTY_STATEMENT,
  )
  const [offer, setOffer] = useState<OfferInput>(draft?.offer ?? EMPTY_OFFER)
  const [costBasis, setCostBasis] = useState<CostBasis>(loadCostBasis)
  const [rep, setRep] = useState<RepDetails>(loadRep)
  const [pdfOptions, setPdfOptions] = useState<PdfOptions>({
    includeCardMix: true,
    includeFullInterchange: false,
  })

  const [statementFile, setStatementFile] = useState<File | null>(null)
  const [analysisStatus, setAnalysisStatus] = useState<AnalysisStatus>('idle')
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [parsedStatement, setParsedStatement] = useState<ParsedStatement | null>(
    draft?.parsedStatement ?? null,
  )
  const [feeOverrides, setFeeOverrides] = useState<FeeOverrides>(
    draft?.feeOverrides ?? {},
  )
  const [analysisApplied, setAnalysisApplied] = useState(
    Boolean(draft?.parsedStatement),
  )
  // Open unless a parsed statement is already showing the same figures.
  const [manualOpen, setManualOpen] = useState(!draft?.parsedStatement)
  const [volumeConfirmed, setVolumeConfirmed] = useState(false)
  /** Identifies the in-flight parse, so a superseded one cannot apply. */
  const parseToken = useRef(0)

  const [worksheet, setWorksheet] = useState<WorksheetState>(
    () => draft?.worksheet ?? createWorksheetState(),
  )
  /**
   * True once the agent has typed in the worksheet. Until then it tracks the
   * statement and the offer automatically — a worksheet that silently stops
   * matching the quote is worse than no worksheet — and after that it is
   * theirs, and only the re-seed button overwrites it.
   */
  const [worksheetEdited, setWorksheetEdited] = useState(
    draft?.worksheetEdited ?? false,
  )
  const [savedProposals, setSavedProposals] =
    useState<SavedProposal[]>(loadSavedProposals)

  // Persist the working proposal on every change. Cheap enough at this size,
  // and it means a reload or a closed tab costs nothing.
  useEffect(() => {
    persistDraft({
      contact,
      statement,
      offer,
      worksheet,
      worksheetEdited,
      parsedStatement,
      feeOverrides,
    })
  }, [
    contact,
    statement,
    offer,
    worksheet,
    worksheetEdited,
    parsedStatement,
    feeOverrides,
  ])

  const setRepField = useCallback(
    (field: keyof RepDetails, value: string) =>
      setRep((prev) => {
        const next = { ...prev, [field]: value }
        persistRep(next)
        return next
      }),
    [],
  )

  const setPdfOption = useCallback(
    (option: keyof PdfOptions, value: boolean) =>
      setPdfOptions((prev) => ({ ...prev, [option]: value })),
    [],
  )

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

  const interchangeLedger = useMemo(
    () =>
      parsedStatement
        ? buildLedger(
            parsedStatement.interchangeRows ?? [],
            parsedStatement.interchangeDisclosed ?? false,
            {
              brand: CARD_BRAND_LABELS,
              type: CARD_TYPE_GROUP_LABELS,
              method: PROCESSING_METHOD_LABELS,
            },
          )
        : null,
    [parsedStatement],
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
        // Only when the statement itemised interchange. Otherwise the quote
        // falls back to the house cost basis and says it is an estimate.
        cardCost: totals.costSplitAvailable ? totals.cardCost.toFixed(2) : '',
      })
      if (parsed.merchantName) {
        setContact((prev) =>
          prev.companyName
            ? prev
            : { ...prev, companyName: parsed.merchantName! },
        )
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
        setManualOpen(true)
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
        setVolumeConfirmed(!parsed.volume?.needsConfirmation)
        setManualOpen(false)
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
    (field: keyof WorksheetVolumes, value: string) => {
      setWorksheetEdited(true)
      setWorksheet((prev) => ({
        ...prev,
        volumes: { ...prev.volumes, [field]: value },
      }))
    },
    [],
  )

  const setWorksheetRowValue = useCallback(
    (
      rowId: string,
      side: WorksheetSide,
      field: 'fee' | 'qty' | 'rate',
      value: string,
    ) => {
      setWorksheetEdited(true)
      setWorksheet((prev) => ({
        ...prev,
        rows: {
          ...prev.rows,
          [rowId]: {
            ...prev.rows[rowId],
            [side]: { ...prev.rows[rowId][side], [field]: value },
          },
        },
      }))
    },
    [],
  )

  const totals = useMemo(
    () => calcProposal(statement, offer, costBasis),
    [statement, offer, costBasis],
  )

  /**
   * The per-brand split the worksheet prices on.
   *
   * The statement's own deposit rows come first, then the interchange ledger,
   * and only if neither is there does it fall back to a typical mix — which is
   * flagged as an assumption rather than passed off as this merchant's.
   */
  const cardVolumes = useMemo(() => {
    const rows = parsedStatement?.volumes.filter((v) => v.isCard) ?? []
    const sum = (brand: string) =>
      rows
        .filter((v) => v.brand === brand)
        .reduce((acc, v) => acc + v.amount, 0)
    if (rows.length) {
      // Unbranded card volume rides with Visa, the dominant brand.
      const unbranded = sum('other')
      return {
        volumes: {
          visa: (sum('visa') + unbranded).toFixed(2),
          mc: sum('mastercard').toFixed(2),
          disc: sum('discover').toFixed(2),
          amex: sum('amex').toFixed(2),
        },
        assumed: false,
      }
    }
    const byBrand = interchangeLedger?.byBrand ?? []
    if (byBrand.length) {
      const pick = (brand: string) =>
        byBrand.find((b) => b.brand === brand)?.volume ?? 0
      return {
        volumes: {
          visa: pick('visa').toFixed(2),
          mc: pick('mastercard').toFixed(2),
          disc: pick('discover').toFixed(2),
          amex: pick('amex').toFixed(2),
        },
        assumed: false,
      }
    }
    const volume = num(statement.volume)
    return {
      volumes: {
        visa: (volume * CARD_MIX.visa).toFixed(2),
        mc: (volume * CARD_MIX.mc).toFixed(2),
        disc: (volume * CARD_MIX.disc).toFixed(2),
        amex: (volume * CARD_MIX.amex).toFixed(2),
      },
      assumed: volume > 0,
    }
  }, [parsedStatement, interchangeLedger, statement.volume])

  /**
   * Both sides of the worksheet, priced from the statement and the offer.
   *
   * The current side is rebuilt from the statement's cost buckets so its total
   * equals what the merchant actually paid; the proposed side is the offer as
   * typed. Interchange and network fees go in identically on both, so the
   * saving the worksheet shows is processor pricing and nothing else.
   */
  const worksheetSeed = useMemo((): WorksheetSeed => {
    const cardFees = signedNum(statement.fees)
    // Pass-through goes in identically on both sides. Where the statement
    // itemised interchange those are its own figures; where it did not, the
    // estimate from the cost basis stands in and the panel says so.
    const passInterchange = statementTotals?.costSplitAvailable
      ? statementTotals.interchange
      : totals.cardCost
    const passNetwork = statementTotals?.costSplitAvailable
      ? statementTotals.networkFees
      : 0

    const markup = statementTotals?.processorMarkup ?? 0
    const perItem = statementTotals?.transactionMarkup ?? 0
    const monthly = statementTotals?.monthlyFees ?? 0
    // Whatever the named buckets do not account for. Deriving it rather than
    // reading a bucket is what keeps the current column equal to what the
    // merchant actually paid, on every pricing model.
    const other =
      cardFees - passInterchange - passNetwork - markup - perItem - monthly

    return {
      volumes: cardVolumes.volumes,
      transactions: num(statement.txns),
      interchange: passInterchange,
      networkFees: passNetwork,
      currentMarkup: markup,
      currentPerItem: perItem,
      currentMonthly: monthly,
      currentOther: other,
      offerMarkupPct: num(offer.markup),
      offerPerItem: num(offer.item),
      offerMonthly: num(offer.monthly),
      offerEquipment: num(offer.equipment),
    }
  }, [cardVolumes, statement, statementTotals, totals.cardCost, offer])

  // While the agent has not typed in it, the worksheet follows the statement
  // and the offer. The moment they do, it is theirs.
  useEffect(() => {
    if (worksheetEdited) return
    setWorksheet(seedWorksheet(worksheetSeed))
  }, [worksheetEdited, worksheetSeed])

  const seedWorksheetFromProposal = useCallback(() => {
    setWorksheet(seedWorksheet(worksheetSeed))
    setWorksheetEdited(false)
  }, [worksheetSeed])

  const worksheetTotals = useMemo(() => calcWorksheet(worksheet), [worksheet])

  const updateSaved = useCallback((next: SavedProposal[]) => {
    setSavedProposals(next)
    persistSavedProposals(next)
  }, [])

  const saveDraft = useCallback(() => {
    const snapshot: ProposalSnapshot = {
      contact,
      statement,
      offer,
      worksheet,
      worksheetEdited,
      parsedStatement,
      feeOverrides,
    }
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
    worksheetEdited,
    parsedStatement,
    feeOverrides,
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
      // A reopened proposal keeps the worksheet exactly as it was saved.
      setWorksheetEdited(record.worksheetEdited ?? true)
      parseToken.current++
      setStatementFile(null)
      setParsedStatement(record.parsedStatement ?? null)
      setAnalysisStatus(record.parsedStatement ? 'ready' : 'idle')
      setAnalysisError(null)
      setFeeOverrides(record.feeOverrides ?? {})
      setAnalysisApplied(Boolean(record.parsedStatement))
      setVolumeConfirmed(!record.parsedStatement?.volume?.needsConfirmation)
      setManualOpen(!record.parsedStatement)
    },
    [savedProposals],
  )

  const confirmVolume = useCallback(() => setVolumeConfirmed(true), [])

  const pickVolumeCandidate = useCallback(
    (amount: number, name: string) => {
      setStatement((prev) => ({ ...prev, volume: amount.toFixed(2) }))
      setParsedStatement((prev) =>
        prev?.volume
          ? {
              ...prev,
              volume: { ...prev.volume, processingVolume: amount, source: name },
            }
          : prev,
      )
    },
    [],
  )

  const startNewProposal = useCallback(() => {
    parseToken.current++
    setContact(EMPTY_CONTACT)
    setStatement(EMPTY_STATEMENT)
    setOffer(EMPTY_OFFER)
    setWorksheet(createWorksheetState())
    setWorksheetEdited(false)
    setStatementFile(null)
    setParsedStatement(null)
    setFeeOverrides({})
    setAnalysisApplied(false)
    setAnalysisStatus('idle')
    setAnalysisError(null)
    setManualOpen(true)
    setVolumeConfirmed(false)
    clearDraft()
  }, [])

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
    interchangeLedger,
    feeOverrides,
    setFeeCategory,
    analysisApplied,
    volumeConfirmed,
    confirmVolume,
    pickVolumeCandidate,
    volumeNeedsConfirmation: Boolean(
      parsedStatement?.volume?.needsConfirmation && !volumeConfirmed,
    ),
    selectStatementFile,
    manualOpen,
    setManualOpen,
    rep,
    setRepField,
    pdfOptions,
    setPdfOption,
    startNewProposal,
    worksheet,
    setWorksheetVolume,
    setWorksheetRowValue,
    worksheetTotals,
    worksheetEdited,
    worksheetMixAssumed: cardVolumes.assumed,
    worksheetCardCostEstimated: !totals.cardCostStated,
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
