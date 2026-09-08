import styles from './Tabs.module.css'
import { cx } from '../lib/cx'

export interface TabDef<T extends string> {
  id: T
  label: string
  /** Optional badge, e.g. how many rows sit behind the tab. */
  count?: number
}

interface TabsProps<T extends string> {
  tabs: Array<TabDef<T>>
  active: T
  onChange: (id: T) => void
}

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: TabsProps<T>) {
  return (
    <div className={styles.tabs} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          className={cx(styles.tab, active === tab.id && styles.active)}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {tab.count !== undefined ? (
            <span className={styles.count}>{tab.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  )
}
