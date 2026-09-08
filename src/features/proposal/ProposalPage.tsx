import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { useProposal } from '../../state/ProposalContext'
import { ContactCard } from './ContactCard'
import { OfferBuilder } from './OfferBuilder'
import { PricingSummary } from './PricingSummary'
import { SavingsHero } from './SavingsHero'
import { StatementSection } from './StatementSection'
import styles from './ProposalPage.module.css'

export function ProposalPage() {
  const { saveDraft, totals, startNewProposal, volumeNeedsConfirmation } =
    useProposal()
  const navigate = useNavigate()
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    },
    [],
  )

  const handleSave = () => {
    const record = saveDraft()
    const label = record.contact.companyName.trim() || 'Untitled proposal'
    setSavedAt(`Saved — ${label}`)
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setSavedAt(null), 4000)
  }

  const openSummary = () => navigate('/summary')

  return (
    <section data-print="page">
      <PageHeader
        title="New Cost Proposal"
        subtitle="Upload a statement or enter the merchant information manually."
        action={
          <Button
            variant="header"
            data-print="hide"
            onClick={() =>
              document
                .querySelector<HTMLElement>('[data-statement-section]')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }
          >
            Upload Statement
          </Button>
        }
      />

      <ContactCard />
      <SavingsHero />
      <StatementSection />

      <div className={styles.lower} data-print="lower">
        <OfferBuilder />
        <PricingSummary />
      </div>

      <div className={styles.actions} data-print="hide">
        {savedAt ? <span className={styles.saveNotice}>{savedAt}</span> : null}
        <Button onClick={startNewProposal}>Start new</Button>
        <Button onClick={handleSave}>Save Draft</Button>
        <Button
          primary
          onClick={openSummary}
          disabled={!totals.volume || volumeNeedsConfirmation}
          title={
            volumeNeedsConfirmation
              ? 'Confirm the processing volume before generating a merchant proposal.'
              : undefined
          }
        >
          Generate Merchant PDF
        </Button>
      </div>
    </section>
  )
}
