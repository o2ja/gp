// src/admin/pages/Orders.js
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import styles from './Orders.module.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_PUBLISHABLE_DEFAULT_KEY
);

const STATUS_OPTIONS = ['pending', 'preparing', 'ready', 'completed', 'cancelled'];
const STATUS_COLORS  = {
  pending:   { bg: 'rgba(251,191,36,0.12)',  text: '#fbbf24', dot: '#fbbf24' },
  preparing: { bg: 'rgba(129,140,248,0.12)', text: '#818cf8', dot: '#818cf8' },
  ready:     { bg: 'rgba(74,222,128,0.12)',  text: '#4ade80', dot: '#4ade80' },
  completed: { bg: 'rgba(100,116,139,0.12)', text: '#94a3b8', dot: '#94a3b8' },
  cancelled: { bg: 'rgba(239,68,68,0.12)',   text: '#f87171', dot: '#f87171' },
};

function StatusBadge({ status }) {
  const c = STATUS_COLORS[status] || STATUS_COLORS.pending;
  return (
    <span className={styles.badge} style={{ background: c.bg, color: c.text }}>
      <span className={styles.dot} style={{ background: c.dot }} />
      {status}
    </span>
  );
}

export default function Orders() {
  const [orders,  setOrders]  = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState('all');
  const [search,  setSearch]  = useState('');
  const [selected, setSelected] = useState(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    fetchOrders();

    // Live updates
    const channel = supabase
      .channel('orders-admin')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => fetchOrders())
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  async function fetchOrders() {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error) setOrders(data || []);
    setLoading(false);
  }

  async function updateStatus(id, newStatus) {
    setUpdating(true);
    const { error } = await supabase
      .from('orders')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (!error) {
      await fetchOrders();
      if (selected?.id === id) setSelected(prev => ({ ...prev, status: newStatus }));
    }
    setUpdating(false);
  }

  const filtered = orders.filter(o => {
    const matchStatus = filter === 'all' || o.status === filter;
    const q = search.toLowerCase();
    const matchSearch = !q || o.customer_name?.toLowerCase().includes(q) ||
                        o.email?.toLowerCase().includes(q) || o.id?.includes(q);
    return matchStatus && matchSearch;
  });

  const counts = STATUS_OPTIONS.reduce((acc, s) => {
    acc[s] = orders.filter(o => o.status === s).length;
    return acc;
  }, {});

  function formatDate(d) {
    return new Date(d).toLocaleString('en-GB', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Orders</h1>
          <p className={styles.sub}>{orders.length} total • live updates enabled</p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${filter === 'all' ? styles.tabActive : ''}`}
          onClick={() => setFilter('all')}
        >
          All <span className={styles.tabCount}>{orders.length}</span>
        </button>
        {STATUS_OPTIONS.map(s => (
          <button
            key={s}
            className={`${styles.tab} ${filter === s ? styles.tabActive : ''}`}
            onClick={() => setFilter(s)}
          >
            {s} <span className={styles.tabCount}>{counts[s]}</span>
          </button>
        ))}
      </div>

      {/* Search */}
      <input
        className={styles.search}
        placeholder="🔍  Search by name, email or order ID…"
        value={search}
        onChange={e => setSearch(e.target.value)}
      />

      {/* Table */}
      <div className={styles.tableWrap}>
        {loading ? (
          <div className={styles.loadingMsg}>Loading orders…</div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>No orders found</div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(order => (
                <tr key={order.id} onClick={() => setSelected(order)} className={styles.row}>
                  <td className={styles.orderId}>#{order.id.slice(0,8)}</td>
                  <td>
                    <div className={styles.customerName}>{order.customer_name || '—'}</div>
                    <div className={styles.customerEmail}>{order.email || '—'}</div>
                  </td>
                  <td className={styles.itemCount}>
                    {Array.isArray(order.items) ? order.items.length : 0} item(s)
                  </td>
                  <td className={styles.total}>£{Number(order.total || 0).toFixed(2)}</td>
                  <td><StatusBadge status={order.status} /></td>
                  <td className={styles.date}>{formatDate(order.created_at)}</td>
                  <td onClick={e => e.stopPropagation()}>
                    <select
                      className={styles.statusSelect}
                      value={order.status}
                      onChange={e => updateStatus(order.id, e.target.value)}
                      disabled={updating}
                    >
                      {STATUS_OPTIONS.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Order detail modal */}
      {selected && (
        <div className={styles.modalOverlay} onClick={() => setSelected(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Order #{selected.id.slice(0,8)}</h2>
              <button className={styles.closeBtn} onClick={() => setSelected(null)}>✕</button>
            </div>

            <div className={styles.modalGrid}>
              <div>
                <div className={styles.modalLabel}>Customer</div>
                <div className={styles.modalValue}>{selected.customer_name}</div>
                <div className={styles.modalEmail}>{selected.email}</div>
              </div>
              <div>
                <div className={styles.modalLabel}>Status</div>
                <StatusBadge status={selected.status} />
              </div>
              <div>
                <div className={styles.modalLabel}>Date</div>
                <div className={styles.modalValue}>{formatDate(selected.created_at)}</div>
              </div>
              <div>
                <div className={styles.modalLabel}>Total</div>
                <div className={styles.modalTotal}>£{Number(selected.total || 0).toFixed(2)}</div>
              </div>
            </div>

            {/* Items */}
            <div className={styles.itemsSection}>
              <div className={styles.modalLabel}>Order Items</div>
              {(Array.isArray(selected.items) ? selected.items : []).map((item, i) => (
                <div key={i} className={styles.orderItem}>
                  <span>{item.qty || 1}× {item.name || item.title || 'Item'}</span>
                  <span>£{((item.priceNum || item.price || 0) * (item.qty || 1)).toFixed(2)}</span>
                </div>
              ))}
            </div>

            {/* Change status */}
            <div className={styles.modalActions}>
              <div className={styles.modalLabel}>Change Status</div>
              <div className={styles.statusBtns}>
                {STATUS_OPTIONS.map(s => (
                  <button
                    key={s}
                    className={`${styles.statusBtn} ${selected.status === s ? styles.statusBtnActive : ''}`}
                    onClick={() => updateStatus(selected.id, s)}
                    disabled={updating}
                    style={selected.status === s ? { borderColor: STATUS_COLORS[s]?.dot, color: STATUS_COLORS[s]?.text } : {}}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
