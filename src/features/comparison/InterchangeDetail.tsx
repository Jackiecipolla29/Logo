import { useState } from 'react'
import { InfoTip } from '../../components/InfoTip'
import { money, percent } from '../../lib/format'
import {
  CARD_BRAND_LABELS,
  CARD_TYPE_LABELS,
  PROCESSING_METHOD_LABELS,
  type InterchangeRow,
} from '../../lib/interchange'
import type { InterchangeLedger } from '../../lib/statement/interchangeRows'
import { PRICING_MODEL_LABELS, type PricingModel } from '../../lib/statement'
import { CardMix } from './CardMix'
import { cx } from '../../lib/cx'
import styles from './InterchangeDetail.module.css'

function Chevron({ open }: { open: boolean }) {
  return (
    <span className={cx(styles.chevron, open && styles.open)} aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </span>
  )
}

function Row({ row }: { row: InterchangeRow }) {
  const typeLabel = row.cardType !== 'unknown' ? CARD_TYPE_LABELS[row.cardType] : null
  const reading = [
    row.programName,
    // "Signature Preferred · Signature Preferred" helps nobody — drop the card
    // type when the program name already says it.
    typeLabel && !row.programName?.toLowerCase().includes(typeLabel.toLowerCase())
      ? typeLabel
      : null,
    row.method !== 'unknown' ? PROCESSING_METHOD_LABELS[row.method] : null,
  ].filter(Boolean)

  return (
    <tr>
      <td>
        {/* The processor's own wording is never replaced, only annotated. */}
        <span className={styles.original}>{row.originalDescription}</span>
        {reading.length ? (
          <span className={styles.reading}>{reading.join(' · ')}</span>
        ) : (
          <span className={cx(styles.reading, styles.unmapped)}>
            Not matched to a known program — shown exactly as the statement
            printed it.
          </span>
        )}
      </td>
      <td className={cx(styles.r, styles.mono)}>
        {row.transactions?.toLocaleString('en-US') ?? '—'}
      </td>
      <td className={cx(styles.r, styles.mono)}>
        {row.volume !== null ? money(row.volume) : '—'}
      </td>
      <td className={cx(styles.r, styles.mono)}>
        {row.ratePct !== null ? (
          percent(row.ratePct)
        ) : row.derivedRatePct !== null ? (
          // The statement gave count, volume and fee but no rate. Showing the
          // arithmetic is useful; passing it off as the published interchange
          // rate would not be.
          <span className={styles.derived} title="Fee ÷ volume — not the published interchange rate">
            {percent(row.derivedRatePct)}
            <span className={styles.derivedTag}>derived</span>
          </span>
        ) : (
          '—'
        )}
      </td>
      <td className={cx(styles.r, styles.mono)}>
        {row.perItem !== null ? money(row.perItem) : '—'}
      </td>
      <td className={cx(styles.r, styles.cost)}>
        {row.interchangeCost !== null ? money(row.interchangeCost) : '—'}
      </td>
    </tr>
  )
}

interface InterchangeDetailProps {
  ledger: InterchangeLedger
  pricingModel: PricingModel
  pricingModelReason: string
}

export function InterchangeDetail({
  ledger,
  pricingModel,
  pricingModelReason,
}: InterchangeDetailProps) {
  const [open, setOpen] = useState<Record<string, boolean>>({})

  if (!ledger.disclosed) {
    return (
      <div className={styles.notProvided}>
        <div className={styles.notProvidedTitle}>
          Detailed interchange not provided by current processor statement
        </div>
        <p className={styles.notProvidedBody}>
          This statement is priced as{' '}
          <b>{PRICING_MODEL_LABELS[pricingModel]}</b> — {pricingModelReason} It
          does not break the merchant's cost down by card program, so there is
          nothing to itemise here. Nothing has been estimated in its place: the
          savings comparison uses only what the statement actually states.
        </p>
      </div>
    )
  }

  const methodCoverage = ledger.totalVolume
    ? (ledger.methodMix.reduce((s, m) => s + m.volume, 0) /
        ledger.totalVolume) *
      100
    : 0

  return (
    <div>
      <CardMix
        brandMix={ledger.brandMix}
        typeMix={ledger.typeMix}
        acceptanceMix={ledger.acceptanceMix}
        methodMix={ledger.methodMix}
        methodCoverage={methodCoverage}
      />

      {ledger.byBrand.map((brand) => {
        const isOpen = open[brand.brand] ?? false
        return (
          <div key={brand.brand} className={styles.brand}>
            <button
              type="button"
              className={styles.brandHead}
              aria-expanded={isOpen}
              onClick={() =>
                setOpen((prev) => ({ ...prev, [brand.brand]: !isOpen }))
              }
            >
              <Chevron open={isOpen} />
              <span className={styles.brandName}>
                {CARD_BRAND_LABELS[brand.brand]}
              </span>
              <span className={styles.stat}>
                <span className={styles.statValue}>{money(brand.volume)}</span>
                <span className={styles.statLabel}>Volume</span>
              </span>
              <span className={styles.stat}>
                <span className={styles.statValue}>
                  {brand.transactions.toLocaleString('en-US')}
                </span>
                <span className={styles.statLabel}>Transactions</span>
              </span>
              <span className={cx(styles.stat, styles.cost)}>
                <span className={styles.statValue}>
                  {money(brand.interchange)}
                </span>
                <span
                  className={styles.statLabel}
                  title="Total interchange ÷ total volume for this brand — an average across its programs, not a published rate."
                >
                  Interchange · avg {percent(brand.effectiveRate)}
                </span>
              </span>
            </button>

            {isOpen ? (
              <div className={styles.body}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Program — as printed, and as we read it</th>
                      <th scope="col" className={styles.r}>Transactions</th>
                      <th scope="col" className={styles.r}>Volume</th>
                      <th scope="col" className={styles.r}>Rate</th>
                      <th scope="col" className={styles.r}>Per item</th>
                      <th scope="col" className={styles.r}>Interchange</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brand.rows.map((row) => (
                      <Row key={row.id} row={row} />
                    ))}
                    <tr className={styles.totalRow}>
                      <td colSpan={2}>
                        Total {CARD_BRAND_LABELS[brand.brand]} interchange
                      </td>
                      <td className={cx(styles.r, styles.mono)}>
                        {money(brand.volume)}
                      </td>
                      <td />
                      <td />
                      <td className={cx(styles.r, styles.cost)}>
                        {money(brand.interchange)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        )
      })}

      <div className={styles.grandTotal}>
        <span className={styles.grandLabel}>
          Total interchange
          <InfoTip title="What is interchange?">
            The fee paid to the bank that issued the customer's card. Visa and
            Mastercard set it, every processor pays the same, and none of them
            can discount it.
          </InfoTip>
        </span>
        <span className={styles.grandValue}>
          {money(ledger.totalInterchange)}
        </span>
      </div>
    </div>
  )
}
