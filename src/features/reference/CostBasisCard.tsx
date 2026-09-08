import { useState } from 'react'
import { Button } from '../../components/Button'
import { Callout } from '../../components/Callout'
import { Card } from '../../components/Card'
import { COST_BASIS_FIELDS, passThroughPct } from '../../lib/costBasis'
import { money, percent, sanitizeNumeric } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import styles from './CostBasisCard.module.css'

/**
 * The house cost basis every quote prices off. Defaults live in
 * `lib/costBasis.ts`; edits here override them for this browser and persist.
 */
export function CostBasisCard() {
  const { costBasis, setCostBasisField, resetCostBasis } = useProposal()

  /**
   * The inputs are held as text while they are being edited. Rendering the
   * parsed number straight back would swallow a trailing decimal point — "2."
   * reformats to "2" mid-keystroke, so "2.5" could only ever be typed as 25 —
   * and would make clearing a field impossible.
   */
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const valueFor = (key: keyof typeof costBasis) =>
    drafts[key] ?? String(costBasis[key])

  return (
    <Card>
      <div className={styles.head}>
        <div>
          <h3 className={styles.title}>USCS cost basis</h3>
          <p className={styles.sub}>
            What card volume actually costs us before margin. Every quote prices
            off these numbers, and the proposal page warns when an offer falls
            below them. Change them only for accounts on non-standard buy rates.
          </p>
        </div>
        <Button
          variant="small"
          onClick={() => {
            resetCostBasis()
            setDrafts({})
          }}
        >
          Reset to defaults
        </Button>
      </div>

      <div className={styles.grid}>
        {COST_BASIS_FIELDS.map((field) => (
          <label key={field.key} className={styles.unit}>
            {field.label}
            <input
              value={valueFor(field.key)}
              inputMode="decimal"
              aria-label={field.label}
              onChange={(e) => {
                const text = sanitizeNumeric(e.target.value)
                setDrafts((prev) => ({ ...prev, [field.key]: text }))
                setCostBasisField(field.key, parseFloat(text) || 0)
              }}
              onBlur={() =>
                setDrafts((prev) => {
                  const next = { ...prev }
                  delete next[field.key]
                  return next
                })
              }
            />
            <span className={styles.unitMark}>{field.unit}</span>
            <span className={styles.hint}>{field.hint}</span>
          </label>
        ))}
      </div>

      <div className={styles.total}>
        <span className={styles.totalLabel}>
          Blended pass-through, before per-item and platform cost
        </span>
        <span className={styles.totalValue}>
          {percent(passThroughPct(costBasis))} +{' '}
          {money(costBasis.networkPerAuth)}/auth
        </span>
      </div>

      <Callout>
        Interchange and assessments are set by the card brands and are identical
        for every processor — only the markup on top is negotiable. Revisit
        these figures each April and October when the networks publish revised
        schedules.
      </Callout>
    </Card>
  )
}
