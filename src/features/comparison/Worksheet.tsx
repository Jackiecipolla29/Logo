import { Button } from '../../components/Button'
import { Callout } from '../../components/Callout'
import { RollingNumber } from '../../components/RollingNumber'
import { StatTile } from '../../components/StatTile'
import { money, percent } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import { DetailPanel } from './DetailPanel'
import { cx } from '../../lib/cx'
import styles from './ComparisonPage.module.css'

/**
 * Rate rows are stored to four decimal places, so on a six-figure volume the
 * two calculations can land a cent or so apart. That is rounding, not
 * disagreement.
 */
const ROUNDING = 0.02

/**
 * The rate-quote worksheet: both sides of the account, line by line.
 *
 * It is seeded from the parsed statement and the offer and keeps tracking them
 * until the agent types in it — at which point it is theirs and only the
 * re-seed button overwrites it. Either way the panel below says whether it
 * still agrees with the proposal, because a worksheet quietly showing a
 * different saving than the page the merchant is quoted from is the one thing
 * this tab must never do.
 */
export function Worksheet() {
  const {
    worksheetTotals,
    seedWorksheetFromProposal,
    worksheetEdited,
    worksheetMixAssumed,
    worksheetCardCostEstimated,
    totals,
    statementTotals,
  } = useProposal()

  // Compared against the unclamped figure: the proposal floors a negative
  // saving at zero for the merchant copy, and a worksheet correctly showing
  // the offer costs more must not be reported as disagreeing with it.
  const gap = worksheetTotals.monthlySavings - totals.netChange
  const agrees = Math.abs(gap) < ROUNDING
  const quoted = totals.hasOffer || statementTotals !== null
  const costsMore = totals.netChange < -ROUNDING
  // Every figure in the banner comes off the worksheet itself: quoting the
  // proposal's rounding of the same sum puts two numbers a cent apart on one
  // screen, which reads as a bug even when they agree.

  return (
    <div>
      <div className={styles.worksheetTop}>
        <Callout
          tone={!quoted ? 'boxed' : agrees && !costsMore ? 'boxed' : 'warning'}
          className={styles.worksheetNote}
        >
          {!quoted ? (
            <>
              Price the account line by line. Upload a statement or enter the
              figures on the proposal and both sides fill in from them.
            </>
          ) : agrees && costsMore ? (
            <>
              This offer costs the merchant{' '}
              {money(-worksheetTotals.monthlySavings)} a month
              more than they pay today. The proposal shows no saving rather
              than a negative one — reprice before you send it.
            </>
          ) : agrees ? (
            <>
              {worksheetEdited ? 'Hand-priced, and it still agrees' : 'Tracking the proposal'} —
              both come to {money(worksheetTotals.monthlySavings)} a month.
              {worksheetCardCostEstimated
                ? ' Interchange and dues are estimated from the cost basis — this statement did not itemise them.'
                : null}
              {worksheetMixAssumed
                ? ' The per-brand split is a typical mix, not this statement’s — correct it if you have the real numbers.'
                : null}
            </>
          ) : (
            <>
              This worksheet shows {money(worksheetTotals.monthlySavings)} a
              month against {money(totals.savings)} on the proposal — a
              difference of {money(Math.abs(gap))}. The merchant is quoted from
              the proposal, so re-seed or fix the rows before you send anything.
            </>
          )}
        </Callout>
        <Button variant="small" onClick={seedWorksheetFromProposal}>
          {worksheetEdited ? 'Re-seed from statement' : 'Re-seed'}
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
        Interchange and dues go in identically on both sides, so nothing the
        worksheet shows as a saving comes from a card-brand cost. Proposed rates
        are valid for 30 days and are subject to change with VI/MC/DS
        interchange revisions.
      </Callout>
    </div>
  )
}
