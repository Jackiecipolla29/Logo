import type { ReactNode } from 'react'
import styles from './DataTable.module.css'

interface DataTableProps {
  columns: string[]
  rows: ReactNode[][]
  caption?: string
}

/** Static reference table — Price Sheet and Interchange Fees. */
export function DataTable({ columns, rows, caption }: DataTableProps) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        {caption ? <caption className={styles.srOnly}>{caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col} scope="col">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
