// src/admin/pages/Analytics.js
import { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { createClient } from '@supabase/supabase-js';
import styles from './Analytics.module.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_PUBLISHABLE_DEFAULT_KEY
);

const GOLD_PALETTE = ['#c9a96e','#818cf8','#4ade80','#f87171','#fbbf24','#22d3ee'];

export default function Analytics() {
  const [range,       setRange]       = useState(30); // days
  const [loading,     setLoading]     = useState(true);
  const [revenueData, setRevenueData] = useState([]);
  const [catData,     setCatData]     = useState([]);
  const [hourData,    setHourData]    = useState([]);
  const [summary,     setSummary]     = useState({});

  useEffect(() => { fetchAnalytics(); }, [range]);

  async function fetchAnalytics() {
    setLoading(true);
    const since = new Date(Date.now() - range * 86400000).toISOString();

    const { data: orders } = await supabase
      .from('orders')
      .select('id, total, status, created_at, items')
      .gte('created_at', since)
      .neq('status', 'cancelled');

    if (!orders) { setLoading(false); return; }

    // Revenue by day
    const dayMap = {};
    orders.forEach(o => {
      const d = o.created_at.split('T')[0];
      if (!dayMap[d]) dayMap[d] = { date: d, revenue: 0, orders: 0 };
      dayMap[d].revenue += Number(o.total || 0);
      dayMap[d].orders  += 1;
    });
    const dailyRevenue = Object.values(dayMap)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(d => ({ ...d, date: new Date(d.date).toLocaleDateString('en-GB', { day:'numeric', month:'short' }), revenue: +d.revenue.toFixed(2) }));
    setRevenueData(dailyRevenue);

    // Category breakdown from JSONB items
    const catMap = {};
    orders.forEach(o => {
      (Array.isArray(o.items) ? o.items : []).forEach(item => {
        const cat = item.category || 'other';
        if (!catMap[cat]) catMap[cat] = { name: cat, value: 0, revenue: 0 };
        catMap[cat].value   += item.qty || 1;
        catMap[cat].revenue += (item.priceNum || 0) * (item.qty || 1);
      });
    });
    setCatData(Object.values(catMap).sort((a,b) => b.value - a.value));

    // Orders by hour
    const hourMap = {};
    for (let h = 7; h <= 18; h++) hourMap[h] = { hour: `${h}:00`, orders: 0 };
    orders.forEach(o => {
      const h = new Date(o.created_at).getHours();
      if (hourMap[h]) hourMap[h].orders++;
    });
    setHourData(Object.values(hourMap));

    // Summary stats
    const totalRev    = orders.reduce((s, o) => s + Number(o.total || 0), 0);
    const avgOrderVal = orders.length > 0 ? totalRev / orders.length : 0;
    setSummary({
      totalOrders: orders.length,
      totalRevenue: totalRev,
      avgOrderValue: avgOrderVal,
      completedOrders: orders.filter(o => o.status === 'completed').length,
    });

    setLoading(false);
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Analytics</h1>
          <p className={styles.sub}>Revenue trends and performance insights</p>
        </div>
        <div className={styles.rangeToggle}>
          {[7, 14, 30, 90].map(d => (
            <button key={d}
              className={`${styles.rangeBtn} ${range === d ? styles.rangeActive : ''}`}
              onClick={() => setRange(d)}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div className={styles.statsRow}>
        {[
          { label: 'Total Revenue',    value: `£${(summary.totalRevenue||0).toFixed(2)}`,   icon: '💷' },
          { label: 'Total Orders',     value: summary.totalOrders || 0,                       icon: '🧾' },
          { label: 'Avg. Order Value', value: `£${(summary.avgOrderValue||0).toFixed(2)}`,   icon: '📊' },
          { label: 'Completed',        value: summary.completedOrders || 0,                   icon: '✅' },
        ].map(({ label, value, icon }) => (
          <div key={label} className={styles.statCard}>
            <div className={styles.statIcon}>{icon}</div>
            <div className={styles.statValue}>{value}</div>
            <div className={styles.statLabel}>{label}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className={styles.loadMsg}>Building charts…</div>
      ) : (
        <>
          {/* Revenue trend */}
          <div className={styles.chartCard}>
            <h3 className={styles.cardTitle}>Revenue Trend ({range} days)</h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={revenueData} margin={{ top:5, right:20, bottom:5, left:0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="date" tick={{ fill:'#5a6078', fontSize:11 }} interval="preserveStartEnd" />
                <YAxis tick={{ fill:'#5a6078', fontSize:11 }} tickFormatter={v => `£${v}`} />
                <Tooltip
                  contentStyle={{ background:'#13161f', border:'1px solid rgba(201,169,110,0.3)', borderRadius:8 }}
                  formatter={v => [`£${v}`, 'Revenue']}
                />
                <Line type="monotone" dataKey="revenue" stroke="#c9a96e" strokeWidth={2.5}
                  dot={false} activeDot={{ r:5, fill:'#c9a96e' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className={styles.twoCol}>
            {/* Orders by hour heatmap */}
            <div className={styles.chartCard}>
              <h3 className={styles.cardTitle}>Orders by Hour</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={hourData} margin={{ top:5, right:10, bottom:5, left:0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="hour" tick={{ fill:'#5a6078', fontSize:11 }} />
                  <YAxis tick={{ fill:'#5a6078', fontSize:11 }} />
                  <Tooltip contentStyle={{ background:'#13161f', border:'1px solid rgba(201,169,110,0.3)', borderRadius:8 }} />
                  <Bar dataKey="orders" fill="#818cf8" radius={[4,4,0,0]} name="Orders" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Category pie */}
            {catData.length > 0 && (
              <div className={styles.chartCard}>
                <h3 className={styles.cardTitle}>Sales by Category</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={catData} dataKey="value" nameKey="name"
                      cx="50%" cy="50%" outerRadius={75} label={({ name, percent }) => `${name} ${(percent*100).toFixed(0)}%`}
                      labelLine={false}
                    >
                      {catData.map((_, i) => <Cell key={i} fill={GOLD_PALETTE[i % GOLD_PALETTE.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background:'#13161f', border:'1px solid rgba(201,169,110,0.3)', borderRadius:8 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Category table */}
          {catData.length > 0 && (
            <div className={styles.tableCard}>
              <h3 className={styles.cardTitle}>Category Performance</h3>
              <table className={styles.table}>
                <thead>
                  <tr><th>Category</th><th>Units Sold</th><th>Revenue</th><th>Avg per Item</th></tr>
                </thead>
                <tbody>
                  {catData.map((cat, i) => (
                    <tr key={cat.name}>
                      <td><span className={styles.colorDot} style={{ background: GOLD_PALETTE[i % GOLD_PALETTE.length] }} />{cat.name}</td>
                      <td>{cat.value}</td>
                      <td>£{cat.revenue.toFixed(2)}</td>
                      <td>£{cat.value > 0 ? (cat.revenue / cat.value).toFixed(2) : '0.00'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
