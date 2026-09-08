import { InfoTip } from '../../components/InfoTip'
import { money, percent } from '../../lib/format'
import {
  COST_BUCKET_LABELS,
  type CostBucket,
  type ParsedStatement,
  type StatementTotals,
} from '../../lib/statement'
import { cx } from '../../lib/cx'
import styles from './CostBreakdown.module.css'

const PASS_THROUGH: CostBucket[] = ['interchange', 'network']
const PROCESSOR: CostBucket[] = [
  'markup',
  'transaction',
  'monthly',
  'other-processing',
]

function tagClass(bucket: CostBucket): string {
  if (PASS_THROUGH.includes(bucket)) return styles.pass
  if (PROCESSOR.includes(bucket)) return styles.proc
  return styles.out
}

interface CostBreakdownProps {
  totals: StatementTotals
  statement: ParsedStatement
}

/**
 * The distinction the whole pitch rests on: what the card networks charge
 * (unchangeable) versus what the processor charges on top (the only part a
 * proposal can beat).
 */
export function CostBreakdown({ totals, statement }: CostBreakdownProps) {
  const totalCost = totals.cardCost + totals.processorCost

  return (
    <div>
      <div className={styles.split}>
        <div className={cx(styles.panel, styles.card)}>
          <div className={styles.head}>
            Card cost
            <InfoTip title="What determines interchange?">
              Not the processor. It is set by the card brands and driven by:
              <ul>
                <li>What card the customer uses</li>
                <li>How the transaction is processed</li>
                <li>The merchant's business type</li>
                <li>How the transaction qualifies</li>
              </ul>
            </InfoTip>
          </div>
          <p className={styles.caption}>
            Set by Visa, Mastercard, Discover and Amex. Identical on every
            processor, including ours.
          </p>
          <div className={styles.row}>
            <span>Interchange</span>
            <b>{money(totals.interchange)}</b>
          </div>
          <div className={styles.row}>
            <span>Card brand / network fees</span>
            <b>{money(totals.networkFees)}</b>
          </div>
          <div className={styles.subtotal}>
            <span className={styles.subtotalLabel}>Total card cost</span>
            <span className={styles.subtotalValue}>
              {money(totals.cardCost)}
            </span>
          </div>
        </div>

        <div className={cx(styles.panel, styles.processor)}>
          <div className={styles.head}>
            Processor cost
            <InfoTip title="What is processor markup?">
              The pricing the processor adds on top of the underlying card and
              network costs. This is the only part of the bill that changes when
              a merchant switches.
            </InfoTip>
          </div>
          <p className={styles.caption}>
            What the current processor keeps. The only part a USCS proposal can
            change.
          </p>
          <div className={styles.row}>
            <span>Processor markup</span>
            <b>{money(totals.processorMarkup)}</b>
          </div>
          <div className={styles.row}>
            <span>Transaction markup</span>
            <b>{money(totals.transactionMarkup)}</b>
          </div>
          <div className={styles.row}>
            <span>Monthly processing fees</span>
            <b>{money(totals.monthlyFees)}</b>
          </div>
          {totals.otherProcessing !== 0 ? (
            <div className={styles.row}>
              <span>Other processing fees</span>
              <b>{money(totals.otherProcessing)}</b>
            </div>
          ) : null}
          <div className={styles.subtotal}>
            <span className={styles.subtotalLabel}>Total processor cost</span>
            <span className={styles.subtotalValue}>
              {money(totals.processorCost)}
            </span>
          </div>
        </div>
      </div>

      <div className={styles.total}>
        <span className={styles.totalLabel}>Total processing cost</span>
        <span className={styles.totalValue}>{money(totalCost)}</span>
      </div>

      {totals.excludedFromCost !== 0 ? (
        <p className={styles.excluded}>
          {money(Math.abs(totals.excludedFromCost))} of refunds, chargebacks or
          other non-processing deductions were left out. They are money moving,
          not the cost of accepting a card, and counting them would overstate
          what the merchant pays to process.
        </p>
      ) : null}

      <div className={styles.lines}>
        <table className={styles.lineTable}>
          <thead>
            <tr>
              <th scope="col">Fee line, as printed</th>
              <th scope="col">Counts as</th>
              <th scope="col" className={styles.r}>
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {statement.fees.map((fee) => (
              <tr
                key={fee.id}
                className={cx(fee.bucket === 'excluded' && styles.dim)}
              >
                <td>{fee.label}</td>
                <td>
                  <span className={cx(styles.bucketTag, tagClass(fee.bucket))}>
                    {COST_BUCKET_LABELS[fee.bucket]}
                  </span>
                </td>
                <td className={styles.r}>{money(fee.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totals.cardVolume > 0 ? (
        <p className={styles.excluded}>
          Effective rate on card volume: {percent(
            (totalCost / totals.cardVolume) * 100,
          )}{' '}
          all in, of which {percent(
            (totals.processorCost / totals.cardVolume) * 100,
          )}{' '}
          is the processor's.
        </p>
      ) : null}
    </div>
  )
}
