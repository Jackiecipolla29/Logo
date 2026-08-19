import type { ReactNode } from 'react'
import styles from './PageHeader.module.css'

interface PageHeaderProps {
  title: string
  subtitle?: string
  /** Right-aligned action, rendered at the baseline of the title block. */
  action?: ReactNode
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <div className={styles.top}>
      <div>
        <h1>{title}</h1>
        {subtitle ? <p data-print="subtitle">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  )
}
