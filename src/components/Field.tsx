import { useId, type InputHTMLAttributes } from 'react'
import styles from './Field.module.css'
import { cx } from '../lib/cx'

interface FieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string
  value: string
  onValueChange: (value: string) => void
  /** Explanatory copy under the input. */
  hint?: string
  /** Small blue pill next to the label, e.g. "assumption". */
  tag?: string
  className?: string
}

/**
 * Label + input + hint. The mockup wraps the input inside the label, which also
 * gives every field a click target without a separate `htmlFor`; the explicit
 * id/for pairing here keeps that behaviour for assistive tech.
 */
export function Field({
  label,
  value,
  onValueChange,
  hint,
  tag,
  className,
  ...rest
}: FieldProps) {
  const id = useId()
  return (
    <label className={cx(className)} htmlFor={id}>
      {label}
      {tag ? <span className={styles.tag}>{tag}</span> : null}
      <input
        id={id}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        {...rest}
      />
      {hint ? <span className={styles.hint}>{hint}</span> : null}
    </label>
  )
}
