import { money } from '../lib/format'
import { useRollingNumber } from '../hooks/useRollingNumber'

interface RollingNumberProps {
  value: number
  duration?: number
  className?: string
  /** Override the default currency formatting. */
  format?: (value: number) => string
}

/** A currency figure that tweens between values. */
export function RollingNumber({
  value,
  duration,
  className,
  format = money,
}: RollingNumberProps) {
  const display = useRollingNumber(value, duration)
  return <span className={className}>{format(display)}</span>
}
