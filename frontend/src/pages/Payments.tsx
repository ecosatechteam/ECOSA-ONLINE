import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { verifyPayment } from '../services/mockService'

export default function Payments(){
  const [searchParams] = useSearchParams()
  const [paymentRoute,setPaymentRoute]=useState<'bank'|'checkout'>('bank')
  const [paymentMessage,setPaymentMessage]=useState('')
  const [paymentError,setPaymentError]=useState('')
  const [paymentConfirmed,setPaymentConfirmed]=useState(false)

  useEffect(() => {
    const status = searchParams.get('status')
    const transactionId = searchParams.get('transaction_id')
    const txRef = searchParams.get('tx_ref')
    if (!status) return
    if (status !== 'successful' || !transactionId || !txRef) {
      setPaymentMessage('Payment was not completed. Please use the manual payment instructions below.')
      return
    }

    let active = true
    setPaymentMessage('Verifying your payment securely...')
    verifyPayment(transactionId, txRef)
      .then((result: { status: string }) => {
        if (active) {
          setPaymentConfirmed(result.status === 'paid')
          setPaymentMessage(result.status === 'paid'
            ? 'Payment confirmed. Your alumni membership will be updated shortly.'
            : 'Payment is still processing. Your membership will update after confirmation.')
        }
      })
      .catch((error: Error) => {
        if (active) {
          setPaymentMessage('')
          setPaymentError(error.message || 'We could not verify the payment yet. Please contact ECOSA before paying again.')
        }
      })
    return () => { active = false }
  }, [searchParams])

  return (
    <div className="page-stack">
      <section className="card section-hero">
        <div>
          <span className="eyebrow">Payments</span>
          <h1 style={{ margin: '10px 0 8px' }}>Alumni dues and support payments</h1>
          <p className="muted" style={{ margin: 0, maxWidth: '74ch', lineHeight: 1.8 }}>
            <strong>Membership fee is UGX 20,000 per year.</strong> For other dues and contributions, use the amount shown in the relevant adverts on the <Link to="/community">Community page</Link>. Alumni are listed automatically only after payment confirmation.
          </p>
        </div>
        <div className="hero-metric" style={{ minWidth: 220 }}>
          <strong>{paymentRoute === 'bank' ? 'Bank transfer' : paymentRoute === 'checkout' ? 'Quick checkout' : 'Secure payments'}</strong>
          <span>{paymentRoute === 'bank' ? 'Direct deposit to Centenary Bank' : paymentRoute === 'checkout' ? 'Mobile money or card checkout' : 'Choose a payment option below'}</span>
        </div>
      </section>

      <div className="card">
        {paymentMessage && <p role="status" className="muted">{paymentMessage}</p>}
        {paymentError && <p role="alert" style={{ color: '#b42318' }}>{paymentError}</p>}
        {!paymentConfirmed && (
          <>
            <p className="muted">Choose how you would like to pay:</p>
            <div className="payment-options payment-route-options">
              <button
                type="button"
                aria-pressed={paymentRoute === 'bank'}
                className={`field-btn payment-option payment-route-option${paymentRoute === 'bank' ? ' active' : ''}`}
                onClick={() => { setPaymentRoute('bank'); setPaymentMessage(''); setPaymentError('') }}
              >
                <img className="payment-option-logo" src="/centenary-bank-logo.png" alt="Centenary Bank" />
                <strong>Pay Manually</strong>
                <span>By phone or bank/agent, directly to Centenary Bank</span>
              </button>
              <button
                type="button"
                aria-disabled="true"
                className={`field-btn payment-option payment-route-option${paymentRoute === 'checkout' ? ' active' : ''}`}
                disabled
              >
                <span className="quick-checkout-logos">
                  <img src="/mtn-or-airtel.JPG" alt="MTN or Airtel Money" />
                  <img src="/visa-or-mastercard.JPG" alt="Visa or Mastercard" />
                </span>
                <strong>Quick Payment Checkout - Not Yet Activated</strong>
                <span>Please pay manually using the Centenary Bank instructions.</span>
              </button>
            </div>
            <p role="status" className="bank-transfer-manual-note">
              Quick payment checkout is not yet activated. Please pay manually to Centenary Bank and email your payment receipt to{' '}
              <a href="mailto:ecosaadmin@gmail.com">ecosaadmin@gmail.com</a>.
            </p>
          </>
        )}

        {!paymentConfirmed && paymentRoute === 'bank' && (
          <section className="bank-transfer-instructions" aria-labelledby="bank-transfer-heading">
            <div className="bank-transfer-brand">
              <img className="bank-transfer-logo" src="/centenary-bank-logo.png" alt="Centenary Bank" />
              <h3 id="bank-transfer-heading">Pay manually to Centenary Bank</h3>
            </div>
            <p><strong>Account name:</strong> Equatorial College Old Students Association Ltd</p>
            <p className="bank-transfer-account"><strong>Account number:</strong> 3100111822</p>
            <p><strong>Membership fee:</strong> UGX 20,000 per year</p>
            <p><strong>Other dues:</strong> Check the adverts on the <Link to="/community">Community page</Link> for the amount.</p>
            <p>Pay directly to Centenary Bank using Airtel or MTN from your phone, or make a deposit at a bank/agent.</p>
            <ol>
              <li><strong>Airtel Money:</strong> Dial *185#, choose Financial Services → Banks → Centenary Bank → Airtel Money to Bank, then enter the account number and amount.</li>
              <li><strong>MTN MoMo:</strong> Dial *165#, choose Financial Services → Bank Deposit → Centenary Bank, then enter the account number and amount.</li>
              <li><strong>Bank/agent:</strong> Provide the account name and number above, and specify the amount you want to pay.</li>
            </ol>
            <p>Follow the prompts to review the account details and confirm with your mobile money PIN. Never share your PIN with anyone.</p>
            <p className="bank-transfer-manual-note">
              Bank transfers are not submitted or confirmed automatically by this website. After paying, take a screenshot of the confirmation SMS or keep your receipt, then email it with your name and payment purpose to{' '}
              <a href="mailto:ecosaadmin@gmail.com">ecosaadmin@gmail.com</a>. ECOSA will update your membership after verifying the deposit.
            </p>
          </section>
        )}

      </div>
    </div>
  )
}
