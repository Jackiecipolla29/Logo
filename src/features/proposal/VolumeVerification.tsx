import { money, percent } from '../../lib/format'
import type { VolumeResolution } from '../../lib/statementVolumeMappings'
import { cx } from '../../lib/cx'
import styles from './VolumeVerification.module.css'

function Check() {
  return (
    <span className={styles.verified}>
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ verticalAlign: '-1px', marginRight: 4 }}
      >
        <path d="M20 6L9 17l-5-5" />
      </svg>
      Verified
    </span>
  )
}

/**
 * Where every headline number came from, before anything reaches a merchant.
 *
 * The volume field is the denominator for every rate in the app, and
 * processors disagree about which field it is — so the agent gets to see the
 * choice and catch a bad extraction here rather than in front of a customer.
 */
export function VolumeVerification({
  volume,
  fallbackFees,
  confirmed,
  onConfirm,
  onPickCandidate,
}: {
  volume: VolumeResolution
  /** Card-only fees as classified from the fee detail. */
  fallbackFees: number | null
  confirmed: boolean
  onConfirm: () => void
  onPickCandidate: (amount: number, name: string) => void
}) {
  const review = volume.confidence === 'review-required' && !confirmed
  const stated = volume.financials.processingFees
  const itemised = fallbackFees
  // Every rate in the app is built from the fees we could actually classify,
  // so that is the figure the effective rate has to be quoted on. Where the
  // statement's own total is higher, the difference is fees it summarised but
  // did not itemise where we could read them — shown, never absorbed.
  const fees = itemised ?? stated
  const unitemised =
    stated !== null && itemised !== null && stated - itemised > 0.01
      ? stated - itemised
      : null
  const rate =
    volume.processingVolume && fees
      ? (fees / volume.processingVolume) * 100
      : null

  return (
    <div className={cx(styles.panel, review && styles.review)}>
      <div className={styles.head}>
        <span className={styles.family}>
          {review ? 'Processing volume review required' : 'Extraction check'}
        </span>
        <span className={volume.familyVerified ? styles.verified : styles.unmapped}>
          {volume.familyName}
          {volume.familyVerified ? '' : ' · not mapped'}
        </span>
      </div>

      <div className={styles.rows}>
        <div className={styles.row}>
          <span className={styles.label}>Processing volume</span>
          <span className={styles.foundAs}>
            {volume.source ? (
              <>
                Found as <b>{volume.source}</b>
              </>
            ) : (
              'No pre-fee volume field identified'
            )}
          </span>
          <span
            className={cx(
              styles.value,
              volume.processingVolume === null && styles.missing,
            )}
          >
            {volume.processingVolume === null
              ? 'Review required'
              : money(volume.processingVolume)}
          </span>
        </div>

        {fees !== null ? (
          <div className={styles.row}>
            <span className={styles.label}>Processing fees</span>
            <span className={styles.foundAs}>
              {itemised !== null
                ? 'Classified from the fee detail'
                : 'Read from the statement summary'}
            </span>
            <span className={styles.value}>{money(fees)}</span>
          </div>
        ) : null}

        {unitemised !== null ? (
          <div className={styles.row}>
            <span className={styles.label}>Statement fee total</span>
            <span className={styles.foundAs}>
              {money(unitemised)} more than we could itemise
            </span>
            <span className={cx(styles.value, styles.missing)}>
              {money(stated!)}
            </span>
          </div>
        ) : null}

        {volume.transactionCount !== null ? (
          <div className={styles.row}>
            <span className={styles.label}>Transaction count</span>
            <span className={styles.foundAs}>
              Found as <b>{volume.transactionCountSource}</b>
            </span>
            <span className={styles.value}>
              {volume.transactionCount.toLocaleString('en-US')}
            </span>
          </div>
        ) : null}

        {volume.financials.passThroughCosts !== null ? (
          <div className={styles.row}>
            <span className={styles.label}>Pass-through costs</span>
            <span className={styles.foundAs}>
              Interchange and scheme fees, billed separately
            </span>
            <span className={styles.value}>
              {money(volume.financials.passThroughCosts)}
            </span>
          </div>
        ) : null}

        {volume.financials.netProcessedAmount !== null ? (
          <div className={styles.row}>
            <span className={styles.label}>Net after fees</span>
            <span className={styles.foundAs}>
              Kept separate — never used as volume
            </span>
            <span className={styles.value}>
              {money(volume.financials.netProcessedAmount)}
            </span>
          </div>
        ) : null}

        {rate !== null ? (
          <div className={styles.row}>
            <span className={styles.label}>Current effective rate</span>
            <span className={styles.foundAs}>
              {itemised !== null ? 'Classified fees' : 'Statement fees'} ÷
              processing volume
            </span>
            <span className={styles.value}>{percent(rate)}</span>
          </div>
        ) : null}
      </div>

      {volume.reconciliation ? (
        <div className={styles.math}>
          {volume.reconciliation.holds ? (
            <>
              <Check /> {money(volume.reconciliation.volume)} −{' '}
              {money(volume.reconciliation.deductions)} in deductions ={' '}
              {money(volume.reconciliation.net)} — the statement's own
              arithmetic confirms which figure is pre-fee.
            </>
          ) : (
            <>
              {money(volume.reconciliation.volume)} −{' '}
              {money(volume.reconciliation.deductions)} ={' '}
              {money(
                volume.reconciliation.volume - volume.reconciliation.deductions,
              )}
              , but the statement shows {money(volume.reconciliation.net)} — out
              by {money(Math.abs(volume.reconciliation.delta))}.
            </>
          )}
        </div>
      ) : null}

      {volume.reviewReason && !confirmed ? (
        <div className={styles.reviewNote}>
          {volume.reviewReason}
          {volume.candidates.length > 1 ? (
            <div className={styles.candidates}>
              {volume.candidates.slice(0, 3).map((c) => (
                <button
                  key={c.name}
                  type="button"
                  className={cx(
                    styles.candidate,
                    c.amount === volume.processingVolume && styles.chosen,
                  )}
                  onClick={() => onPickCandidate(c.amount, c.name)}
                >
                  <span className={styles.candidateName}>{c.name}</span>
                  <span className={styles.candidateAmount}>
                    {money(c.amount)}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          {volume.processingVolume !== null ? (
            <button
              type="button"
              className={styles.confirmButton}
              onClick={onConfirm}
            >
              Confirm {money(volume.processingVolume)} as the processing volume
            </button>
          ) : null}
        </div>
      ) : null}

      {confirmed ? (
        <div className={styles.math}>
          <Check /> Confirmed by the agent.
        </div>
      ) : null}

      {unitemised !== null ? (
        <div className={styles.reviewNote}>
          The statement's own fee total is {money(stated!)}, but only{' '}
          {money(itemised!)} could be itemised and sorted into cost buckets. The
          quote is built on what was itemised — check the paper statement for
          the remaining {money(unitemised)} before sending it.
        </div>
      ) : null}

      {volume.excludedFees.length ? (
        <div className={styles.ignored}>
          {volume.excludedFees.map((f) => (
            <div key={f.name}>
              Left out of processing cost: <b>{f.name}</b> ({money(f.amount)}) —{' '}
              {f.because}
            </div>
          ))}
        </div>
      ) : null}

      {volume.excluded.length ? (
        <div className={styles.ignored}>
          {volume.excluded.map((e) => (
            <div key={e.name}>
              Passed over <b>{e.name}</b> ({money(e.amount)}) — {e.because}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
