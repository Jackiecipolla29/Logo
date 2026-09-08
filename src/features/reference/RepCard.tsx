import { Card } from '../../components/Card'
import { Field } from '../../components/Field'
import { useProposal } from '../../state/ProposalContext'
import styles from './RepCard.module.css'

/**
 * Who the merchant should call. Saved once per browser and printed on every
 * merchant PDF — without it the document ends on "your account
 * representative" and no way to reach anyone.
 */
export function RepCard() {
  const { rep, setRepField } = useProposal()

  return (
    <Card>
      <div className={styles.head}>
        <div>
          <h3 className={styles.title}>Your details</h3>
          <p className={styles.sub}>
            Printed at the bottom of every merchant PDF you generate. Saved on
            this device, so you only enter it once.
          </p>
        </div>
      </div>

      <div className={styles.grid}>
        <Field
          label="Your name"
          value={rep.name}
          onValueChange={(v) => setRepField('name', v)}
          placeholder="Jackie Cipolla"
          hint="Appears as the contact on the proposal."
        />
        <Field
          label="Direct phone"
          value={rep.phone}
          onValueChange={(v) => setRepField('phone', v)}
          placeholder="(201) 555-0123"
          hint="The number the merchant should call with questions."
        />
        <Field
          label="Email"
          value={rep.email}
          onValueChange={(v) => setRepField('email', v)}
          placeholder="you@uscardsolutions.com"
          hint="Optional — shown under your name if entered."
        />
      </div>
    </Card>
  )
}
