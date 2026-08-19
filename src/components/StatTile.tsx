import type { ReactNode } from 'react'
import styles from './StatTile.module.css'
import { cx } from '../lib/cx'

interface StatTileProps {
  label: string
  value: ReactNode
  /** `tile` sits inside the savings hero; `kpi` is a standalone card. */
  variant?: 'tile' | 'kpi'
  /** Blue emphasis treatment, used for the headline savings KPI. */
  blue?: boolean
}

export function StatTile({
  label,
  value,
  variant = 'tile',
  blue = false,
}: StatTileProps) {
  const isKpi = variant === 'kpi'
  return (
    <div
      className={cx(isKpi ? styles.kpi : styles.tile, blue && styles.blue)}
      data-print="card"
    >
      {isKpi ? (
        <>
          <span>{label}</span>
          <b>{value}</b>
        </>
      ) : (
        <>
          <b>{value}</b>
          <span>{label}</span>
        </>
      )}
    </div>
  )
}
