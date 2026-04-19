// src/components/Contact.js
import { useState } from 'react';
import { shopInfo, openingHours } from '../data/shopData';
import { useReveal } from '../hooks/useReveal';
import supabase from './supabaseClient';
import styles from './Contact.module.css';

const validate = {
  name:    v => v.trim().length < 2    ? 'Please enter your name.'                              : '',
  email:   v => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? 'Please enter a valid email address.' : '',
  message: v => v.trim().length < 10   ? 'Message is too short (min 10 chars).'                  : '',
};

export default function Contact() {
  const [infoRef, infoVis] = useReveal();
  const [formRef, formVis] = useReveal();

  const [fields,      setFields]      = useState({ name: '', email: '', message: '' });
  const [errors,      setErrors]      = useState({});
  const [touched,     setTouched]     = useState({});
  const [done,        setDone]        = useState(false);
  const [submitting,  setSubmitting]  = useState(false);
  const [submitError, setSubmitError] = useState('');

  const change = e => {
    const { name, value } = e.target;
    setFields(p => ({ ...p, [name]: value }));
    if (touched[name]) setErrors(p => ({ ...p, [name]: validate[name](value) }));
  };

  const blur = e => {
    const { name, value } = e.target;
    setTouched(p => ({ ...p, [name]: true }));
    setErrors(p => ({ ...p, [name]: validate[name](value) }));
  };

  // ── Supabase submit ───────────────────────────────────────
  const submit = async e => {
    e.preventDefault();
    const errs = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, validate[k](v)]));
    setErrors(errs);
    setTouched({ name: true, email: true, message: true });
    if (!Object.values(errs).every(x => !x)) return;

    setSubmitting(true);
    setSubmitError('');

    const { error } = await supabase.from('contact_messages').insert({
      name:    fields.name.trim(),
      email:   fields.email.trim(),
      message: fields.message.trim(),
    });

    setSubmitting(false);

    if (error) {
      console.error('Contact submit error:', error);
      setSubmitError('Something went wrong. Please try again or email us directly.');
    } else {
      setDone(true);
    }
  };
  // ─────────────────────────────────────────────────────────

  return (
    <section className={styles.contact} id="contact">
      <div className="section-wrap">
        <div className={styles.inner}>

          {/* Info */}
          <div ref={infoRef} className={`${styles.info} reveal ${infoVis ? 'vis' : ''}`}>
            <div className="label">Come Say Hello</div>
            <div className="divider" />
            <h2 className="h2">Find Us in<br />Birmingham</h2>
            <p className={styles.infoDesc}>
              We're in the heart of the city. Drop in for a coffee, or reach out — we'd love to hear from you.
            </p>

            <div className={styles.detailCard}>
              <i className="fas fa-map-marker-alt" />
              <div>
                <strong>Address</strong>
                <span>
                  <a href={shopInfo.mapsUrl} target="_blank" rel="noopener noreferrer">
                    {shopInfo.address}<br />{shopInfo.city}<br />{shopInfo.country}
                  </a>
                </span>
              </div>
            </div>

            <div className={styles.detailCard}>
              <i className="fab fa-instagram" />
              <div>
                <strong>Instagram</strong>
                <span>
                  <a href={shopInfo.instagram} target="_blank" rel="noopener noreferrer">
                    {shopInfo.instagramHandle}
                  </a>
                </span>
              </div>
            </div>

            <div className={styles.detailCard}>
              <i className="fas fa-envelope" />
              <div>
                <strong>Email</strong>
                <span><a href={`mailto:${shopInfo.email}`}>{shopInfo.email}</a></span>
              </div>
            </div>

            <div className={styles.hours}>
              <div className={styles.hoursTitle}><i className="fas fa-clock" /> Opening Hours</div>
              {openingHours.map(({ day, open, close }) => (
                <div key={day} className={styles.hoursRow}>
                  <span>{day}</span>
                  <span className={styles.hoursTime}>{open} – {close}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Form */}
          <div ref={formRef} className={`${styles.formWrap} reveal ${formVis ? 'vis' : ''}`}>
            {!done ? (
              <form onSubmit={submit} noValidate>
                <h3 className={styles.formTitle}>Send a Message</h3>
                {[
                  { name: 'name',  label: 'Your Name',     type: 'text',  ph: 'e.g. Alex Smith' },
                  { name: 'email', label: 'Email Address', type: 'email', ph: 'you@example.com' },
                ].map(({ name, label, type, ph }) => (
                  <div className={styles.fg} key={name}>
                    <label htmlFor={name}>{label}</label>
                    <input
                      id={name} name={name} type={type} placeholder={ph}
                      value={fields[name]} onChange={change} onBlur={blur}
                      className={errors[name] ? styles.er : ''}
                    />
                    {errors[name] && <span className={styles.em}>{errors[name]}</span>}
                  </div>
                ))}
                <div className={styles.fg}>
                  <label htmlFor="message">Message</label>
                  <textarea
                    id="message" name="message" rows={5}
                    placeholder="How can we help?"
                    value={fields.message} onChange={change} onBlur={blur}
                    className={errors.message ? styles.er : ''}
                  />
                  {errors.message && <span className={styles.em}>{errors.message}</span>}
                </div>

                {/* Supabase error */}
                {submitError && (
                  <p style={{ color: 'var(--accent-warm)', marginBottom: '1rem', fontSize: '0.875rem' }}>
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  className={`btn btn-primary ${styles.submitBtn}`}
                  disabled={submitting}
                >
                  {submitting
                    ? <><i className="fas fa-spinner fa-spin" /> Sending…</>
                    : <><i className="fas fa-paper-plane" /> Send Message</>
                  }
                </button>
              </form>
            ) : (
              <div className={styles.success}>
                <div className={styles.successIcon}><i className="fas fa-check" /></div>
                <h3>Message Received</h3>
                <p>Thanks for getting in touch. We'll reply within 24 hours.</p>
              </div>
            )}
          </div>

        </div>
      </div>
    </section>
  );
}
