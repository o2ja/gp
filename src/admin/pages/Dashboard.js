// src/admin/pages/Dashboard.js
import { useState, useEffect } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar,
} from 'recharts';
import { useAdminContext } from '../AdminContext';
import styles from './Dashboard.module.css';

const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL;

function StatCard({ icon, label, value, sub, color = '#c9a96e' }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statIcon} style={{ background: `${color}18`, color }}>{icon}</div>
      <div>
        <div className={styles.statValue}>{value}</div>
        <div className={styles.statLabel}>{label}</div>
        {sub && <div className={styles.statSub}>{sub}</div>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { authHeaders } = useAdminContext();
  const [insights, setInsights] = useState(null);
  const [metrics,  setMetrics]  = useState(null);
  const [chartData, setChartData] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      // Fetch AI insights from edge function
      const res = await fetch(`${SUPABASE_URL}/functions/v1/get-dashboard-insights`, {
        headers: authHeaders,
      });
      if (!res.ok) throw new Error('Failed to load insights');
      const data = await res.json();
      setInsights(data.insights);
      setMetrics(data.metrics);
      setChartData(data.chart_data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const sentimentColor = {
    positive: '#4ade80',
    neutral:  '#fbbf24',
    concerning: '#f87171',
  }[insights?.sentiment] || '#c9a96e';

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.sub}>Faculty Coffee — Business Overview</p>
        </div>
        <button className={styles.refreshBtn} onClick={fetchAll} disabled={loading}>
          {loading ? '⏳' : '🔄'} Refresh
        </button>
      </div>

      {error && <div className={styles.error}>⚠️ {error}</div>}

      {loading ? (
        <div className={styles.skeleton}>
          {[...Array(4)].map((_, i) => <div key={i} className={styles.skeletonCard} />)}
        </div>
      ) : (
        <>
          {/* Metric cards */}
          <div className={styles.statsRow}>
            <StatCard icon="💷" label="Today's Revenue"
              value={`£${(metrics?.today_sales || 0).toFixed(2)}`}
              sub={`${metrics?.today_orders || 0} orders`} />
            <StatCard icon="📅" label="This Week"
              value={`£${(metrics?.week_revenue || 0).toFixed(2)}`}
              sub={`${metrics?.week_orders || 0} orders`} color="#818cf8" />
            <StatCard icon="⏳" label="Pending Orders"
              value={metrics?.pending_orders || 0}
              sub="awaiting prep" color="#fbbf24" />
            <StatCard icon="⚠️" label="Low Stock"
              value={metrics?.low_stock?.length || 0}
              sub="items need restock" color="#f87171" />
          </div>

          {/* Revenue chart */}
          {chartData.length > 0 && (
            <div className={styles.chartCard}>
              <h3 className={styles.cardTitle}>Revenue – Last 7 Days</h3>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" tick={{ fill: '#5a6078', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#5a6078', fontSize: 12 }} tickFormatter={v => `£${v}`} />
                  <Tooltip
                    contentStyle={{ background: '#13161f', border: '1px solid rgba(201,169,110,0.3)', borderRadius: 8 }}
                    formatter={v => [`£${v.toFixed(2)}`, 'Revenue']}
                  />
                  <Line type="monotone" dataKey="revenue" stroke="#c9a96e" strokeWidth={2.5}
                    dot={{ fill: '#c9a96e', r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Two-column: AI Insights + Top Products */}
          <div className={styles.twoCol}>
            {/* AI Insights */}
            {insights && (
              <div className={styles.chartCard}>
                <div className={styles.aiHeader}>
                  <h3 className={styles.cardTitle}>🤖 AI Business Insights</h3>
                  <span className={styles.sentiment} style={{ color: sentimentColor, borderColor: sentimentColor }}>
                    {insights.sentiment}
                  </span>
                </div>

                <p className={styles.aiSummary}>{insights.summary}</p>

                <div className={styles.aiHighlight}>
                  <span className={styles.highlightStar}>★</span>
                  {insights.highlight}
                </div>

                <div className={styles.actionItems}>
                  <div className={styles.sectionLabel}>Action Items</div>
                  {(insights.action_items || []).map((item, i) => (
                    <div key={i} className={`${styles.actionItem} ${styles[`pri_${item.priority}`]}`}>
                      <span className={styles.priDot} />
                      <div>
                        <div className={styles.actionText}>{item.action}</div>
                        <div className={styles.actionReason}>{item.reason}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Top products */}
            {metrics?.top_products?.length > 0 && (
              <div className={styles.chartCard}>
                <h3 className={styles.cardTitle}>🏆 Top Products (7d)</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={metrics.top_products} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="name" tick={{ fill: '#5a6078', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#5a6078', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ background: '#13161f', border: '1px solid rgba(201,169,110,0.3)', borderRadius: 8 }}
                    />
                    <Bar dataKey="count" fill="#c9a96e" radius={[4,4,0,0]} name="Units Sold" />
                  </BarChart>
                </ResponsiveContainer>

                {/* Low stock alerts */}
                {metrics.low_stock?.length > 0 && (
                  <div className={styles.lowStockList}>
                    <div className={styles.sectionLabel} style={{ color: '#f87171' }}>⚠️ Low Stock Alerts</div>
                    {metrics.low_stock.slice(0, 4).map((item, i) => (
                      <div key={i} className={styles.lowStockItem}>
                        <span>{item.item_name}</span>
                        <span className={styles.lowStockQty}>{item.quantity} {item.unit} left</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Trends */}
          {insights?.trends?.length > 0 && (
            <div className={styles.trendsCard}>
              <h3 className={styles.cardTitle}>📊 Trends</h3>
              <div className={styles.trendsList}>
                {insights.trends.map((t, i) => (
                  <div key={i} className={styles.trendItem}>
                    <span className={styles.trendNum}>{i + 1}</span>
                    {t}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
