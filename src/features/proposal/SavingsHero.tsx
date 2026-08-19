import { Card } from '../../components/Card'
import { RollingNumber } from '../../components/RollingNumber'
import { StatTile } from '../../components/StatTile'
import { money, percent } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import styles from './SavingsHero.module.css'

export function SavingsHero() {
  const { totals, statementTotals } = useProposal()

  // A zero here is a real answer, not a blank form — say why, and say what a
  // month without one-time credits would look like.
  const noSavings =
    totals.hasOffer && totals.currentCost > 0 && totals.savings === 0
  const shortfall = totals.uscsCost - totals.currentCost
  const recurringFees = statementTotals?.recurringCardFees ?? 0
  const recurringSavings = Math.max(0, recurringFees - totals.uscsCost)
  const hasOneTime = (statementTotals?.oneTimeAdjustments ?? 0) !== 0

  return (
    <Card className={styles.savings} data-print-glow="">
      <div className={styles.headline}>Total Savings</div>
      <div className={styles.saveNum}>
        <RollingNumber value={totals.savings} duration={850} />
      </div>
      <div className={styles.sub}>
        {percent(totals.lowerCostPct)} lower cost
      </div>

      {noSavings ? (
        <div className={styles.noSavings} data-print="hide">
          <b>No savings at this price.</b> The offer comes to{' '}
          {money(totals.uscsCost)} against {money(totals.currentCost)} on the
          statement — {money(shortfall)} more per month.
          {hasOneTime && recurringSavings > 0 ? (
            <>
              {' '}That statement carries{' '}
              {money(Math.abs(statementTotals!.oneTimeAdjustments))} of one-time
              credits. On a normal month at {money(recurringFees)} in fees, this
              same offer would save {money(recurringSavings)} — about{' '}
              {money(recurringSavings * 12)} a year.
            </>
          ) : (
            ' Lower the markup, or check whether the statement is a typical month.'
          )}
        </div>
      ) : null}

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
