import type { ReactNode } from 'react'
import { RollingNumber } from '../../components/RollingNumber'
import { money, sanitizeNumeric } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import {
  WORKSHEET_ROWS,
  type WorksheetSide,
  type WorksheetVolumes,
} from '../../lib/worksheet'
import { cx } from '../../lib/cx'
import styles from './DetailPanel.module.css'

const VOLUME_ROWS: Array<{ key: keyof WorksheetVolumes; label: string }> = [
  { key: 'visa', label: 'Visa Card' },
  { key: 'mc', label: 'Mastercard' },
  { key: 'disc', label: 'Discover' },
  { key: 'amex', label: 'Amex' },
]

interface DetailPanelProps {
  side: WorksheetSide
  name: string
  rateLabel: string
  total: number
  totalLabel: string
}

/**
 * One half of the rate-quote worksheet. The current-processor side takes
 * editable card volumes; the USCS side mirrors them, because pass-through
 * volume is identical for every processor.
 */
export function DetailPanel({
  side,
  name,
  rateLabel,
  total,
  totalLabel,
}: DetailPanelProps) {
  const {
    worksheet,
    setWorksheetVolume,
    setWorksheetRowValue,
    worksheetTotals,
  } = useProposal()
  const isUscs = side === 'pro'

  const volumeCell = (key: keyof WorksheetVolumes): ReactNode =>
    isUscs ? (
      <td className={cx(styles.r, styles.mono)}>
        {money(worksheetTotals[key])}
      </td>
    ) : (
      <td className={styles.r}>
        <input
          value={worksheet.volumes[key]}
          inputMode="decimal"
          placeholder="0.00"
          aria-label={`${key} volume`}
          onChange={(e) =>
            setWorksheetVolume(key, sanitizeNumeric(e.target.value))
          }
        />
      </td>
    )

  return (
    <div
      className={cx(styles.detailPanel, isUscs && styles.uscs)}
      data-print="card"
    >
      <div className={styles.detailTitle}>
        <div>
          <div className={styles.name}>{name}</div>
          <div className={styles.total}>
            <RollingNumber value={total} duration={500} />
          </div>
          <div className={styles.rate}>{rateLabel}</div>
        </div>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.wsTable}>
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col" className={styles.r}>
                Volume
              </th>
            </tr>
          </thead>
          <tbody>
            {VOLUME_ROWS.map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                {volumeCell(row.key)}
              </tr>
            ))}
            <tr className={styles.wsTotalRow}>
              <td>VI/MC/DS Bank Card Total</td>
              <td className={cx(styles.r, styles.mono)}>
                {money(worksheetTotals.bankCard)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className={cx(styles.tableWrap, styles.feeTable)}>
        <table className={styles.wsTable}>
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col" className={styles.r}>
                Qty
              </th>
              <th scope="col" className={styles.r}>
                Rate
              </th>
              <th scope="col" className={styles.r}>
                Fees
              </th>
            </tr>
          </thead>
          <tbody>
            {WORKSHEET_ROWS.map((row) => {
              const values = worksheet.rows[row.id][side]
              const fee = worksheetTotals.rowFees[`${side}_${row.id}`] ?? 0

              if (row.type === 'fee') {
                return (
                  <tr key={row.id}>
                    <td>{row.label}</td>
                    <td className={styles.r} />
                    <td className={styles.r} />
                    <td className={styles.r}>
                      <input
                        value={values.fee}
                        inputMode="decimal"
                        aria-label={`${row.label} amount`}
                        onChange={(e) =>
                          setWorksheetRowValue(
                            row.id,
                            side,
                            'fee',
                            sanitizeNumeric(e.target.value),
                          )
                        }
                      />
                    </td>
                  </tr>
                )
              }

              if (row.type === 'rate') {
                return (
                  <tr key={row.id}>
                    <td>{row.label}</td>
                    <td className={styles.r} />
                    <td className={styles.r}>
                      <input
                        value={values.rate}
                        inputMode="decimal"
                        aria-label={`${row.label} rate`}
                        onChange={(e) =>
                          setWorksheetRowValue(
                            row.id,
                            side,
                            'rate',
                            sanitizeNumeric(e.target.value),
                          )
                        }
                      />
                      <span className={styles.wsUnit}>%</span>
                    </td>
                    <td className={styles.wsFee}>{money(fee)}</td>
                  </tr>
                )
              }

              return (
                <tr key={row.id}>
                  <td>{row.label}</td>
                  <td className={styles.r}>
                    <input
                      value={values.qty}
                      inputMode="decimal"
                      aria-label={`${row.label} quantity`}
                      onChange={(e) =>
                        setWorksheetRowValue(
                          row.id,
                          side,
                          'qty',
                          sanitizeNumeric(e.target.value),
                        )
                      }
                    />
                  </td>
                  <td className={styles.r}>
                    <input
                      value={values.rate}
                      inputMode="decimal"
                      aria-label={`${row.label} rate`}
                      onChange={(e) =>
                        setWorksheetRowValue(
                          row.id,
                          side,
                          'rate',
                          sanitizeNumeric(e.target.value),
                        )
                      }
                    />
                  </td>
                  <td className={styles.wsFee}>{money(fee)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className={styles.wsTotalRow}>
              <td colSpan={3}>{totalLabel}</td>
              <td className={cx(styles.r, styles.mono)}>
                <RollingNumber value={total} duration={500} />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
