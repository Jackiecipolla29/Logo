import { Callout } from '../../components/Callout'
import { Card } from '../../components/Card'
import { DataTable } from '../../components/DataTable'
import styles from './PriceSheetPage.module.css'
import { PageHeader } from '../../components/PageHeader'
import { CostBasisCard } from './CostBasisCard'
import { RepCard } from './RepCard'

const COLUMNS = ['Pricing Model', 'Rate', 'Item', 'Monthly', 'Notes']

const ROWS: string[][] = [
  [
    'Interchange Plus — floor',
    '0.20%',
    '$0.05',
    '$9.95',
    'Most competitive; use for high-volume accounts',
  ],
  [
    'Interchange Plus — standard',
    '0.25%',
    '$0.07',
    '$9.95',
    'Default field pricing (typical market range 0.20%–0.50% + $0.05–$0.10)',
  ],
  [
    'Interchange Plus — full margin',
    '0.50%',
    '$0.10',
    '$14.95',
    'Small accounts / high-touch service',
  ],
  [
    'Dual Pricing',
    '3.00% posted spread',
    '—',
    '$59.00',
    'Card price is the posted price; keep spread ≤3% (card-brand cap); never on debit as a fee',
  ],
]

export function PriceSheetPage() {
  return (
    <section data-print="page">
      <PageHeader
        title="Price Sheet"
        subtitle="Quick pricing reference, the cost basis every quote prices off, and your contact details."
      />
      <RepCard />
      <div className={styles.sheet}>
        <CostBasisCard />
      </div>
      <Card className={styles.sheet}>
        <DataTable columns={COLUMNS} rows={ROWS} caption="USCS pricing models" />
        <Callout>
          Merchant-side benchmark: the average Visa/Mastercard swipe fee reached
          roughly 2.36% in 2025, and blended in-person cost averages ~1.79% +
          $0.08 per transaction — accounts paying well above that are the
          strongest savings candidates. Confirm final pricing against the
          approved USCS schedule.
        </Callout>
      </Card>
    </section>
  )
}
