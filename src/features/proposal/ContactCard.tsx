import { Card } from '../../components/Card'
import { Field } from '../../components/Field'
import { useProposal } from '../../state/ProposalContext'
import styles from './ContactCard.module.css'

export function ContactCard() {
  const { contact, setContactField } = useProposal()

  return (
    <Card className={styles.contact}>
      <Field
        label="Company Name"
        value={contact.companyName}
        onValueChange={(v) => setContactField('companyName', v)}
        placeholder="Acme Restaurant Group"
        hint="Legal or DBA name as it appears on the statement header."
      />
      <Field
        label="Contact Name"
        value={contact.contactName}
        onValueChange={(v) => setContactField('contactName', v)}
        placeholder="John Smith"
        hint="Decision-maker the proposal is addressed to."
      />
      <Field
        label="Phone Number"
        value={contact.phone}
        onValueChange={(v) => setContactField('phone', v)}
        placeholder="(201) 555-0123"
        hint="Best callback number for follow-up."
      />
    </Card>
  )
}
