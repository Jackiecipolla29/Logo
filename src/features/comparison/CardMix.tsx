import { InfoTip } from '../../components/InfoTip'
import { money, percent } from '../../lib/format'
import type { MixSlice } from '../../lib/statement/interchangeRows'
import { cx } from '../../lib/cx'
import styles from './CardMix.module.css'

interface MixGroupProps {
  title: string
  slices: MixSlice[]
  /** Show average ticket and rate under each row. */
  detailed?: boolean
  muted?: boolean
}

function MixGroup({ title, slices, detailed, muted }: MixGroupProps) {
  if (!slices.length) return null
  return (
    <div className={styles.group}>
      <div className={styles.groupHead}>{title}</div>
      <div className={styles.rows}>
        {slices.map((slice) => (
          <div key={slice.key} className={styles.row}>
            <span className={styles.label}>{slice.label}</span>
            <span className={styles.share}>{percent(slice.share)}</span>
            <div className={styles.track}>
              <div
                className={cx(styles.fill, muted && styles.muted)}
                style={{ width: `${Math.min(100, slice.share)}%` }}
              />
            </div>
            {detailed ? (
              <div className={styles.detail}>
                {money(slice.volume)} ·{' '}
                {slice.transactions.toLocaleString('en-US')} txns · avg ticket{' '}
                {money(slice.averageTicket)} · {percent(slice.averageRate)} avg
                interchange
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}

interface CardMixProps {
  brandMix: MixSlice[]
  typeMix: MixSlice[]
  acceptanceMix: MixSlice[]
  methodMix: MixSlice[]
  /** Share of volume whose processing method the statement actually stated. */
  methodCoverage: number
}

/**
 * Why this merchant's interchange costs what it does. Two accounts running the
 * same volume can differ enormously here — debit and card-present volume are
 * cheap, rewards and keyed volume are not.
 */
export function CardMix({
  brandMix,
  typeMix,
  acceptanceMix,
  methodMix,
  methodCoverage,
}: CardMixProps) {
  return (
    <div className={styles.section}>
      <h3 className={styles.title}>
        Your card mix
        <InfoTip title="Why this matters">
          Interchange is driven by what card the customer hands over and how it
          is accepted. Debit and card-present volume cost the least; rewards,
          commercial and keyed volume cost the most.
        </InfoTip>
      </h3>

      <div className={styles.groups}>
        <MixGroup title="By card brand" slices={brandMix} />
        <MixGroup title="By card type" slices={typeMix} detailed />
        {/* When every row maps to one acceptance bucket the two panels say the
            same thing, so only the more specific one is worth the space. */}
        {acceptanceMix.length > 1 || methodMix.length <= 1 ? (
          <MixGroup
            title="How cards were accepted"
            slices={acceptanceMix}
            muted
          />
        ) : null}
        {methodMix.length > 1 ? (
          <MixGroup title="Processing method" slices={methodMix} muted />
        ) : null}
      </div>

      {methodCoverage < 99.5 ? (
        <p className={styles.coverage}>
          The statement states a processing method for{' '}
          {percent(methodCoverage)} of volume. The rest is left unclassified
          rather than guessed.
        </p>
      ) : null}
    </div>
  )
}
