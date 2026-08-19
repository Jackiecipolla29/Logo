import { Card } from '../../components/Card'
import { RollingNumber } from '../../components/RollingNumber'
import { StatTile } from '../../components/StatTile'
import { percent } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import styles from './SavingsHero.module.css'

export function SavingsHero() {
  const { totals } = useProposal()

  return (
    <Card className={styles.savings} data-print-glow="">
      <div className={styles.headline}>Total Savings</div>
      <div className={styles.saveNum}>
        <RollingNumber value={totals.savings} duration={850} />
      </div>
      <div className={styles.sub}>
        {percent(totals.lowerCostPct)} lower cost
      </div>

      <div className={styles.longterm}>
        <StatTile
          label="Annual Savings"
          value={<RollingNumber value={totals.annualSavings} />}
        />
        <StatTile
          label="3 Year Savings"
          value={<RollingNumber value={totals.threeYearSavings} />}
        />
        <StatTile
          label="5 Year Savings"
          value={<RollingNumber value={totals.fiveYearSavings} />}
        />
      </div>

      <div className={styles.processorFees}>
        <div className={styles.processorFeesHead}>
          <div>
            <h3>Current Processor Fees</h3>
            <div className={styles.processorRate}>
              {percent(totals.currentRate)} effective rate
            </div>
          </div>
          <div className={styles.processorTotal}>
            <RollingNumber value={totals.currentCost} />
          </div>
        </div>
      </div>
    </Card>
  )
}
