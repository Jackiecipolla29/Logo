import type { ReactNode } from 'react'
import styles from './Callout.module.css'
import { cx } from '../lib/cx'

type CalloutTone = 'note' | 'boxed' | 'advisory' | 'warning'

interface CalloutProps {
  tone?: CalloutTone
  className?: string
  children: ReactNode
}

export function Callout({
  tone = 'note',
  className,
  children,
}: CalloutProps) {
  return (
    <div
      className={cx(styles[tone], className)}
      role={tone === 'warning' ? 'alert' : undefined}
    >
      {children}
    </div>
  )
}
