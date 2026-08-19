import { Card } from '../../components/Card'
import { RollingNumber } from '../../components/RollingNumber'
import { money, percent } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import { cx } from '../../lib/cx'
import styles from './PricingSummary.module.css'

export function PricingSummary() {
  const { totals, floorRate, costBasis } = useProposal()

  return (
    <Card className={styles.summary}>
      <h3>Pricing Summary</h3>
      <div className={styles.row}>
        <span>Current effective rate</span>
        <b>{percent(totals.currentRate)}</b>
      </div>
      <div className={styles.row}>
        <span>USCS effective rate</span>
        <b>{percent(totals.uscsRate)}</b>
      </div>
      <div className={styles.row}>
        <span>Monthly savings</span>
        <b>
          <RollingNumber value={totals.savings} />
        </b>
      </div>
      <div className={styles.row}>
        <span>Annual savings</span>
        <b>
          <RollingNumber value={totals.annualSavings} />
        </b>
      </div>

      {/* Internal margin block — never shown to the merchant. */}
      <div className={styles.internal} data-print="hide">
        <div className={styles.internalHead}>Internal — not on the proposal</div>
        <div className={styles.row}>
          <span>Pass-through cost</span>
          <b>{money(totals.hardCost)}</b>
        </div>
        <div className={styles.row}>
          <span>Floor rate</span>
          <b>{percent(floorRate)}</b>
        </div>
        <div className={styles.row}>
          <span>USCS margin / month</span>
          <b className={cx(totals.belowCost && styles.negative)}>
            {money(totals.margin)}
          </b>
        </div>
        <div className={styles.row}>
          <span>Margin on volume</span>
          <b className={cx(totals.belowCost && styles.negative)}>
            {percent(totals.marginPct)}
          </b>
        </div>
        {costBasis.platformMonthlyCost > 0 ? (
          <div className={styles.row}>
            <span>Platform cost</span>
            <b>{money(costBasis.platformMonthlyCost)}</b>
          </div>
        ) : null}
      </div>
    </Card>
  )
}
