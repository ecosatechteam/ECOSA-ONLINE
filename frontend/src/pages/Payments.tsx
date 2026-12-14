import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { isValidPhoneNumber } from 'react-phone-number-input'
import { createPaymentCheckout, verifyPayment } from '../services/mockService'
import PhoneNumberInput from '../components/PhoneNumberInput'

const purposeOptions = ['Membership Fee', 'Insurance', 'Sacco', 'Project Donation', 'Event Ticket'] as const
type Purpose = typeof purposeOptions[number]

export default function Payments(){
  const [searchParams] = useSearchParams()
  const requestedPurpose = searchParams.get('purpose')
  const initialPurpose: Purpose = purposeOptions.includes(requestedPurpose as Purpose) ? (requestedPurpose as Purpose) : 'Membership Fee'
  const initialAmount = searchParams.get('amount') || '20000'

  const [name,setName]=useState('')
  const [email,setEmail]=useState('')
  const [phone,setPhone]=useState('')
  const [years,setYears]=useState('')
  const [amount,setAmount]=useState(initialAmount)
  const [purpose,setPurpose]=useState<Purpose>(initialPurpose)
  const [paymentRoute,setPaymentRoute]=useState<'bank'|'checkout'>('bank')
  const [method,setMethod]=useState<'mobile'|'card'>('mobile')
  const [submitting,setSubmitting]=useState(false)
  const [paymentMessage,setPaymentMessage]=useState('')
  const [paymentError,setPaymentError]=useState('')
  const [paymentConfirmed,setPaymentConfirmed]=useState(false)

  useEffect(() => {
    const status = searchParams.get('status')
    const transactionId = searchParams.get('transaction_id')
    const txRef = searchParams.get('tx_ref')
    if (!status) return
    if (status !== 'successful' || !transactionId || !txRef) {
      setPaymentMessage('Payment was not completed. You can try again below.')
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

  const submit = async (e:React.FormEvent)=>{
    e.preventDefault()
    setPaymentError('')
    if(!name.trim() || !email.trim() || !amount) {
      setPaymentError('Provide your name, email, and amount.')
      return
    }
    if(!Number.isSafeInteger(Number(amount)) || Number(amount) <= 0) {
      setPaymentError('Enter a whole-number amount greater than zero.')
      return
    }
    if(method==='mobile' && (!phone.trim() || !isValidPhoneNumber(phone))) {
      setPaymentError('Choose a country code and enter a valid phone number for mobile money.')
      return
    }

    setSubmitting(true)
    try {
      const result = await createPaymentCheckout({
        memberName: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        purpose,
        amount: Number(amount),
        method,
      })
      if (typeof result?.checkoutUrl !== 'string') {
        throw new Error('The payment provider did not return a checkout link.')
      }
      window.location.assign(result.checkoutUrl)
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : 'Could not start checkout. Please try again.')
      setSubmitting(false)
    }
  }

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
                aria-pressed={paymentRoute === 'checkout'}
                className={`field-btn payment-option payment-route-option${paymentRoute === 'checkout' ? ' active' : ''}`}
                onClick={() => { setPaymentRoute('checkout'); setPaymentMessage(''); setPaymentError('') }}
              >
                <span className="quick-checkout-logos">
                  <img src="/mtn-or-airtel.JPG" alt="MTN or Airtel Money" />
                  <img src="/visa-or-mastercard.JPG" alt="Visa or Mastercard" />
                </span>
                <strong>Quick Payment Checkout</strong>
                <span>Pay online with mobile money or card</span>
              </button>
            </div>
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

        {!paymentConfirmed && paymentRoute === 'checkout' && (
          <form onSubmit={submit} className="dashboard-form payment-details-form">
            <label>Name</label>
            <input value={name} onChange={e=>setName(e.target.value)} autoComplete="name" required />
            <label>Email</label>
            <input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required />
            <label>Years at ECI</label>
            <input value={years} onChange={e=>setYears(e.target.value)} placeholder="e.g. 2008-2012" />
            <label>Payment purpose</label>
            <select value={purpose} onChange={e=>setPurpose(e.target.value as Purpose)}>
              {purposeOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
            <label>Amount (UGX)</label>
            <input type="number" min="1" step="1" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="20000" required />

            <label style={{marginTop:8}}>Quick payment method</label>
            <div className="payment-options gateway-options">
              <button type="button" aria-pressed={method==='mobile'} className={`field-btn payment-option${method==='mobile' ? ' active' : ''}`} onClick={()=>{setMethod('mobile');setPaymentMessage('')}}>
                <img className="payment-option-logo" src="/mtn-or-airtel.JPG" alt="MTN or Airtel" />
              </button>
              <button type="button" aria-pressed={method==='card'} className={`field-btn payment-option${method==='card' ? ' active' : ''}`} onClick={()=>{setMethod('card');setPaymentMessage('')}}>
                <img className="payment-option-logo" src="/visa-or-mastercard.JPG" alt="Visa or Mastercard" />
              </button>
            </div>
            <label htmlFor="payment-phone">Phone {method === 'mobile' ? '(select country code first)' : '(optional)'}</label>
            <PhoneNumberInput id="payment-phone" value={phone} onChange={setPhone} required={method === 'mobile'} />
            <div className="actions"><button className="btn" disabled={submitting}>{submitting ? 'Connecting to Flutterwave...' : method==='card' ? 'Pay with Card' : 'Pay with Mobile Money'}</button></div>
          </form>
        )}
        {paymentRoute === 'checkout' && (
          <p style={{color:'#6b7280',marginTop:12}}>Payments will record your alumni details and update the alumni directory automatically after provider confirmation.</p>
        )}
      </div>
    </div>
  )
}
