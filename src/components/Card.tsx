import type { HTMLAttributes } from 'react'
import styles from './Card.module.css'
import { cx } from '../lib/cx'

type CardProps = HTMLAttributes<HTMLDivElement>

/**
 * The base white surface used for every panel in the app. Defaults to printing
 * as a flat, unbreakable block; pass `data-print="hide"` to drop a card from
 * the printed proposal.
 */
export function Card({ className, children, ...rest }: CardProps) {
  return (
    <div className={cx(styles.card, className)} data-print="card" {...rest}>
      {children}
    </div>
  )
}
