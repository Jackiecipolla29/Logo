import { useState, type ReactNode } from 'react'
import styles from './InfoTip.module.css'

interface InfoTipProps {
  title: string
  children: ReactNode
}

/**
 * A short explanation an agent can read out while sitting with a merchant.
 * Deliberately plain language — no industry shorthand.
 */
export function InfoTip({ title, children }: InfoTipProps) {
  const [open, setOpen] = useState(false)

  return (
    <span
      className={styles.wrap}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className={styles.trigger}
        aria-label={title}
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
      >
        ?
      </button>
      {open ? (
        <span className={styles.bubble} role="tooltip">
          <span className={styles.title}>{title}</span>
          <span className={styles.body}>{children}</span>
        </span>
      ) : null}
    </span>
  )
}
