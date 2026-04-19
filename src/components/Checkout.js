// src/components/Checkout.js
import { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';
import supabase from './supabaseClient';
import styles from './Checkout.module.css';

const STRIPE_PK = process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY || '';

export default function Checkout({ onClose, onBack }) {
  const { items, totalPrice, clearCart } = useCart();
  const [step, setStep] = useState('form'); // 'form' | 'processing' | 'success' | 'error'
  const [form, setForm] = useState({
    name: '', email: '',
    cardNumber: '', expiry: '', cvc: '',
  });
  const [errors, setErrors] = useState({});

  const formatPrice = (n) => `£${n.toFixed(2)}`;

  // Lock body scroll while checkout is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  function formatCardNumber(v) {
    return v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  }
  function formatExpiry(v) {
    const d = v.replace(/\D/g, '').slice(0, 4);
    if (d.length >= 3) return `${d.slice(0, 2)}/${d.slice(2)}`;
    return d;
  }

  function handleChange(e) {
    let { name, value } = e.target;
    if (name === 'cardNumber') value = formatCardNumber(value);
    if (name === 'expiry')     value = formatExpiry(value);
    if (name === 'cvc')        value = value.replace(/\D/g, '').slice(0, 4);
    setForm(f => ({ ...f, [name]: value }));
    setErrors(err => ({ ...err, [name]: '' }));
  }

  function validate() {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.email.includes('@')) e.email = 'Valid email required';
    const rawCard = form.cardNumber.replace(/\s/g, '');
    if (rawCard.length < 16) e.cardNumber = 'Enter full 16-digit card number';
    if (form.expiry.length < 5) e.expiry = 'Enter expiry MM/YY';
    if (form.cvc.length < 3) e.cvc = 'CVC required';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  // ── Supabase order save ───────────────────────────────────
  async function saveOrder() {
    const { error } = await supabase.from('orders').insert({
      customer_name: form.name.trim(),
      email:         form.email.trim(),
      items:         items,                          // stored as JSONB
      total:         totalPrice,
      status:        'pending',
    });
    if (error) console.error('Order save error:', error);
  }
  // ─────────────────────────────────────────────────────────

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    setStep('processing');

    /* ── Stripe integration point ──────────────────────────────
       Replace the simulated delay below with real Stripe logic:

       1. Call YOUR backend: POST /api/create-payment-intent
          Body: { amount: Math.round(totalPrice * 100), currency: 'gbp' }
          Returns: { clientSecret }

       2. const stripe = await loadStripe(STRIPE_PK);
          const { paymentIntent, error } = await stripe.confirmCardPayment(
            clientSecret,
            { payment_method: { card, billing_details: { name: form.name } } }
          );

       3. if (error) { setStep('error'); return; }
    ──────────────────────────────────────────────────────────── */

    await new Promise(r => setTimeout(r, 2000)); // simulated payment delay
    await saveOrder();                            // ← save to Supabase
    clearCart();
    setStep('success');
  }

  /* ── Success screen ── */
  if (step === 'success') {
    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={e => e.stopPropagation()}>
          <div className={styles.successScreen}>
            <div className={styles.successIcon}><i className="fas fa-check" /></div>
            <h2 className={styles.successTitle}>Order placed!</h2>
            <p className={styles.successMsg}>
              Thank you for your order. We'll have it ready shortly — please collect at the counter.
            </p>
            <button className={`btn btn-olive ${styles.doneBtn}`} onClick={onClose}>
              Back to menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Processing screen ── */
  if (step === 'processing') {
    return (
      <div className={styles.overlay}>
        <div className={styles.modal} onClick={e => e.stopPropagation()}>
          <div className={styles.processingScreen}>
            <div className={styles.spinner} />
            <p className={styles.processingMsg}>Processing your payment…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.modalHead}>
          <button className={styles.backBtn} onClick={onBack} aria-label="Back to cart">
            <i className="fas fa-arrow-left" /> Back
          </button>
          <h2 className={styles.modalTitle}>Checkout</h2>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <i className="fas fa-times" />
          </button>
        </div>

        <div className={styles.modalBody}>
          {/* Order summary */}
          <div className={styles.orderSummary}>
            <div className={styles.summaryLabel}>Order summary</div>
            <div className={styles.summaryItems}>
              {items.map(item => (
                <div key={item.id} className={styles.sumItem}>
                  <span className={styles.sumItemName}>
                    {item.name} <span className={styles.sumItemQty}>× {item.qty}</span>
                  </span>
                  <span className={styles.sumItemPrice}>{formatPrice(item.priceNum * item.qty)}</span>
                </div>
              ))}
            </div>
            <div className={styles.sumTotal}>
              <span>Total</span>
              <span className={styles.sumTotalAmt}>{formatPrice(totalPrice)}</span>
            </div>
          </div>

          {/* Payment form */}
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <div className={styles.formSection}>
              <div className={styles.sectionTitle}>
                <i className="fas fa-user" /> Contact details
              </div>
              <div className={styles.fieldRow}>
                <div className={styles.field}>
                  <label className={styles.label}>Full name</label>
                  <input
                    name="name" value={form.name} onChange={handleChange}
                    className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
                    placeholder="Jane Smith" autoComplete="name"
                  />
                  {errors.name && <p className={styles.errorMsg}>{errors.name}</p>}
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Email</label>
                  <input
                    name="email" type="email" value={form.email} onChange={handleChange}
                    className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
                    placeholder="jane@email.com" autoComplete="email"
                  />
                  {errors.email && <p className={styles.errorMsg}>{errors.email}</p>}
                </div>
              </div>
            </div>

            <div className={styles.formSection}>
              <div className={styles.sectionTitle}>
                <i className="fas fa-credit-card" /> Payment details
              </div>

              <div className={styles.methodPills}>
                <div className={`${styles.methodPill} ${styles.methodActive}`}><i className="fab fa-cc-visa" /> Visa</div>
                <div className={`${styles.methodPill} ${styles.methodActive}`}><i className="fab fa-cc-mastercard" /> Mastercard</div>
                <div className={styles.methodPill}><i className="fab fa-cc-amex" /> Amex</div>
              </div>

              <div className={styles.cardBox}>
                <div className={styles.stripeBadge}>
                  <i className="fas fa-lock" /> Secured by Stripe
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>Card number</label>
                  <div className={styles.cardInputWrap}>
                    <input
                      name="cardNumber" value={form.cardNumber} onChange={handleChange}
                      className={`${styles.input} ${errors.cardNumber ? styles.inputError : ''}`}
                      placeholder="1234 5678 9012 3456" inputMode="numeric" autoComplete="cc-number"
                    />
                    <i className="fas fa-credit-card" />
                  </div>
                  {errors.cardNumber && <p className={styles.errorMsg}>{errors.cardNumber}</p>}
                </div>

                <div className={styles.fieldRow}>
                  <div className={styles.field}>
                    <label className={styles.label}>Expiry date</label>
                    <input
                      name="expiry" value={form.expiry} onChange={handleChange}
                      className={`${styles.input} ${errors.expiry ? styles.inputError : ''}`}
                      placeholder="MM/YY" inputMode="numeric" autoComplete="cc-exp"
                    />
                    {errors.expiry && <p className={styles.errorMsg}>{errors.expiry}</p>}
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>CVC</label>
                    <input
                      name="cvc" value={form.cvc} onChange={handleChange}
                      className={`${styles.input} ${errors.cvc ? styles.inputError : ''}`}
                      placeholder="123" inputMode="numeric" autoComplete="cc-csc"
                    />
                    {errors.cvc && <p className={styles.errorMsg}>{errors.cvc}</p>}
                  </div>
                </div>
              </div>
            </div>

            <button type="submit" className={`btn btn-primary ${styles.payBtn}`}>
              <i className="fas fa-lock" /> Pay {formatPrice(totalPrice)}
            </button>

            <p className={styles.stripeNote}>
              <i className="fas fa-shield-alt" />
              Your payment is processed securely via Stripe. Faculty Coffee never stores card data.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
