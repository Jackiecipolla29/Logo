import type { ButtonHTMLAttributes } from 'react'
import styles from './Button.module.css'
import { cx } from '../lib/cx'

type ButtonVariant = 'default' | 'small' | 'header'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  primary?: boolean
}

const variantClass: Record<ButtonVariant, string> = {
  default: styles.btn,
  small: styles.small,
  header: styles.header,
}

export function Button({
  variant = 'default',
  primary = false,
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(variantClass[variant], primary && styles.primary, className)}
      {...rest}
    />
  )
}
