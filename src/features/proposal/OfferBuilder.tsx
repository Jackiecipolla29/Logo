import { Callout } from '../../components/Callout'
import { Card } from '../../components/Card'
import { Field } from '../../components/Field'
import { DUAL_PRICING_CAP, type OfferType } from '../../lib/pricing'
import { money, percent, sanitizeNumeric } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import { cx } from '../../lib/cx'
import styles from './OfferBuilder.module.css'

const OFFER_CHOICES: Array<{
  type: OfferType
  title: string
  caption: string
}> = [
  { type: 'ic', title: 'Interchange+', caption: 'Transparent markup' },
  { type: 'dual', title: 'Dual pricing', caption: 'Cardholder offset' },
]

export function OfferBuilder() {
  const { offer, setOfferField, setOfferType, totals, costBasis, floorRate } =
    useProposal()
  const isDual = offer.type === 'dual'

  return (
    <Card>
      <h3 className={styles.offerSectionTitle}>2. Build the offer</h3>
      <p className={styles.offerSectionSub}>Switch pricing models instantly.</p>

      <div className={styles.offerChoiceGrid} role="group" aria-label="Pricing model">
        {OFFER_CHOICES.map((choice) => (
          <button
            key={choice.type}
            type="button"
            className={cx(
              styles.offerChoice,
              offer.type === choice.type && styles.active,
            )}
            aria-pressed={offer.type === choice.type}
            onClick={() => setOfferType(choice.type)}
          >
            <b>{choice.title}</b>
            <span>{choice.caption}</span>
          </button>
        ))}
      </div>

      <div className={styles.fields}>
        {!isDual ? (
          <>
            <Field
              label="Markup %"
              value={offer.markup}
              onValueChange={(v) => setOfferField('markup', sanitizeNumeric(v))}
              inputMode="decimal"
              placeholder="0.25"
              hint="USCS margin over interchange. Typical IC+ markups run 0.20%–0.50%."
            />
            <Field
              label="Per item"
              value={offer.item}
              onValueChange={(v) => setOfferField('item', sanitizeNumeric(v))}
              inputMode="decimal"
              placeholder="0.07"
              hint="USCS per-transaction fee. Typical range $0.05–$0.10."
            />
          </>
        ) : null}

        <Field
          label="Monthly fee"
          value={offer.monthly}
          onValueChange={(v) => setOfferField('monthly', sanitizeNumeric(v))}
          inputMode="decimal"
          placeholder={isDual ? '59.00' : '9.95'}
          hint="Statement / service fee. Dual pricing programs typically run ~$59/mo."
        />
        <Field
          label="Equipment / service"
          value={offer.equipment}
          onValueChange={(v) => setOfferField('equipment', sanitizeNumeric(v))}
          inputMode="decimal"
          placeholder="0.00"
          hint="Terminal lease or POS service, if billed monthly."
        />

        {isDual ? (
          <Field
            label="Dual pricing %"
            value={offer.dualPct}
            onValueChange={(v) => setOfferField('dualPct', sanitizeNumeric(v))}
            inputMode="decimal"
            placeholder="3.00"
            hint={
              'Spread between posted card price and cash price. Keep at or under ' +
              '3.00% — spreads above the card-brand cap risk reclassification as ' +
              'a non-compliant surcharge.'
            }
          />
        ) : null}
      </div>

      {totals.belowCost ? (
        <Callout tone="warning">
          This offer prices at or below the cost of carrying the account —
          {' '}{money(totals.hardCost)} in pass-through
          {costBasis.platformMonthlyCost
            ? ` plus ${money(costBasis.platformMonthlyCost)} platform cost`
            : ''}
          . The floor for this volume is {percent(floorRate)} effective. Raise
          the markup or the monthly fee before sending.
        </Callout>
      ) : null}

      {totals.dualPctOverCap ? (
        <Callout tone="warning">
          Above {DUAL_PRICING_CAP.toFixed(2)}%: card networks cap
          surcharge-style spreads at {DUAL_PRICING_CAP}% — programs above it
          draw compliance review. Confirm state rules before quoting.
        </Callout>
      ) : null}

      {isDual ? (
        <Callout tone="advisory">
          Dual pricing compliance: the <b>card price is the posted price</b>;
          cash customers receive the discount. Both prices must be displayed on
          shelf/menu and receipt. Never applied as an added fee to debit. Legal
          in all 50 states when structured as a cash discount.
        </Callout>
      ) : null}
    </Card>
  )
}
