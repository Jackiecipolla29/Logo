import { useRef, useState, type DragEvent } from 'react'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Field } from '../../components/Field'
import { Callout } from '../../components/Callout'
import {
  formatBytes,
  sanitizeNumeric,
  sanitizeSignedNumeric,
} from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import { cx } from '../../lib/cx'
import { StatementReview } from './StatementReview'
import styles from './StatementSection.module.css'

const ACCEPT = '.pdf,.csv,.txt'

export function StatementSection() {
  const {
    statement,
    setStatementField,
    statementFile,
    selectStatementFile,
    analysisStatus,
    analysisError,
  } = useProposal()
  // Open by default on a blank proposal — manual entry is the only way in
  // until statement parsing exists. Stays collapsed when a saved proposal
  // is loaded with values already present.
  const [manualOpen, setManualOpen] = useState(
    () => !statement.volume && !statement.fees && !statement.txns,
  )
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) void selectStatementFile(file)
  }

  const clearFile = () => {
    void selectStatementFile(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <Card
      className={styles.statementSection}
      data-print="hide"
      data-statement-section=""
    >
      <div className={styles.statementHead}>
        <div className={styles.stepBadge}>01</div>
        <div>
          <h3>Merchant statement</h3>
          <p>Upload a statement or enter the values manually.</p>
        </div>
      </div>

      <div
        className={cx(styles.statementDrop, dragging && styles.dragging)}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <div className={styles.dropInfo}>
          <div className={styles.uploadIcon} aria-hidden="true">
            ↑
          </div>
          <div>
            <b>Drop a merchant statement here</b>
            <span>
              PDF or CSV. We read the volume, fees, and card mix, and separate
              out any ACH or check activity.
            </span>
          </div>
        </div>
        <div className={styles.statementActions}>
          <Button variant="small" onClick={() => setManualOpen((v) => !v)}>
            {manualOpen ? 'Hide manual entry' : 'Enter manually'}
          </Button>
          <Button
            variant="small"
            primary
            onClick={() => inputRef.current?.click()}
          >
            Choose file
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={(e) => void selectStatementFile(e.target.files?.[0] ?? null)}
          />
        </div>
      </div>

      {statementFile ? (
        <div className={styles.fileStatus}>
          <div className={styles.fileStatusMeta}>
            <span className={styles.fileName}>{statementFile.name}</span>
            <span className={styles.fileSize}>
              {formatBytes(statementFile.size)}
            </span>
            <button
              type="button"
              className={styles.clearFile}
              onClick={clearFile}
            >
              Remove
            </button>
          </div>
          <b>
            {analysisStatus === 'parsing'
              ? 'Reading…'
              : analysisStatus === 'ready'
                ? 'Analyzed'
                : analysisStatus === 'error'
                  ? 'Could not read'
                  : 'Ready to analyze'}
          </b>
        </div>
      ) : null}

      {analysisError ? <Callout tone="warning">{analysisError}</Callout> : null}

      <StatementReview />

      {manualOpen ? (
        <div className={styles.manualPanel}>
          <div className={styles.manualGrid}>
            <Field
              label="Monthly Volume"
              value={statement.volume}
              onValueChange={(v) => setStatementField('volume', sanitizeNumeric(v))}
              placeholder="$0.00"
              inputMode="decimal"
              hint={
                'Total card sales for the month — statement summary, usually ' +
                '"Amount Processed" or "Net Sales."'
              }
            />
            <Field
              label="Current Processor Fees"
              value={statement.fees}
              onValueChange={(v) => setStatementField('fees', sanitizeSignedNumeric(v))}
              placeholder="$0.00"
              inputMode="decimal"
              hint={
                'Total fees charged — "Fees Charged," "Total Deductions," or ' +
                'sum of the fee detail page.'
              }
            />
            <Field
              label="Transactions"
              value={statement.txns}
              onValueChange={(v) => setStatementField('txns', sanitizeNumeric(v))}
              placeholder="0"
              inputMode="numeric"
              hint="Total item count — needed for per-item pricing and network per-transaction fees."
            />
          </div>
        </div>
      ) : null}
    </Card>
  )
}
