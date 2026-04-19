// src/admin/pages/Offers.js
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useAdminContext } from '../AdminContext';
import styles from './Offers.module.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_PUBLISHABLE_DEFAULT_KEY
);

const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL;
const EMPTY = { title:'', description:'', discount_type:'percentage', discount_value:'', code:'', active:true, valid_until:'', usage_limit:'' };

export default function Offers() {
  const { authHeaders } = useAdminContext();
  const [offers,   setOffers]   = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing,  setEditing]  = useState(null);
  const [form,     setForm]     = useState(EMPTY);
  const [saving,   setSaving]   = useState(false);
  const [aiRecs,   setAiRecs]   = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => { fetchOffers(); }, []);

  async function fetchOffers() {
    const { data } = await supabase.from('offers').select('*').order('created_at', { ascending: false });
    setOffers(data || []);
    setLoading(false);
  }

  function openAdd()  { setForm(EMPTY); setEditing(null); setShowForm(true); }
  function openEdit(o) {
    setForm({
      ...o,
      discount_value: o.discount_value?.toString(),
      usage_limit:    o.usage_limit?.toString() || '',
      valid_until:    o.valid_until ? o.valid_until.split('T')[0] : '',
    });
    setEditing(o.id);
    setShowForm(true);
  }

  async function save() {
    setSaving(true);
    const payload = {
      title:          form.title.trim(),
      description:    form.description.trim(),
      discount_type:  form.discount_type,
      discount_value: parseFloat(form.discount_value),
      code:           form.code.trim().toUpperCase() || null,
      active:         form.active,
      valid_until:    form.valid_until || null,
      usage_limit:    form.usage_limit ? parseInt(form.usage_limit) : null,
    };
    if (editing) {
      await supabase.from('offers').update(payload).eq('id', editing);
    } else {
      await supabase.from('offers').insert(payload);
    }
    await fetchOffers();
    setShowForm(false);
    setSaving(false);
  }

  async function toggleActive(id, current) {
    await supabase.from('offers').update({ active: !current }).eq('id', id);
    await fetchOffers();
  }

  async function deleteOffer(id) {
    if (!window.confirm('Delete this offer?')) return;
    await supabase.from('offers').delete().eq('id', id);
    await fetchOffers();
  }

  async function fetchAiRecs() {
    setAiLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/offer-suggestions`, { headers: authHeaders });
      const data = await res.json();
      setAiRecs(data.suggestions || []);
    } catch (e) {
      console.error(e);
    } finally {
      setAiLoading(false);
    }
  }

  function applyRec(rec) {
    setForm({
      ...EMPTY,
      title:          rec.title || '',
      description:    rec.reason || '',
      discount_type:  rec.discount_type || 'percentage',
      discount_value: rec.discount_value?.toString() || '',
      code:           rec.suggested_code || '',
    });
    setEditing(null);
    setShowForm(true);
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Offers & Discounts</h1>
          <p className={styles.sub}>{offers.filter(o=>o.active).length} active offers</p>
        </div>
        <div className={styles.headerBtns}>
          <button className={styles.aiBtn} onClick={fetchAiRecs} disabled={aiLoading}>
            {aiLoading ? '⏳' : '🤖'} AI Recommendations
          </button>
          <button className={styles.addBtn} onClick={openAdd}>+ New Offer</button>
        </div>
      </div>

      {/* AI Recommendations panel */}
      {aiRecs && (
        <div className={styles.aiPanel}>
          <div className={styles.aiPanelHeader}>
            <span>🤖 AI Recommendations</span>
            <button className={styles.aiClose} onClick={() => setAiRecs(null)}>✕</button>
          </div>
          <div className={styles.aiRecGrid}>
            {aiRecs.map((rec, i) => (
              <div key={i} className={styles.aiRec}>
                <div className={styles.aiRecTitle}>{rec.title}</div>
                <div className={styles.aiRecDesc}>{rec.reason}</div>
                <div className={styles.aiRecFooter}>
                  <span className={styles.aiRecDiscount}>
                    {rec.discount_value}{rec.discount_type === 'percentage' ? '%' : '£'} off
                  </span>
                  <button className={styles.applyBtn} onClick={() => applyRec(rec)}>Use This →</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Offers grid */}
      {loading ? (
        <div className={styles.empty}>Loading offers…</div>
      ) : (
        <div className={styles.grid}>
          {offers.map(offer => (
            <div key={offer.id} className={`${styles.card} ${!offer.active ? styles.cardInactive : ''}`}>
              <div className={styles.cardHeader}>
                <span className={`${styles.typeBadge} ${offer.discount_type === 'fixed' ? styles.typeFixed : styles.typePercent}`}>
                  {offer.discount_type === 'percentage' ? `${offer.discount_value}% OFF` : `£${offer.discount_value} OFF`}
                </span>
                <button
                  className={`${styles.toggleBtn} ${offer.active ? styles.toggleOn : styles.toggleOff}`}
                  onClick={() => toggleActive(offer.id, offer.active)}
                >
                  {offer.active ? '● Active' : '○ Inactive'}
                </button>
              </div>

              <h3 className={styles.cardTitle}>{offer.title}</h3>
              <p className={styles.cardDesc}>{offer.description || '—'}</p>

              {offer.code && (
                <div className={styles.codeChip}>
                  <span className={styles.codeLabel}>Code:</span>
                  <span className={styles.code}>{offer.code}</span>
                </div>
              )}

              <div className={styles.cardMeta}>
                {offer.valid_until && (
                  <span>Expires {new Date(offer.valid_until).toLocaleDateString('en-GB')}</span>
                )}
                {offer.usage_limit && (
                  <span>{offer.usage_count || 0}/{offer.usage_limit} used</span>
                )}
              </div>

              <div className={styles.cardActions}>
                <button className={styles.editBtn} onClick={() => openEdit(offer)}>✏️ Edit</button>
                <button className={styles.delBtn} onClick={() => deleteOffer(offer.id)}>🗑 Delete</button>
              </div>
            </div>
          ))}
          {offers.length === 0 && <div className={styles.empty}>No offers yet. Create your first one!</div>}
        </div>
      )}

      {/* Form modal */}
      {showForm && (
        <div className={styles.overlay} onClick={() => setShowForm(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>{editing ? 'Edit Offer' : 'Create Offer'}</h2>
              <button className={styles.closeBtn} onClick={() => setShowForm(false)}>✕</button>
            </div>
            <div className={styles.formGrid}>
              <div className={`${styles.field} ${styles.full}`}>
                <label>Title *</label>
                <input className={styles.input} value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder="e.g. Morning Rush 10% Off" />
              </div>
              <div className={styles.field}>
                <label>Discount Type</label>
                <select className={styles.input} value={form.discount_type} onChange={e=>setForm(f=>({...f,discount_type:e.target.value}))}>
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (£)</option>
                </select>
              </div>
              <div className={styles.field}>
                <label>Discount Value *</label>
                <input className={styles.input} type="number" step="0.01" value={form.discount_value} onChange={e=>setForm(f=>({...f,discount_value:e.target.value}))} placeholder={form.discount_type==='percentage'?'10':'1.50'} />
              </div>
              <div className={styles.field}>
                <label>Promo Code</label>
                <input className={styles.input} value={form.code} onChange={e=>setForm(f=>({...f,code:e.target.value.toUpperCase()}))} placeholder="EARLYBIRD" />
              </div>
              <div className={styles.field}>
                <label>Usage Limit</label>
                <input className={styles.input} type="number" value={form.usage_limit} onChange={e=>setForm(f=>({...f,usage_limit:e.target.value}))} placeholder="Unlimited" />
              </div>
              <div className={styles.field}>
                <label>Valid Until</label>
                <input className={styles.input} type="date" value={form.valid_until} onChange={e=>setForm(f=>({...f,valid_until:e.target.value}))} />
              </div>
              <div className={styles.field}>
                <label>Status</label>
                <select className={styles.input} value={form.active?'true':'false'} onChange={e=>setForm(f=>({...f,active:e.target.value==='true'}))}>
                  <option value="true">Active</option>
                  <option value="false">Inactive (draft)</option>
                </select>
              </div>
              <div className={`${styles.field} ${styles.full}`}>
                <label>Description</label>
                <textarea className={`${styles.input} ${styles.textarea}`} value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} rows={2} placeholder="Optional description shown to customers…" />
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={() => setShowForm(false)}>Cancel</button>
              <button className={styles.saveBtn} onClick={save} disabled={saving || !form.title || !form.discount_value}>
                {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Offer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
