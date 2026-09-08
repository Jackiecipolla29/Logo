import { useState } from 'react'
import { Callout } from '../../components/Callout'
import { money, percent } from '../../lib/format'
import type { FeeCategory } from '../../lib/statement'
import { useProposal } from '../../state/ProposalContext'
import { cx } from '../../lib/cx'
import { VolumeVerification } from './VolumeVerification'
import styles from './StatementReview.module.css'

const CATEGORIES: Array<{ value: FeeCategory; label: string; title: string }> = [
  { value: 'card', label: 'Card', title: 'Card processing fee — counts toward the quote' },
  { value: 'account', label: 'Acct', title: 'Account-level fee — counts toward the quote' },
  { value: 'noncard', label: 'ACH', title: 'ACH / check fee — excluded from the quote' },
]

/**
 * Confirmation that the statement was read correctly, and nothing more.
 *
 * The figures are already in the quote by the time this renders. The per-line
 * detail exists so a misread can be corrected, but it stays folded away — the
 * rep should only need it when a number looks wrong.
 */
export function StatementReview() {
  const {
    parsedStatement,
    statementTotals,
    feeOverrides,
    setFeeCategory,
    volumeConfirmed,
    confirmVolume,
    pickVolumeCandidate,
  } = useProposal()
  const [showLines, setShowLines] = useState(false)

  if (!parsedStatement || !statementTotals) return null

  const t = statementTotals
  const categoryOf = (id: string, fallback: FeeCategory): FeeCategory =>
    feeOverrides[id] ?? fallback

  return (
    <div className={styles.review}>
      <div className={styles.readout}>
        <div className={styles.readoutMain}>
          <span className={styles.readoutLabel}>
            {parsedStatement.processor} statement read
          </span>
          <span className={styles.readoutFigures}>
            {money(t.cardVolume)} card volume ·{' '}
            {t.cardTxns.toLocaleString('en-US')} transactions ·{' '}
            {money(t.cardFees)} fees · {percent(t.cardEffectiveRate)} effective
          </span>
          {t.hasNonCard ? (
            <span className={styles.readoutExcluded}>
              Excluded {money(t.nonCardVolume)} of check / ACH volume and{' '}
              {money(t.nonCardFees)} of fees charged on it — not card processing.
            </span>
          ) : null}
        </div>
        <button
          type="button"
          className={styles.disclosure}
          aria-expanded={showLines}
          onClick={() => setShowLines((v) => !v)}
        >
          {showLines ? 'Hide detail' : 'Check detail'}
        </button>
      </div>

      {/* Where the numbers came from, before anything reaches a merchant. */}
      {parsedStatement.volume ? (
        <VolumeVerification
          volume={parsedStatement.volume}
          fallbackFees={t.cardFees || null}
          confirmed={volumeConfirmed}
          onConfirm={confirmVolume}
          onPickCandidate={pickVolumeCandidate}
        />
      ) : null}

      {parsedStatement.warnings
        .filter((w) => !parsedStatement.volume || !w.startsWith('Ignored "'))
        .filter((w) => w !== parsedStatement.volume?.reviewReason)
        .map((w) => (
          <Callout key={w} tone="advisory">
            {w}
          </Callout>
        ))}

      {t.oneTimeAdjustments !== 0 ? (
        <Callout tone="warning">
          {money(Math.abs(t.oneTimeAdjustments))} of{' '}
          {t.oneTimeAdjustments < 0 ? 'credits' : 'charges'} on this statement
          look one-time. Without them the card rate is{' '}
          {percent(t.recurringCardRate)} rather than{' '}
          {percent(t.cardEffectiveRate)}. Confirm which figure represents a
          normal month before quoting.
        </Callout>
      ) : null}

      {showLines ? (
        <div className={styles.detail}>
          <div className={styles.tableWrap}>
            <table className={styles.lines}>
              <thead>
                <tr>
                  <th scope="col">Fee line</th>
                  <th scope="col" className={styles.r}>
                    Count
                  </th>
                  <th scope="col" className={styles.r}>
                    Charged on
                  </th>
                  <th scope="col" className={styles.r}>
                    Amount
                  </th>
                  <th scope="col" className={styles.r}>
                    Counts as
                  </th>
                </tr>
              </thead>
              <tbody>
                {parsedStatement.fees.map((fee) => {
                  const category = categoryOf(fee.id, fee.category)
                  const excluded = category === 'noncard'
                  return (
                    <tr key={fee.id} className={cx(excluded && styles.dimmed)}>
                      <td>
                        <span className={styles.lineLabel}>
                          {fee.label}
                          {fee.oneTime ? (
                            <span className={styles.oneTimeTag}>one-time</span>
                          ) : null}
                        </span>
                        <span className={styles.lineReason}>{fee.reason}</span>
                      </td>
                      <td className={styles.r}>{fee.count ?? '—'}</td>
                      <td className={cx(styles.r, styles.amount)}>
                        {fee.baseAmount !== null ? money(fee.baseAmount) : '—'}
                      </td>
                      <td
                        className={cx(
                          styles.r,
                          styles.amount,
                          fee.amount < 0 && styles.credit,
                        )}
                      >
                        {money(fee.amount)}
                      </td>
                      <td className={cx(styles.r, styles.actions)}>
                        <div className={styles.segmented}>
                          {CATEGORIES.map((c) => (
                            <button
                              key={c.value}
                              type="button"
                              title={c.title}
                              aria-pressed={category === c.value}
                              className={cx(
                                category === c.value && styles.on,
                                c.value === 'noncard' && styles.noncard,
                              )}
                              onClick={() => setFeeCategory(fee.id, c.value)}
                            >
                              {c.label}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )
                })}
                <tr className={styles.footRow}>
                  <td colSpan={3}>Card processing fees carried into the quote</td>
                  <td className={cx(styles.r, styles.amount)}>
                    {money(t.cardFees)}
                  </td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  )
}
