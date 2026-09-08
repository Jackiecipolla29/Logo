import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import logo from '../../assets/uscs-logo.png'
import { money, percent } from '../../lib/format'
import { useProposal } from '../../state/ProposalContext'
import { CardMixPage, FullInterchangePage } from './InterchangePages'
import { cx } from '../../lib/cx'
import styles from './MerchantSummary.module.css'

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
}

/** Bars are sized against the larger of the two costs so they stay comparable. */
function barWidth(value: number, max: number): string {
  if (max <= 0) return '0%'
  return `${Math.max(6, (value / max) * 100)}%`
}

/**
 * The merchant-facing deliverable: one document, no internal figures, no
 * margin, no worksheet. Everything here is something a business owner can read
 * without knowing the industry's vocabulary.
 */
export function MerchantSummary() {
  const {
    contact,
    totals,
    offer,
    statementTotals,
    parsedStatement,
    rep,
    interchangeLedger,
    pdfOptions,
    setPdfOption,
  } = useProposal()
  const navigate = useNavigate()

  if (!totals.volume) {
    return (
      <div className={styles.screen}>
        <div className={styles.empty}>
          Nothing to summarize yet — add the merchant's statement figures on the{' '}
          <Link to="/">proposal page</Link> first.
        </div>
      </div>
    )
  }

  const hasInterchange = Boolean(interchangeLedger?.disclosed)
  const maxCost = Math.max(totals.currentCost, totals.uscsCost)
  const isDual = offer.type === 'dual'
  const company = contact.companyName.trim() || 'Your business'

  const handlePrint = () => {
    document.title = `USCS Savings Overview — ${company}`
    window.print()
  }

  return (
    <div className={styles.screen}>
      <div className={styles.toolbar}>
        <Button variant="small" onClick={() => navigate('/')}>
          Back to proposal
        </Button>
        <span className={styles.toolbarNote}>
          Merchant copy — internal figures excluded
        </span>
        <Button variant="small" primary onClick={handlePrint}>
          Save as PDF
        </Button>
      </div>

      {hasInterchange ? (
        <div className={styles.options}>
          <span className={styles.optionsLabel}>Include</span>
          <label className={styles.option}>
            <input
              type="checkbox"
              checked={pdfOptions.includeCardMix}
              onChange={(e) => setPdfOption('includeCardMix', e.target.checked)}
            />
            Interchange &amp; card mix analysis
          </label>
          <label className={styles.option}>
            <input
              type="checkbox"
              checked={pdfOptions.includeFullInterchange}
              onChange={(e) =>
                setPdfOption('includeFullInterchange', e.target.checked)
              }
            />
            Full interchange detail ({interchangeLedger?.rows.length} programs)
          </label>
        </div>
      ) : null}

      <article className={styles.sheet}>
        <header className={styles.masthead}>
          <div className={styles.mastheadInner}>
            <img className={styles.logo} src={logo} alt="US Card Solutions" />
            <div>
              <div className={styles.docType}>Cost savings overview</div>
              <div className={styles.docDate}>
                {new Date().toLocaleDateString('en-US', DATE_FORMAT)}
              </div>
            </div>
          </div>
        </header>

        <div className={styles.body}>
          <div className={styles.preparedFor}>
            <div>
              <div className={styles.label}>Prepared for</div>
              <div className={styles.merchant}>{company}</div>
              {contact.contactName.trim() || contact.phone.trim() ? (
                <div className={styles.merchantMeta}>
                  {[contact.contactName.trim(), contact.phone.trim()]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              ) : null}
            </div>
            <div>
              <div className={styles.label}>Based on</div>
              <div className={styles.periodValue}>
                {parsedStatement?.period ?? 'Your current statement'}
                {parsedStatement?.processor &&
                parsedStatement.processor !== 'Unrecognized format' ? (
                  <>
                    <br />
                    {parsedStatement.processor}
                  </>
                ) : null}
              </div>
            </div>
          </div>

          <section className={styles.headline}>
            <div className={styles.headlineLabel}>You would save</div>
            <div className={styles.headlineFigure}>{money(totals.savings)}</div>
            <p className={styles.headlineSub}>
              every month — <b>{percent(totals.lowerCostPct)} less</b> than
              you're paying today on the same card volume. Your effective rate
              drops from <b>{percent(totals.currentRate)}</b> to{' '}
              <b>{percent(totals.uscsRate)}</b>.
            </p>
          </section>

          <section className={styles.bars}>
            <div className={styles.bar}>
              <div className={styles.barHead}>
                <span className={styles.barName}>What you pay now</span>
                <span className={styles.barValue}>
                  {money(totals.currentCost)}
                </span>
              </div>
              <div className={styles.barTrack}>
                <div
                  className={cx(styles.barFill, styles.current)}
                  style={{ width: barWidth(totals.currentCost, maxCost) }}
                >
                  {percent(totals.currentRate)}
                </div>
              </div>
            </div>

            <div className={styles.bar}>
              <div className={styles.barHead}>
                <span className={styles.barName}>With US Card Solutions</span>
                <span className={styles.barValue}>{money(totals.uscsCost)}</span>
              </div>
              <div className={styles.barTrack}>
                <div
                  className={cx(styles.barFill, styles.proposed)}
                  style={{ width: barWidth(totals.uscsCost, maxCost) }}
                >
                  {percent(totals.uscsRate)}
                </div>
              </div>
              <div className={styles.barFootnote}>
                Based on {money(totals.volume)} in card volume across{' '}
                {totals.txns.toLocaleString('en-US')} transactions.
              </div>
            </div>
          </section>

          <section className={styles.projection}>
            <div className={styles.tile}>
              <span className={styles.tileValue}>
                {money(totals.annualSavings)}
              </span>
              <span className={styles.tileLabel}>Over one year</span>
            </div>
            <div className={styles.tile}>
              <span className={styles.tileValue}>
                {money(totals.threeYearSavings)}
              </span>
              <span className={styles.tileLabel}>Over three years</span>
            </div>
            <div className={styles.tile}>
              <span className={styles.tileValue}>
                {money(totals.fiveYearSavings)}
              </span>
              <span className={styles.tileLabel}>Over five years</span>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>What your pricing looks like</h2>
            <div className={styles.terms}>
              {isDual ? (
                <>
                  <div className={styles.term}>
                    <span>Pricing model</span>
                    <b>Dual pricing</b>
                  </div>
                  <div className={styles.term}>
                    <span>Posted card price spread</span>
                    <b>{percent(Number(offer.dualPct) || 0)}</b>
                  </div>
                </>
              ) : (
                <>
                  <div className={styles.term}>
                    <span>Pricing model</span>
                    <b>Interchange plus</b>
                  </div>
                  <div className={styles.term}>
                    <span>Our markup over cost</span>
                    <b>
                      {percent(Number(offer.markup) || 0)} +{' '}
                      {money(Number(offer.item) || 0)} per transaction
                    </b>
                  </div>
                </>
              )}
              <div className={styles.term}>
                <span>Monthly service fee</span>
                <b>{money(Number(offer.monthly) || 0)}</b>
              </div>
              <div className={styles.term}>
                <span>Equipment / service</span>
                <b>
                  {Number(offer.equipment)
                    ? money(Number(offer.equipment))
                    : 'Included'}
                </b>
              </div>
            </div>
            <p className={styles.explainer}>
              {isDual
                ? 'With dual pricing, the card price is the posted price and customers paying cash receive a discount. Both prices are shown on your menu or shelf and on every receipt. It is never applied as an added fee on debit cards.'
                : 'Interchange plus means you pay the card networks’ actual cost, published and non-negotiable, plus our stated markup. Nothing is bundled or marked up behind the scenes, and the rate never gets padded when a card downgrades.'}
            </p>
          </section>

          {statementTotals?.hasNonCard ? (
            <section className={styles.scope}>
              <div className={styles.scopeTitle}>What this covers</div>
              <div className={styles.scopeBody}>
                Your statement includes both card payments and{' '}
                {money(statementTotals.nonCardVolume)} of check and ACH
                deposits. This analysis covers <b>card processing only</b> —
                we've left your check and ACH activity, and the{' '}
                {money(statementTotals.nonCardFees)} in fees charged on it,
                completely out of the comparison. The savings above are real
                card-processing savings, not an artifact of mixing the two
                together.
              </div>
              <div className={styles.scopeSplit}>
                <div className={styles.scopeItem}>
                  <b>{money(statementTotals.cardVolume)}</b>
                  <span>Card volume — included in this analysis</span>
                </div>
                <div className={styles.scopeItem}>
                  <b>{money(statementTotals.nonCardVolume)}</b>
                  <span>Check &amp; ACH — excluded, unchanged</span>
                </div>
              </div>
            </section>
          ) : null}


          {hasInterchange && pdfOptions.includeCardMix && interchangeLedger ? (
            <CardMixPage ledger={interchangeLedger} />
          ) : null}

          {hasInterchange &&
          pdfOptions.includeFullInterchange &&
          interchangeLedger ? (
            <FullInterchangePage ledger={interchangeLedger} />
          ) : null}

          {/*
            Last in the document, after any analysis pages. The disclaimer has
            to close the whole thing — printed between page one and the card
            mix analysis it reads as if it only covers the savings page, and it
            pushes itself onto a page of its own.
          */}
          <footer className={styles.footer}>
            <div className={styles.footerNote}>
              Savings are calculated from the card processing volume, fees, and
              transaction counts on the statement provided. Interchange is set
              by the card brands and can change; the rates quoted here are valid
              for 30 days. Actual results will vary with your card mix and
              volume.
            </div>
            <div className={styles.footerContact}>
              <b>US Card Solutions</b>
              {rep.name.trim() ? (
                <>
                  {rep.name.trim()}
                  {rep.phone.trim() ? (
                    <>
                      <br />
                      {rep.phone.trim()}
                    </>
                  ) : null}
                  {rep.email.trim() ? (
                    <>
                      <br />
                      {rep.email.trim()}
                    </>
                  ) : null}
                </>
              ) : (
                'Prepared by your account representative'
              )}
            </div>
          </footer>
        </div>
      </article>
    </div>
  )
}
