import { NavLink, Outlet } from 'react-router-dom'
import styles from './AppShell.module.css'
import logo from '../assets/uscs-logo.png'
import { cx } from '../lib/cx'

const NAV_ITEMS = [
  { to: '/', label: 'New Cost Proposal', end: true },
  { to: '/comparison', label: 'Detailed Comparison', end: false },
  { to: '/saved', label: 'Saved Proposals', end: false },
  { to: '/price-sheet', label: 'Price Sheet', end: false },
  { to: '/interchange', label: 'Interchange Fees', end: false },
]

export function AppShell() {
  return (
    <div className={styles.app} data-print="shell">
      <aside className={styles.sidebar} data-print="hide">
        <div className={styles.brand}>
          <img
            className={styles.brandLogo}
            src={logo}
            alt="US Card Solutions"
          />
        </div>
        <nav className={styles.nav}>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cx(isActive && styles.active)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className={styles.main} data-print="main">
        <Outlet />
      </main>
    </div>
  )
}
