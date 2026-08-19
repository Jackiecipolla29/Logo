import { useEffect, useRef, useState } from 'react'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  )
}

/**
 * Tweens a figure to its new value instead of snapping, with the mockup's
 * ease-out cubic curve. Honours `prefers-reduced-motion`, which skips straight
 * to the target.
 */
export function useRollingNumber(target: number, duration = 750): number {
  const [display, setDisplay] = useState(target)
  const frameRef = useRef<number | null>(null)
  const currentRef = useRef(target)

  useEffect(() => {
    const from = currentRef.current

    if (prefersReducedMotion() || Math.abs(from - target) < 0.005) {
      currentRef.current = target
      setDisplay(target)
      return
    }

    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      const value = from + (target - from) * eased
      currentRef.current = value
      setDisplay(value)
      if (p < 1) {
        frameRef.current = requestAnimationFrame(step)
      } else {
        currentRef.current = target
        frameRef.current = null
      }
    }

    frameRef.current = requestAnimationFrame(step)

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
  }, [target, duration])

  return display
}
