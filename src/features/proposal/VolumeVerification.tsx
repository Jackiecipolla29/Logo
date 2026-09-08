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
}: {
  volume: VolumeResolution
  /** Card-only fees from the fee analysis, when the volume block found none. */
  fallbackFees: number | null
}) {
  const review = volume.confidence === 'review-required'
  const fees = volume.financials.processingFees ?? fallbackFees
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
              {volume.financials.processingFees !== null
                ? 'Read from the statement summary'
                : 'Summed from the fee detail'}
            </span>
            <span className={styles.value}>{money(fees)}</span>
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
              Fees ÷ processing volume
            </span>
            <span className={styles.value}>{percent(rate)}</span>
          </div>
        ) : null}
      </div>

      {volume.reconciliation ? (
        <div className={styles.math}>
          {volume.reconciliation.holds ? (
            <>
              <Check /> {money(volume.reconciliation.submitted)} −{' '}
              {money(volume.reconciliation.fees)} ={' '}
              {money(volume.reconciliation.processed)} — the statement's own
              arithmetic confirms which figure is pre-fee.
            </>
          ) : (
            <>
              {money(volume.reconciliation.submitted)} −{' '}
              {money(volume.reconciliation.fees)} ={' '}
              {money(volume.reconciliation.submitted - volume.reconciliation.fees)},
              but the statement shows{' '}
              {money(volume.reconciliation.processed)} — out by{' '}
              {money(Math.abs(volume.reconciliation.delta))}.
            </>
          )}
        </div>
      ) : null}

      {volume.reviewReason ? (
        <div className={styles.reviewNote}>{volume.reviewReason}</div>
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
