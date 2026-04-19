// src/admin/pages/Inventory.js
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import styles from './Inventory.module.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_PUBLISHABLE_DEFAULT_KEY
);

const EMPTY = { item_name:'', quantity:'', unit:'units', min_threshold:'', cost_per_unit:'', supplier:'' };

function StockBar({ quantity, min_threshold }) {
  const pct = Math.min(100, (quantity / (min_threshold * 4)) * 100);
  const color = quantity <= min_threshold ? '#f87171' : quantity <= min_threshold * 2 ? '#fbbf24' : '#4ade80';
  return (
    <div className={styles.barWrap}>
      <div className={styles.barFill} style={{ width:`${pct}%`, background:color }} />
    </div>
  );
}

export default function Inventory() {
  const [items,   setItems]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing,  setEditing]  = useState(null);
  const [form,     setForm]     = useState(EMPTY);
  const [saving,   setSaving]   = useState(false);
  const [filter,   setFilter]   = useState('all'); // 'all' | 'low' | 'ok'

  useEffect(() => {
    fetchItems();
    const ch = supabase
      .channel('inventory-admin')
      .on('postgres_changes', { event:'*', schema:'public', table:'inventory' }, fetchItems)
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, []);

  async function fetchItems() {
    const { data } = await supabase.from('inventory').select('*').order('item_name');
    setItems(data || []);
    setLoading(false);
  }

  function openAdd()  { setForm(EMPTY); setEditing(null); setShowForm(true); }
  function openEdit(i) { setForm({ ...i, quantity:i.quantity?.toString(), min_threshold:i.min_threshold?.toString(), cost_per_unit:i.cost_per_unit?.toString()||'' }); setEditing(i.id); setShowForm(true); }

  async function save() {
    setSaving(true);
    const payload = {
      item_name:     form.item_name.trim(),
      quantity:      parseFloat(form.quantity),
      unit:          form.unit,
      min_threshold: parseFloat(form.min_threshold),
      cost_per_unit: form.cost_per_unit ? parseFloat(form.cost_per_unit) : null,
      supplier:      form.supplier.trim() || null,
      updated_at:    new Date().toISOString(),
    };
    if (editing) {
      await supabase.from('inventory').update(payload).eq('id', editing);
    } else {
      await supabase.from('inventory').insert(payload);
    }
    await fetchItems();
    setShowForm(false);
    setSaving(false);
  }

  async function restock(id, currentQty, threshold) {
    const add = parseFloat(prompt(`Add how many units? (currently ${currentQty})`));
    if (isNaN(add) || add <= 0) return;
    await supabase.from('inventory').update({
      quantity: currentQty + add,
      last_restocked: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq('id', id);
    await fetchItems();
  }

  async function deleteItem(id) {
    if (!window.confirm('Delete this item?')) return;
    await supabase.from('inventory').delete().eq('id', id);
    await fetchItems();
  }

  const lowStockItems = items.filter(i => i.quantity <= i.min_threshold);
  const filtered = filter === 'low'
    ? items.filter(i => i.quantity <= i.min_threshold)
    : filter === 'ok'
    ? items.filter(i => i.quantity > i.min_threshold)
    : items;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Inventory</h1>
          <p className={styles.sub}>{items.length} items • {lowStockItems.length} low stock</p>
        </div>
        <button className={styles.addBtn} onClick={openAdd}>+ Add Item</button>
      </div>

      {/* Low stock alert banner */}
      {lowStockItems.length > 0 && (
        <div className={styles.alertBanner}>
          <span className={styles.alertIcon}>⚠️</span>
          <span>
            <strong>{lowStockItems.length} item{lowStockItems.length > 1 ? 's' : ''} need restocking:</strong>{' '}
            {lowStockItems.map(i => i.item_name).join(', ')}
          </span>
        </div>
      )}

      {/* Filter tabs */}
      <div className={styles.tabs}>
        {[['all','All'],['low','⚠️ Low Stock'],['ok','✅ Sufficient']].map(([v,l]) => (
          <button key={v} className={`${styles.tab} ${filter===v?styles.tabActive:''}`} onClick={() => setFilter(v)}>{l}</button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className={styles.empty}>Loading inventory…</div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Item</th>
                <th>Quantity</th>
                <th>Stock Level</th>
                <th>Min Threshold</th>
                <th>Cost/Unit</th>
                <th>Supplier</th>
                <th>Last Restocked</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(item => {
                const isLow = item.quantity <= item.min_threshold;
                return (
                  <tr key={item.id} className={`${styles.row} ${isLow ? styles.rowLow : ''}`}>
                    <td>
                      <div className={styles.itemName}>{item.item_name}</div>
                      {isLow && <div className={styles.lowTag}>Low stock</div>}
                    </td>
                    <td>
                      <span className={`${styles.qty} ${isLow ? styles.qtyLow : ''}`}>
                        {item.quantity} {item.unit}
                      </span>
                    </td>
                    <td className={styles.barCell}>
                      <StockBar quantity={item.quantity} min_threshold={item.min_threshold} />
                    </td>
                    <td className={styles.muted}>{item.min_threshold} {item.unit}</td>
                    <td className={styles.muted}>{item.cost_per_unit ? `£${Number(item.cost_per_unit).toFixed(2)}` : '—'}</td>
                    <td className={styles.muted}>{item.supplier || '—'}</td>
                    <td className={styles.muted}>
                      {item.last_restocked
                        ? new Date(item.last_restocked).toLocaleDateString('en-GB')
                        : 'Never'}
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <button className={styles.restockBtn} onClick={() => restock(item.id, item.quantity, item.min_threshold)}>
                          📦 Restock
                        </button>
                        <button className={styles.editBtn} onClick={() => openEdit(item)}>✏️</button>
                        <button className={styles.delBtn} onClick={() => deleteItem(item.id)}>🗑</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className={styles.empty}>No items found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit modal */}
      {showForm && (
        <div className={styles.overlay} onClick={() => setShowForm(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>{editing ? 'Edit Item' : 'Add Inventory Item'}</h2>
              <button className={styles.closeBtn} onClick={() => setShowForm(false)}>✕</button>
            </div>
            <div className={styles.formGrid}>
              <div className={`${styles.field} ${styles.full}`}>
                <label>Item Name *</label>
                <input className={styles.input} value={form.item_name} onChange={e => setForm(f=>({...f,item_name:e.target.value}))} placeholder="e.g. Espresso Beans" />
              </div>
              <div className={styles.field}>
                <label>Quantity *</label>
                <input className={styles.input} type="number" step="0.1" value={form.quantity} onChange={e => setForm(f=>({...f,quantity:e.target.value}))} placeholder="0" />
              </div>
              <div className={styles.field}>
                <label>Unit</label>
                <select className={styles.input} value={form.unit} onChange={e => setForm(f=>({...f,unit:e.target.value}))}>
                  {['units','kg','g','litres','ml','bottles','boxes','packs'].map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div className={styles.field}>
                <label>Min Threshold *</label>
                <input className={styles.input} type="number" step="0.1" value={form.min_threshold} onChange={e => setForm(f=>({...f,min_threshold:e.target.value}))} placeholder="5" />
              </div>
              <div className={styles.field}>
                <label>Cost per Unit (£)</label>
                <input className={styles.input} type="number" step="0.01" value={form.cost_per_unit} onChange={e => setForm(f=>({...f,cost_per_unit:e.target.value}))} placeholder="0.00" />
              </div>
              <div className={`${styles.field} ${styles.full}`}>
                <label>Supplier</label>
                <input className={styles.input} value={form.supplier} onChange={e => setForm(f=>({...f,supplier:e.target.value}))} placeholder="e.g. Has Bean Coffee" />
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={() => setShowForm(false)}>Cancel</button>
              <button className={styles.saveBtn} onClick={save}
                disabled={saving || !form.item_name || !form.quantity || !form.min_threshold}>
                {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Item'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
