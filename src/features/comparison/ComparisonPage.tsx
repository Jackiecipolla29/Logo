import { useState } from 'react'
import { Callout } from '../../components/Callout'
import { PageHeader } from '../../components/PageHeader'
import { Tabs, type TabDef } from '../../components/Tabs'
import { PRICING_MODEL_LABELS } from '../../lib/statement'
import { useProposal } from '../../state/ProposalContext'
import { CostBreakdown } from './CostBreakdown'
import { InterchangeDetail } from './InterchangeDetail'
import { SavingsSummary } from './SavingsSummary'
import { Worksheet } from './Worksheet'
import styles from './ComparisonPage.module.css'

type TabId = 'savings' | 'interchange' | 'fees' | 'worksheet'

export function ComparisonPage() {
  const { totals, parsedStatement, statementTotals, interchangeLedger } =
    useProposal()
  const [tab, setTab] = useState<TabId>('savings')

  const rowCount = interchangeLedger?.rows.length ?? 0
  const tabs: Array<TabDef<TabId>> = [
    { id: 'savings', label: 'Savings summary' },
    { id: 'interchange', label: 'Interchange detail', count: rowCount || undefined },
    { id: 'fees', label: 'Fee detail', count: parsedStatement?.fees.length },
    { id: 'worksheet', label: 'Rate worksheet' },
  ]

  return (
    <section data-print="page">
      <PageHeader
        title="Detailed Pricing Comparison"
        subtitle="Where the merchant's processing cost actually goes — and which part of it a USCS proposal can change."
      />

      {parsedStatement?.pricingModel ? (
        <div className={styles.modelBar}>
          <span className={styles.modelLabel}>Current pricing model</span>
          <span className={styles.modelValue}>
            {PRICING_MODEL_LABELS[parsedStatement.pricingModel]}
          </span>
          <span className={styles.modelReason}>
            {parsedStatement.pricingModelReason}
          </span>
        </div>
      ) : null}

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === 'savings' ? (
        totals.volume ? (
          <SavingsSummary totals={totals} estimated={!totals.cardCostStated} />
        ) : (
          <Callout tone="boxed">
            Add a statement or enter the merchant's figures on the proposal page
            and the comparison fills in here.
          </Callout>
        )
      ) : null}

      {tab === 'interchange' ? (
        interchangeLedger ? (
          <InterchangeDetail
            ledger={interchangeLedger}
            pricingModel={parsedStatement?.pricingModel ?? 'unknown'}
            pricingModelReason={parsedStatement?.pricingModelReason ?? ''}
          />
        ) : (
          <Callout tone="boxed">
            Upload a statement on the proposal page to read its interchange
            detail. Nothing is estimated here — this tab shows only what a
            statement actually states.
          </Callout>
        )
      ) : null}

      {tab === 'fees' ? (
        parsedStatement && statementTotals ? (
          <CostBreakdown totals={statementTotals} statement={parsedStatement} />
        ) : (
          <Callout tone="boxed">
            Upload a statement on the proposal page to see its fees split into
            card cost and processor cost.
          </Callout>
        )
      ) : null}

      {tab === 'worksheet' ? <Worksheet /> : null}
    </section>
  )
}
