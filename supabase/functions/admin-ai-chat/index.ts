// admin-ai-chat/index.ts
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { verifyAdminToken, cors, json, getSupabase } from '../_shared/adminAuth.ts';

const GITHUB_AI_KEY = Deno.env.get('REACT_APP_GITHUB_AI_KEY')!;

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const { admin, error: authErr } = await verifyAdminToken(req);
  if (authErr) return json({ error: authErr }, 401);

  const { message, history = [] } = await req.json();
  if (!message) return json({ error: 'Message required' }, 400);

  const supabase = getSupabase();

  const d7  = new Date(Date.now() - 7 * 86400000).toISOString();
  const now  = new Date().toISOString().split('T')[0];

  const [ordersRes, inventoryRes, productsRes] = await Promise.all([
    supabase.from('orders').select('id,total,status,created_at,items').gte('created_at', d7),
    supabase.from('inventory').select('item_name,quantity,unit,min_threshold'),
    supabase.from('menu_items').select('name,category,price,available'),
  ]);

  const orders    = ordersRes.data    || [];
  const inventory = inventoryRes.data || [];
  const products  = productsRes.data  || [];

  const todayOrders  = orders.filter(o => o.created_at?.startsWith(now));
  const weekRevenue  = orders.reduce((s,o) => s + Number(o.total||0), 0);
  const lowStock     = inventory.filter(i => i.quantity <= i.min_threshold);

  const productCounts: Record<string,number> = {};
  orders.forEach(o => (Array.isArray(o.items)?o.items:[]).forEach(i => {
    productCounts[i.name||'?'] = (productCounts[i.name||'?']||0) + (i.qty||1);
  }));
  const topProducts = Object.entries(productCounts).sort((a,b)=>b[1]-a[1]).slice(0,5);

  const context = `
LIVE BUSINESS DATA (as of ${now}):
- Today: ${todayOrders.length} orders | Revenue: £${todayOrders.reduce((s,o)=>s+Number(o.total||0),0).toFixed(2)}
- This week: ${orders.length} orders | Revenue: £${weekRevenue.toFixed(2)}
- Pending orders: ${orders.filter(o=>o.status==='pending').length}
- Low stock: ${lowStock.length > 0 ? lowStock.map(i=>`${i.item_name}(${i.quantity}${i.unit})`).join(', ') : 'none'}
- Top sellers: ${topProducts.map(([n,c])=>`${n}:${c}`).join(', ')||'no data'}
- Menu items: ${products.length} total (${products.filter(p=>p.available).length} available)
`.trim();

  const systemPrompt = `You are an expert business analyst and AI assistant for Faculty Coffee, an independent specialty café in Birmingham's Piccadilly Arcade. You have access to real-time business data shown below.

${context}

Be specific, data-driven, and actionable. Reference actual numbers. Keep responses concise (under 200 words) unless detail is needed.`;

  const gptMessages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-8).map((m: any) => ({ role: m.role, content: m.content })),
    { role: 'user', content: message },
  ];

  try {
    const aiRes = await fetch('https://models.inference.ai.azure.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GITHUB_AI_KEY}` },
      body: JSON.stringify({
        model: 'gpt-5',
        max_tokens: 400,
        messages: gptMessages,
      }),
    });

    if (!aiRes.ok) throw new Error(`GitHub AI error: ${aiRes.status}`);
    const data = await aiRes.json();
    const reply = data.choices[0].message.content;

    const metrics = {
      today_orders:   todayOrders.length,
      week_revenue:   weekRevenue,
      low_stock:      lowStock.length,
      pending_orders: orders.filter(o=>o.status==='pending').length,
    };

    return json({ reply, metrics });

  } catch (e) {
    console.error('[admin-ai-chat]', e);
    return json({ reply: `I encountered an error: ${e.message}. Please ensure REACT_APP_GITHUB_AI_KEY is set.` });
  }
});
