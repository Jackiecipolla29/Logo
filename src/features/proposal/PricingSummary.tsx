import { Card } from '../../components/Card'
import { RollingNumber } from '../../components/RollingNumber'
import { percent } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import styles from './PricingSummary.module.css'

export function PricingSummary() {
  const { totals } = useProposal()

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
    </Card>
  )
}
