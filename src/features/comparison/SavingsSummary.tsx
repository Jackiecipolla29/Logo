import { InfoTip } from '../../components/InfoTip'
import { RollingNumber } from '../../components/RollingNumber'
import { StatTile } from '../../components/StatTile'
import { money, percent } from '../../lib/format'
import type { ProposalTotals } from '../../lib/pricing'
import { cx } from '../../lib/cx'
import styles from './SavingsSummary.module.css'

interface SavingsSummaryProps {
  totals: ProposalTotals
  /** Shown when the current processor never disclosed interchange. */
  estimated: boolean
}

/**
 * The savings case, framed the only way that survives scrutiny: the card cost
 * is the same on both sides, and the difference is entirely processor pricing.
 */
export function SavingsSummary({ totals, estimated }: SavingsSummaryProps) {
  const widest = Math.max(totals.currentCost, totals.uscsCost, 1)
  const seg = (value: number) => `${(value / widest) * 100}%`

  return (
    <div>
      <div className={styles.kpis}>
        <StatTile
          variant="kpi"
          label="Current monthly cost"
          value={<RollingNumber value={totals.currentCost} duration={500} />}
        />
        <StatTile
          variant="kpi"
          label="Proposed USCS cost"
          value={<RollingNumber value={totals.uscsCost} duration={500} />}
        />
        <StatTile
          variant="kpi"
          blue
          label="Monthly savings"
          value={<RollingNumber value={totals.savings} />}
        />
        <StatTile
          variant="kpi"
          label="Annual savings"
          value={<RollingNumber value={totals.annualSavings} />}
        />
      </div>

      <div className={styles.frame}>
        <div className={styles.frameHead}>
          Same card cost, different processor cost
          <InfoTip title="Why interchange is not a saving">
            Interchange and network fees go to the card brands and the issuing
            bank. Every processor pays the same, so switching cannot reduce
            them. Only the processor's own markup changes.
          </InfoTip>
        </div>

        <div className={styles.stack}>
          <div className={styles.side}>
            <span className={styles.sideName}>Current processor</span>
            <div className={styles.bar}>
              <div
                className={cx(styles.seg, styles.cardCost)}
                style={{ width: seg(totals.cardCost) }}
              >
                {money(totals.cardCost)}
              </div>
              <div
                className={cx(styles.seg, styles.processor)}
                style={{ width: seg(totals.currentProcessorCost) }}
              >
                {money(totals.currentProcessorCost)}
              </div>
            </div>
            <span className={styles.sideTotal}>
              {money(totals.currentCost)}
            </span>
          </div>

          <div className={styles.side}>
            <span className={styles.sideName}>US Card Solutions</span>
            <div className={styles.bar}>
              <div
                className={cx(styles.seg, styles.cardCost)}
                style={{ width: seg(totals.cardCost) }}
              >
                {money(totals.cardCost)}
              </div>
              <div
                className={cx(styles.seg, styles.processorLower)}
                style={{ width: seg(totals.uscsProcessorCost) }}
              >
                {money(totals.uscsProcessorCost)}
              </div>
            </div>
            <span className={styles.sideTotal}>{money(totals.uscsCost)}</span>
          </div>
        </div>

        <div className={styles.legend}>
          <span className={styles.legendItem}>
            <span className={cx(styles.swatch, styles.cardCost)} />
            Card cost — interchange and network fees, unchanged
          </span>
          <span className={styles.legendItem}>
            <span className={cx(styles.swatch, styles.processor)} />
            Processor cost — the part that changes
          </span>
        </div>

        <div className={styles.verdict}>
          The card networks take <b>{money(totals.cardCost)}</b> either way.
          The difference is entirely processor pricing:{' '}
          <b>{money(totals.currentProcessorCost)}</b> today at{' '}
          {percent(totals.currentMarkupPct)} of volume, against{' '}
          <b>{money(totals.uscsProcessorCost)}</b> at{' '}
          {percent(totals.uscsMarkupPct)} with USCS — a saving of{' '}
          <b>{money(totals.processorSavings)}</b> a month.
        </div>

        {estimated ? (
          <div className={styles.estimateNote}>
            The current processor's statement does not disclose interchange, so
            the card cost above is estimated from the USCS cost basis rather
            than taken from the statement. Treat the split as indicative — the
            total current cost is still the statement's own figure.
          </div>
        ) : null}
      </div>

      <div className={styles.projection}>
        <StatTile
          variant="kpi"
          label="Monthly savings"
          value={<RollingNumber value={totals.savings} />}
        />
        <StatTile
          variant="kpi"
          label="Annual savings"
          value={<RollingNumber value={totals.annualSavings} />}
        />
        <StatTile
          variant="kpi"
          label="3 year savings"
          value={<RollingNumber value={totals.threeYearSavings} />}
        />
        <StatTile
          variant="kpi"
          label="5 year savings"
          value={<RollingNumber value={totals.fiveYearSavings} />}
        />
      </div>
    </div>
  )
}
