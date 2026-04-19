// src/admin/pages/Products.js
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import styles from './Products.module.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_PUBLISHABLE_DEFAULT_KEY
);

const EMPTY_FORM = { name: '', description: '', category: '', price: '', availability: true, image_url: '', stock: 0 };
const CATEGORIES = ['espresso', 'filter', 'cold', 'food', 'seasonal', 'other'];

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing,  setEditing]  = useState(null);
  const [form,     setForm]     = useState(EMPTY_FORM);
  const [saving,   setSaving]   = useState(false);
  const [search,   setSearch]   = useState('');
  const [catFilter, setCatFilter] = useState('all');

  useEffect(() => { fetchProducts(); }, []);

  async function fetchProducts() {
    const { data } = await supabase.from('menu_items').select('*').order('created_at', { ascending: false });
    setProducts(data || []);
    setLoading(false);
  }

  function openAdd() { setForm(EMPTY_FORM); setEditing(null); setShowForm(true); }
  function openEdit(p) { setForm({ ...p, price: p.price?.toString(), stock: p.stock || 0 }); setEditing(p.id); setShowForm(true); }

  async function saveProduct() {
    setSaving(true);
    const payload = {
      name:        form.name.trim(),
      description: form.description.trim(),
      category:    form.category,
      price:       parseFloat(form.price),
      available:   form.availability,
      image_url:   form.image_url.trim(),
    };

    if (editing) {
      await supabase.from('menu_items').update(payload).eq('id', editing);
    } else {
      await supabase.from('menu_items').insert(payload);
    }

    await fetchProducts();
    setShowForm(false);
    setSaving(false);
  }

  async function deleteProduct(id) {
    if (!window.confirm('Delete this product?')) return;
    await supabase.from('menu_items').delete().eq('id', id);
    await fetchProducts();
  }

  async function toggleAvailability(id, current) {
    await supabase.from('menu_items').update({ available: !current }).eq('id', id);
    await fetchProducts();
  }

  const filtered = products.filter(p => {
    const q = search.toLowerCase();
    const matchQ = !q || p.name?.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q);
    const matchC = catFilter === 'all' || p.category === catFilter;
    return matchQ && matchC;
  });

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Products</h1>
          <p className={styles.sub}>{products.length} items on menu</p>
        </div>
        <button className={styles.addBtn} onClick={openAdd}>+ Add Product</button>
      </div>

      {/* Filters */}
      <div className={styles.toolbar}>
        <input
          className={styles.search}
          placeholder="🔍  Search products…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className={styles.catSelect} value={catFilter} onChange={e => setCatFilter(e.target.value)}>
          <option value="all">All categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {/* Grid */}
      {loading ? (
        <div className={styles.empty}>Loading…</div>
      ) : (
        <div className={styles.grid}>
          {filtered.map(product => (
            <div key={product.id} className={`${styles.card} ${!product.available ? styles.cardDisabled : ''}`}>
              {product.image_url && (
                <img src={product.image_url} alt={product.name} className={styles.cardImg} />
              )}
              {!product.image_url && (
                <div className={styles.cardImgPlaceholder}>☕</div>
              )}
              <div className={styles.cardBody}>
                <div className={styles.cardTop}>
                  <span className={styles.catTag}>{product.category}</span>
                  <span className={`${styles.availBadge} ${product.available ? styles.availOn : styles.availOff}`}>
                    {product.available ? 'Available' : 'Hidden'}
                  </span>
                </div>
                <h3 className={styles.cardName}>{product.name}</h3>
                <p className={styles.cardDesc}>{product.description || '—'}</p>
                <div className={styles.cardFooter}>
                  <span className={styles.price}>£{Number(product.price).toFixed(2)}</span>
                  <div className={styles.cardActions}>
                    <button className={styles.toggleBtn} onClick={() => toggleAvailability(product.id, product.available)}>
                      {product.available ? '🙈 Hide' : '👁 Show'}
                    </button>
                    <button className={styles.editBtn} onClick={() => openEdit(product)}>✏️ Edit</button>
                    <button className={styles.delBtn} onClick={() => deleteProduct(product.id)}>🗑</button>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {filtered.length === 0 && <div className={styles.empty}>No products found</div>}
        </div>
      )}

      {/* Add/Edit modal */}
      {showForm && (
        <div className={styles.overlay} onClick={() => setShowForm(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>{editing ? 'Edit Product' : 'Add New Product'}</h2>
              <button className={styles.closeBtn} onClick={() => setShowForm(false)}>✕</button>
            </div>

            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label>Name *</label>
                <input className={styles.input} value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Flat White" />
              </div>
              <div className={styles.field}>
                <label>Category *</label>
                <select className={styles.input} value={form.category}
                  onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                  <option value="">Select…</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className={styles.field}>
                <label>Price (£) *</label>
                <input className={styles.input} type="number" step="0.01" value={form.price}
                  onChange={e => setForm(f => ({ ...f, price: e.target.value }))} placeholder="3.60" />
              </div>
              <div className={styles.field}>
                <label>Available</label>
                <select className={styles.input} value={form.availability ? 'true' : 'false'}
                  onChange={e => setForm(f => ({ ...f, availability: e.target.value === 'true' }))}>
                  <option value="true">Yes – visible to customers</option>
                  <option value="false">No – hidden from menu</option>
                </select>
              </div>
              <div className={`${styles.field} ${styles.fullWidth}`}>
                <label>Description</label>
                <textarea className={`${styles.input} ${styles.textarea}`} value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Short description…" rows={3} />
              </div>
              <div className={`${styles.field} ${styles.fullWidth}`}>
                <label>Image URL</label>
                <input className={styles.input} value={form.image_url}
                  onChange={e => setForm(f => ({ ...f, image_url: e.target.value }))}
                  placeholder="https://…" />
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={() => setShowForm(false)}>Cancel</button>
              <button className={styles.saveBtn} onClick={saveProduct} disabled={saving || !form.name || !form.category || !form.price}>
                {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Product'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
