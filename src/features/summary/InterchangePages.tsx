import { money, percent } from '../../lib/format'
import { CARD_BRAND_LABELS, CARD_TYPE_LABELS } from '../../lib/interchange'
import type {
  InterchangeLedger,
  MixSlice,
} from '../../lib/statement/interchangeRows'
import { cx } from '../../lib/cx'
import styles from './MerchantSummary.module.css'

function MixBlock({
  title,
  slices,
  dark,
  showSub,
}: {
  title: string
  slices: MixSlice[]
  dark?: boolean
  showSub?: boolean
}) {
  if (!slices.length) return null
  return (
    <div className={styles.mixBlock}>
      <div className={styles.mixHead}>{title}</div>
      {slices.map((s) => (
        <div key={s.key} className={styles.mixRow}>
          <span className={styles.mixLabel}>{s.label}</span>
          <span className={styles.mixShare}>{percent(s.share)}</span>
          <div className={styles.mixTrack}>
            <div
              className={cx(styles.mixFill, dark && styles.dark)}
              style={{ width: `${Math.min(100, s.share)}%` }}
            />
          </div>
          {showSub ? (
            <div className={styles.mixSub}>
              {money(s.volume)} · {s.transactions.toLocaleString('en-US')} txns
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}

/**
 * Optional page 2 of the merchant PDF: where their card cost comes from.
 * Deliberately a summary — the full program table is a separate opt-in.
 */
export function CardMixPage({ ledger }: { ledger: InterchangeLedger }) {
  return (
    <section className={styles.pageBreak}>
      <div className={styles.pageTitle}>Interchange &amp; card mix analysis</div>
      <p className={styles.pageLede}>
        Interchange is the fee paid to the bank that issued your customer's
        card. Visa, Mastercard, Discover and American Express set it, and every
        processor pays exactly the same. It is not something a processor
        discounts — which is why the savings on the previous page come from our
        pricing, not from your card costs.
      </p>

      <div className={styles.mixGrid}>
        <MixBlock title="By card brand" slices={ledger.brandMix} showSub />
        <MixBlock
          title="By card type"
          slices={ledger.typeMix.slice(0, 4)}
          showSub
        />
        {ledger.acceptanceMix.length ? (
          <MixBlock
            title="How your customers paid"
            slices={ledger.acceptanceMix}
            dark
          />
        ) : null}
      </div>

      <div className={styles.icTotal}>
        <span className={styles.icTotalLabel}>Total interchange this month</span>
        <span className={styles.icTotalValue}>
          {money(ledger.totalInterchange)}
        </span>
      </div>
      <p className={styles.icNote}>
        {percent(ledger.effectiveRate)} of {money(ledger.totalVolume)} in card
        volume across {ledger.totalTransactions.toLocaleString('en-US')}{' '}
        transactions. Read from your current processor's statement — nothing
        here is estimated.
      </p>
    </section>
  )
}

/** Optional page 3: every interchange program, for agents who want it all. */
export function FullInterchangePage({ ledger }: { ledger: InterchangeLedger }) {
  return (
    <section className={styles.pageBreak}>
      <div className={styles.pageTitle}>Full interchange detail</div>
      <p className={styles.pageLede}>
        Every interchange program your current processor reported, exactly as it
        appears on your statement.
      </p>

      <table className={styles.icTable}>
        <thead>
          <tr>
            <th scope="col">Program</th>
            <th scope="col">Card type</th>
            <th scope="col" className={styles.r}>Txns</th>
            <th scope="col" className={styles.r}>Volume</th>
            <th scope="col" className={styles.r}>Rate</th>
            <th scope="col" className={styles.r}>Per item</th>
            <th scope="col" className={styles.r}>Interchange</th>
          </tr>
        </thead>
        <tbody>
          {ledger.byBrand.map((brand) => (
            <>
              <tr key={brand.brand} className={styles.icBrandRow}>
                <td colSpan={7}>{CARD_BRAND_LABELS[brand.brand]}</td>
              </tr>
              {brand.rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.originalDescription}</td>
                  <td>
                    {row.cardType !== 'unknown'
                      ? CARD_TYPE_LABELS[row.cardType]
                      : '—'}
                  </td>
                  <td className={styles.r}>
                    {row.transactions?.toLocaleString('en-US') ?? '—'}
                  </td>
                  <td className={styles.r}>
                    {row.volume !== null ? money(row.volume) : '—'}
                  </td>
                  <td className={styles.r}>
                    {row.ratePct !== null ? percent(row.ratePct) : '—'}
                  </td>
                  <td className={styles.r}>
                    {row.perItem !== null ? money(row.perItem) : '—'}
                  </td>
                  <td className={styles.r}>
                    {row.interchangeCost !== null
                      ? money(row.interchangeCost)
                      : '—'}
                  </td>
                </tr>
              ))}
              <tr key={`${brand.brand}-total`} className={styles.icSubtotal}>
                <td colSpan={3}>Total {CARD_BRAND_LABELS[brand.brand]}</td>
                <td className={styles.r}>{money(brand.volume)}</td>
                <td colSpan={2} />
                <td className={styles.r}>{money(brand.interchange)}</td>
              </tr>
            </>
          ))}
        </tbody>
      </table>

      <div className={styles.icTotal}>
        <span className={styles.icTotalLabel}>Total interchange</span>
        <span className={styles.icTotalValue}>
          {money(ledger.totalInterchange)}
        </span>
      </div>
    </section>
  )
}
