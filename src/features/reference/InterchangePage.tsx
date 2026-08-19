import { Callout } from '../../components/Callout'
import { Card } from '../../components/Card'
import { DataTable } from '../../components/DataTable'
import { PageHeader } from '../../components/PageHeader'
import styles from './InterchangePage.module.css'

const COLUMNS = [
  'Card Type / Category',
  'Visa',
  'Mastercard',
  'Discover',
  'Amex',
  'Wholesale IC++',
]

const ROWS: string[][] = [
  ['Retail Debit (US Debit)', '0.05% + $0.10', '0.05% + $0.10', '0.05% + $0.10', '0.05% + $0.10', '0.15% + $0.15'],
  ['Retail Credit (Core Consumer)', '1.51% + $0.10', '1.70% + $0.10', '1.60% + $0.10', '1.43% + $0.10', '1.65% + $0.15'],
  ['Restaurant Debit', '1.20% + $0.10', '1.30% + $0.10', '1.25% + $0.10', 'N/A', '1.29% + $0.15'],
  ['Restaurant Credit', '1.60% + $0.10', '1.80% + $0.10', '1.75% + $0.10', '1.58% + $0.10', '1.65% + $0.15'],
  ['E-Commerce / Card-Not-Present', '1.81% + $0.10', '2.00% + $0.10', '1.90% + $0.10', '1.78% + $0.10', '1.95% + $0.15'],
  ['Rewards Credit (Premium / Rewards)', '2.02% + $0.10', '2.15% + $0.10', '2.10% + $0.10', '2.10% + $0.10', '2.05% + $0.15'],
  ['Corporate / Business Credit', '2.25% + $0.10', '2.35% + $0.10', '2.30% + $0.10', '2.40% + $0.10', '2.35% + $0.15'],
  ['Premium Credit (World / World Elite)', '2.60% + $0.10', '2.70% + $0.10', '2.60% + $0.10', '2.70% + $0.10', '2.65% + $0.15'],
  ['Commercial / Purchasing', '2.45% + $0.10', '2.50% + $0.10', '2.45% + $0.10', '2.55% + $0.10', '2.55% + $0.15'],
  ['Small Ticket Debit (≤ $15 avg)', '1.60% + $0.10', '1.65% + $0.10', '1.60% + $0.10', 'N/A', '1.65% + $0.15'],
]

export function InterchangePage() {
  return (
    <section data-print="page">
      <PageHeader
        title="Interchange Fees"
        subtitle="Simple reference table."
      />
      <Card>
        <DataTable
          columns={COLUMNS}
          rows={ROWS}
          caption="Interchange rates by card type and network"
        />

        <Callout className={styles.firstNote}>
          <b>
            Network dues &amp; assessments (charged on top of interchange,
            identical for every processor):
          </b>{' '}
          industry-wide these run 0.13%–0.15% of volume — Visa ~0.14% credit /
          ~0.13% debit, Mastercard 0.13%–0.14%, plus per-authorization network
          access fees of roughly $0.0195 (Visa NABU / Mastercard AANF
          equivalents).
        </Callout>

        <Callout>
          <b>Effective dates:</b> Visa Apr 18, 2026 (USA Interchange
          Reimbursement Fees) · Mastercard Apr 11, 2025 (2025–2026 US
          Interchange Program) · Discover Apr 1, 2025 · American Express Apr 10,
          2025 (US Consumer &amp; Small Business). US transactions only.
        </Callout>

        <Callout>
          <b>Watch items for agents:</b> (1) The pending Visa/Mastercard
          interchange settlement (Nov 2025 proposal) would reduce interchange
          ~0.10% and cap standard consumer credit at 1.25% if approved — do not
          promise these rates until final. (2) Visa discontinued its Level 2 B2B
          program Apr 18, 2026; corporate/commercial savings now flow through
          the CEDP program, so B2B merchants on old Level 2 pricing are strong
          prospects. (3) April 2026 network updates added category segmentation
          rather than across-the-board increases — downgrades into new
          categories are a common hidden cost on statements.
        </Callout>

        <Callout>
          Set by the card brands and paid to issuing banks. Interchange is
          non-negotiable — only the processor markup on top of it is. Update
          this tab each April and October when networks revise schedules.
        </Callout>
      </Card>
    </section>
  )
}
