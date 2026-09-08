import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { PageHeader } from '../../components/PageHeader'
import { money, num, percent } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import styles from './SavedProposalsPage.module.css'

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
}

export function SavedProposalsPage() {
  const { savedProposals, loadProposal, deleteProposal } = useProposal()
  const navigate = useNavigate()
  /** Id awaiting a second click — deleting a proposal has no undo. */
  const [confirming, setConfirming] = useState<string | null>(null)

  const handleOpen = (id: string) => {
    loadProposal(id)
    navigate('/')
  }

  return (
    <section data-print="page">
      <PageHeader
        title="Saved Proposals"
        subtitle="Saved merchant proposals will appear here."
      />

      {savedProposals.length === 0 ? (
        <Card>
          <div className={styles.empty}>
            No saved proposals yet. Build a proposal and choose{' '}
            <b>Save Draft</b> to keep it here.
          </div>
        </Card>
      ) : (
        <div className={styles.list}>
          {savedProposals.map((proposal) => {
            const volume = num(proposal.statement.volume)
            const fees = num(proposal.statement.fees)
            const rate = volume ? (fees / volume) * 100 : 0
            return (
              <Card key={proposal.id} className={styles.item}>
                <div className={styles.meta}>
                  <div className={styles.name}>
                    {proposal.contact.companyName.trim() ||
                      'Untitled proposal'}
                  </div>
                  <div className={styles.detail}>
                    {new Date(proposal.savedAt).toLocaleString(
                      'en-US',
                      DATE_FORMAT,
                    )}
                    {' · '}
                    {money(volume)} volume
                    {' · '}
                    {percent(rate)} current rate
                    {' · '}
                    {proposal.offer.type === 'dual'
                      ? 'Dual pricing'
                      : 'Interchange+'}
                  </div>
                </div>

                <div className={styles.figures}>
                  <div className={styles.savings}>
                    <b>{money(proposal.monthlySavings)}</b>
                    <span>Monthly Savings</span>
                  </div>
                  <div className={styles.itemActions}>
                    {confirming === proposal.id ? (
                      <>
                        <Button
                          variant="small"
                          onClick={() => setConfirming(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="small"
                          className={styles.danger}
                          onClick={() => {
                            deleteProposal(proposal.id)
                            setConfirming(null)
                          }}
                        >
                          Delete for good
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="small"
                        onClick={() => setConfirming(proposal.id)}
                      >
                        Delete
                      </Button>
                    )}
                    <Button
                      variant="small"
                      primary
                      onClick={() => handleOpen(proposal.id)}
                    >
                      Open
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </section>
  )
}
