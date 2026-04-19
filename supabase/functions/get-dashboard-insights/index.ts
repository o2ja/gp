// get-dashboard-insights/index.ts
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { verifyAdminToken, cors, json, getSupabase } from '../_shared/adminAuth.ts';

const GITHUB_AI_KEY = Deno.env.get('REACT_APP_GITHUB_AI_KEY')!;
const CACHE_TTL_MIN = 30;

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const { admin, error: authErr } = await verifyAdminToken(req);
  if (authErr) return json({ error: authErr }, 401);

  const supabase = getSupabase();

  const { data: cached } = await supabase
    .from('ai_insights_cache')
    .select('payload, expires_at')
    .eq('insight_type', 'dashboard-insights')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (cached) return new Response(JSON.stringify(cached.payload), {
    headers: { ...cors, 'Content-Type': 'application/json', 'X-Cache': 'HIT' },
  });

  const now   = new Date();
  const d7    = new Date(now.getTime() - 7 * 86400000).toISOString();
  const today = now.toISOString().split('T')[0];

  const [ordersRes, inventoryRes, productsRes] = await Promise.all([
    supabase.from('orders').select('id,total,status,created_at,items').gte('created_at', d7),
    supabase.from('inventory').select('item_name,quantity,min_threshold,unit'),
    supabase.from('menu_items').select('id,name,category,price,available'),
  ]);

  const orders    = ordersRes.data    || [];
  const inventory = inventoryRes.data || [];
  const products  = productsRes.data  || [];

  const dayMap: Record<string, { date: string; revenue: number; orders: number }> = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000).toISOString().split('T')[0];
    dayMap[d] = {
      date:    new Date(d).toLocaleDateString('en-GB', { day:'numeric', month:'short' }),
      revenue: 0,
      orders:  0,
    };
  }
  orders.forEach(o => {
    const d = o.created_at?.split('T')[0];
    if (dayMap[d]) {
      dayMap[d].revenue += Number(o.total || 0);
      dayMap[d].orders  += 1;
    }
  });
  const chart_data = Object.values(dayMap);

  const productCounts: Record<string, { name: string; count: number; revenue: number }> = {};
  for (const o of orders) {
    for (const item of (Array.isArray(o.items) ? o.items : [])) {
      const k = item.name || 'Unknown';
      if (!productCounts[k]) productCounts[k] = { name: k, count: 0, revenue: 0 };
      productCounts[k].count   += item.qty || 1;
      productCounts[k].revenue += (item.priceNum || 0) * (item.qty || 1);
    }
  }
  const top_products = Object.values(productCounts).sort((a, b) => b.count - a.count).slice(0, 5);

  const todayOrders  = orders.filter(o => o.created_at?.startsWith(today));
  const todaySales   = todayOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const weekRevenue  = orders.reduce((s, o) => s + Number(o.total || 0), 0);
  const lowStock     = inventory.filter(i => i.quantity <= i.min_threshold);

  const metrics = {
    today_orders:   todayOrders.length,
    today_sales:    todaySales,
    week_orders:    orders.length,
    week_revenue:   weekRevenue,
    low_stock:      lowStock,
    top_products,
    pending_orders: orders.filter(o => o.status === 'pending').length,
  };

  let insights = { summary:'', trends:[], action_items:[], sentiment:'neutral', highlight:'' };
  try {
    const aiRes = await fetch('https://models.inference.ai.azure.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GITHUB_AI_KEY}` },
      body: JSON.stringify({
        model: 'gpt-5',
        max_tokens: 600,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `You are an expert business analyst for Faculty Coffee, Birmingham. Return ONLY valid JSON with keys: summary (string), trends (string[]), action_items ([{priority:"high"|"medium"|"low", action:string, reason:string}]), sentiment ("positive"|"neutral"|"concerning"), highlight (string).`,
          },
          {
            role: 'user',
            content: `Today ${today}: orders=${todayOrders.length}, revenue=£${todaySales.toFixed(2)}. Week: orders=${orders.length}, revenue=£${weekRevenue.toFixed(2)}. Low stock: ${lowStock.map(i=>`${i.item_name}(${i.quantity}${i.unit})`).join(', ')||'none'}. Top sellers: ${top_products.map(p=>`${p.name}:${p.count}units`).join(', ')||'none'}. Pending: ${metrics.pending_orders}.`,
          },
        ],
      }),
    });
    if (aiRes.ok) {
      const aiData = await aiRes.json();
      insights = JSON.parse(aiData.choices[0].message.content);
    }
  } catch (e) {
    console.error('GitHub AI error:', e);
  }

  const payload = { insights, metrics, chart_data, generated_at: now.toISOString() };
  const expiresAt = new Date(Date.now() + CACHE_TTL_MIN * 60000).toISOString();
  await supabase.from('ai_insights_cache').insert({ insight_type: 'dashboard-insights', payload, expires_at: expiresAt });

  return new Response(JSON.stringify(payload), {
    headers: { ...cors, 'Content-Type': 'application/json', 'X-Cache': 'MISS' },
  });
});
