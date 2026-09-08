import { Button } from '../../components/Button'
import { Callout } from '../../components/Callout'
import { RollingNumber } from '../../components/RollingNumber'
import { StatTile } from '../../components/StatTile'
import { percent } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import { DetailPanel } from './DetailPanel'
import { cx } from '../../lib/cx'
import styles from './ComparisonPage.module.css'

/**
 * The manual rate-quote worksheet. Kept as its own tab for accounts where the
 * rep is pricing line by line rather than off a parsed statement.
 */
export function Worksheet() {
  const { worksheetTotals, seedWorksheetFromProposal } = useProposal()

  return (
    <div>
      <div className={styles.worksheetTop}>
        <Callout tone="boxed" className={styles.worksheetNote}>
          A hand-built rate quote, independent of the parsed statement. Use it
          when the merchant's numbers come off paper rather than a file.
        </Callout>
        <Button variant="small" onClick={seedWorksheetFromProposal}>
          Use proposal values
        </Button>
      </div>

      <div className={styles.compTop}>
        <StatTile
          variant="kpi"
          label="Total Volume"
          value={<RollingNumber value={worksheetTotals.totalVolume} duration={500} />}
        />
        <StatTile
          variant="kpi"
          label="Current Processor"
          value={<RollingNumber value={worksheetTotals.currentTotal} duration={500} />}
        />
        <StatTile
          variant="kpi"
          label="US Card Solutions"
          value={<RollingNumber value={worksheetTotals.proposedTotal} duration={500} />}
        />
        <StatTile
          variant="kpi"
          blue
          label="Monthly Savings"
          value={<RollingNumber value={worksheetTotals.monthlySavings} />}
        />
      </div>

      <div className={styles.detailCompareGrid}>
        <DetailPanel
          side="cur"
          name="Current Processor Rates"
          rateLabel="Estimated current fees / month"
          total={worksheetTotals.currentTotal}
          totalLabel="Estimated Current Fees"
        />
        <DetailPanel
          side="pro"
          name="US Card Solutions Rates"
          rateLabel="Estimated proposed fees / month"
          total={worksheetTotals.proposedTotal}
          totalLabel="Estimated Proposed Fees"
        />
      </div>

      <div className={cx(styles.compTop, styles.compBottom)}>
        <StatTile
          variant="kpi"
          blue
          label="Total Monthly Savings"
          value={<RollingNumber value={worksheetTotals.monthlySavings} />}
        />
        <StatTile
          variant="kpi"
          label="Estimated Overall %"
          value={percent(worksheetTotals.savingsPct)}
        />
        <StatTile
          variant="kpi"
          label="Total Annual Savings"
          value={<RollingNumber value={worksheetTotals.annualSavings} />}
        />
        <StatTile
          variant="kpi"
          label="5 Year Savings"
          value={<RollingNumber value={worksheetTotals.fiveYearSavings} />}
        />
      </div>

      <Callout>
        Proposed rates are valid for 30 days and are subject to change with
        VI/MC/DS interchange revisions. Volumes entered on the current side
        carry to the USCS side automatically — pass-through costs are identical
        for every processor.
      </Callout>
    </div>
  )
}
