// src/admin/pages/AIAssistant.js
import { useState, useRef, useEffect } from 'react';
import { useAdminContext }              from '../AdminContext';
import supabase from '../../components/supabaseClient';
import styles                          from './AIAssistant.module.css';

const GITHUB_API_KEY = process.env.REACT_APP_GITHUB_AI_KEY;
const GITHUB_URL     = 'https://models.inference.ai.azure.com/chat/completions';
const MODEL          = 'gpt-4.1';

const QUICK_PROMPTS = [
  { label: '📈 Sales forecast',    prompt: 'Predict sales for the next 7 days based on current trends.' },
  { label: '📦 Stock needs',       prompt: 'Which inventory items do I need to restock urgently this week?' },
  { label: '🏷️ Best offer to run', prompt: 'What discount or promotion would boost sales most right now?' },
  { label: '⭐ Top performers',     prompt: 'Which products are performing best and which need attention?' },
  { label: '🕐 Quiet periods',     prompt: 'When are our quietest hours and how can we fill them?' },
  { label: '💡 Growth ideas',      prompt: 'Give me 3 actionable ideas to grow revenue this month.' },
];

// ─── Pull live data from Supabase and build the system prompt ───────────────
async function buildSystemPrompt() {
  const d7  = new Date(Date.now() - 7 * 86400000).toISOString();
  const now = new Date().toISOString().split('T')[0];

  const [ordersRes, inventoryRes, menuRes, offersRes] = await Promise.all([
    supabase
      .from('orders')
      .select('id, total, status, created_at, items')
      .gte('created_at', d7),
    supabase
      .from('inventory')
      .select('item_name, quantity, unit, min_threshold'),
    supabase
      .from('menu_items')
      .select('name, category, price, available'),
    supabase
      .from('offers')
      .select('title, discount_type, discount_value, usage_count')
      .eq('active', true),
  ]);

  const orders    = ordersRes.data    || [];
  const inventory = inventoryRes.data || [];
  const menu      = menuRes.data      || [];
  const offers    = offersRes.data    || [];

  // ── Calculations ──
  const todayOrders    = orders.filter(o => o.created_at?.startsWith(now));
  const todayRevenue   = todayOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const weekRevenue    = orders.reduce((s, o) => s + Number(o.total || 0), 0);
  const completedCount = orders.filter(o => o.status === 'completed').length;
  const pendingCount   = orders.filter(o => o.status === 'pending').length;
  const preparingCount = orders.filter(o => o.status === 'preparing').length;
  const avgOrderValue  = completedCount ? weekRevenue / completedCount : 0;
  const lowStock       = inventory.filter(i => Number(i.quantity) <= Number(i.min_threshold));

  // ── Top sellers from order items ──
  const productCounts = {};
  orders.forEach(o =>
    (Array.isArray(o.items) ? o.items : []).forEach(i => {
      const name = i.name || '?';
      productCounts[name] = (productCounts[name] || 0) + (i.qty || 1);
    })
  );
  const topProducts = Object.entries(productCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => `${name} (${count} sold)`)
    .join(', ') || 'no data yet';

  // ── Menu breakdown ──
  const categories = [...new Set(menu.map(m => m.category))];
  const menuBreakdown = categories.map(cat => {
    const items = menu.filter(m => m.category === cat);
    return `${cat}: ${items.length} items`;
  }).join(', ');

  return `You are an expert business analyst and AI assistant for Faculty Coffee, an independent specialty café in Birmingham's Piccadilly Arcade.
You have access to real-time business data. Be specific, data-driven, and actionable. Reference actual numbers. Keep responses concise (under 200 words) unless detail is requested.

── LIVE DATA (last 7 days) ──
TODAY (${now}):
- Orders: ${todayOrders.length} | Revenue: £${todayRevenue.toFixed(2)}

THIS WEEK:
- Total orders: ${orders.length} | Revenue: £${weekRevenue.toFixed(2)}
- Avg order value: £${avgOrderValue.toFixed(2)}
- Completed: ${completedCount} | Pending: ${pendingCount} | Preparing: ${preparingCount}

TOP SELLERS: ${topProducts}

MENU: ${menu.length} items (${menu.filter(m => m.available).length} available) | ${menuBreakdown}

INVENTORY:
- Items tracked: ${inventory.length}
- Low stock (${lowStock.length}): ${
    lowStock.length === 0
      ? 'None ✅'
      : lowStock.map(i => `${i.item_name} — ${i.quantity} ${i.unit} left`).join(', ')
  }

ACTIVE OFFERS (${offers.length}): ${
    offers.length === 0
      ? 'None'
      : offers.map(o => `${o.title} (${o.discount_value}${o.discount_type === 'percentage' ? '%' : '£'} off, used ${o.usage_count}x)`).join(', ')
  }`;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function AIAssistant() {
  const { authHeaders } = useAdminContext(); // kept for compatibility, not used for AI
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hi! I'm your AI business assistant for Faculty Coffee. I have access to your real-time orders, inventory, and sales data. Ask me anything about your business! ☕",
    },
  ]);
  const [input,   setInput]   = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function sendMessage(text) {
    const userMsg = (text || input).trim();
    if (!userMsg || loading) return;

    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setLoading(true);

    try {
      // ── 1. Build live-data prompt ──
      const systemPrompt = await buildSystemPrompt();

      // ── 2. Call GitHub AI directly (same as your working chatbot) ──
      const res = await fetch(GITHUB_URL, {
        method: 'POST',
        headers: {
          'Content-Type':  'application/json',
          'Authorization': `Bearer ${GITHUB_API_KEY}`,
        },
        body: JSON.stringify({
          model:      MODEL,
          max_tokens: 400,
          messages: [
            { role: 'system', content: systemPrompt },
            ...messages.slice(-8).map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: userMsg },
          ],
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`GitHub AI ${res.status}: ${errText}`);
      }

      const data  = await res.json();
      const reply = data.choices?.[0]?.message?.content || 'Sorry, no response received.';

      // ── 3. Build metrics from live data for the cards ──
      const [ordersRes, inventoryRes] = await Promise.all([
        supabase.from('orders').select('status, total, created_at').gte('created_at', new Date(Date.now() - 7 * 86400000).toISOString()),
        supabase.from('inventory').select('quantity, min_threshold'),
      ]);

      const orders    = ordersRes.data    || [];
      const inventory = inventoryRes.data || [];
      const now       = new Date().toISOString().split('T')[0];

      const metrics = {
        today_orders:   orders.filter(o => o.created_at?.startsWith(now)).length,
        week_revenue:   orders.reduce((s, o) => s + Number(o.total || 0), 0),
        low_stock:      inventory.filter(i => Number(i.quantity) <= Number(i.min_threshold)).length,
        pending_orders: orders.filter(o => o.status === 'pending').length,
      };

      // ── 4. Save to cache ──
      await supabase.from('ai_insights_cache').insert({
        insight_type: 'chat',
        payload:      { question: userMsg, answer: reply },
        expires_at:   new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      });

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: reply,
        metrics,
      }]);

    } catch (e) {
      setMessages(prev => [...prev, {
        role:    'assistant',
        content: `⚠️ Error: ${e.message}`,
      }]);
    } finally {
      setLoading(false);
    }
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className={styles.page}>

      {/* Header */}
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>AI Assistant</h1>
          <p className={styles.sub}>Powered by GPT-4.1 • Connected to your live data</p>
        </div>
        <button
          className={styles.clearBtn}
          onClick={() => setMessages([{
            role: 'assistant',
            content: "Chat cleared. What would you like to know? ☕",
          }])}
        >
          🗑 Clear Chat
        </button>
      </div>

      {/* Quick prompts */}
      <div className={styles.quickPrompts}>
        {QUICK_PROMPTS.map(({ label, prompt }) => (
          <button
            key={label}
            className={styles.quickBtn}
            onClick={() => sendMessage(prompt)}
            disabled={loading}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Chat window */}
      <div className={styles.chatWindow}>
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`${styles.msg} ${msg.role === 'user' ? styles.msgUser : styles.msgBot}`}
          >
            {msg.role === 'assistant' && <div className={styles.avatar}>🤖</div>}
            <div className={styles.bubble}>
              <div className={styles.bubbleText}>{msg.content}</div>
              {msg.metrics && (
                <div className={styles.metricsGrid}>
                  {Object.entries(msg.metrics).map(([k, v]) => (
                    <div key={k} className={styles.metricItem}>
                      <span className={styles.metricVal}>
                        {typeof v === 'number'
                          ? k.includes('revenue') || k.includes('sales') || k.includes('value')
                            ? `£${v.toFixed(2)}`
                            : v
                          : v}
                      </span>
                      <span className={styles.metricKey}>{k.replace(/_/g, ' ')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {msg.role === 'user' && <div className={styles.avatarUser}>👤</div>}
          </div>
        ))}

        {loading && (
          <div className={`${styles.msg} ${styles.msgBot}`}>
            <div className={styles.avatar}>🤖</div>
            <div className={styles.bubble}>
              <div className={styles.typing}><span /><span /><span /></div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className={styles.inputRow}>
        <textarea
          className={styles.input}
          placeholder="Ask me about sales trends, inventory, customer insights…"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          rows={2}
          disabled={loading}
        />
        <button
          className={styles.sendBtn}
          onClick={() => sendMessage()}
          disabled={!input.trim() || loading}
        >
          ↑
        </button>
      </div>
      <p className={styles.hint}>Press Enter to send · Shift+Enter for new line</p>
    </div>
  );
}