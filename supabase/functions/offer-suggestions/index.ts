// offer-suggestions/index.ts
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { verifyAdminToken, cors, json, getSupabase } from '../_shared/adminAuth.ts';

const GITHUB_AI_KEY = Deno.env.get('REACT_APP_GITHUB_AI_KEY')!;

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const { admin, error: authErr } = await verifyAdminToken(req);
  if (authErr) return json({ error: authErr }, 401);

  const supabase = getSupabase();

  const d30 = new Date(Date.now() - 30 * 86400000).toISOString();
  const [ordersRes, offersRes, productsRes] = await Promise.all([
    supabase.from('orders').select('total,items,created_at,status').gte('created_at', d30).neq('status','cancelled'),
    supabase.from('offers').select('title,discount_type,discount_value,active,usage_count'),
    supabase.from('menu_items').select('name,category,price,available'),
  ]);

  const orders   = ordersRes.data   || [];
  const offers   = offersRes.data   || [];
  const products = productsRes.data || [];

  const totalRevenue = orders.reduce((s,o) => s + Number(o.total||0), 0);
  const avgOrder     = orders.length ? totalRevenue / orders.length : 0;

  const catCounts: Record<string,number> = {};
  orders.forEach(o => (Array.isArray(o.items)?o.items:[]).forEach(i => {
    const c = i.category || 'other';
    catCounts[c] = (catCounts[c]||0) + (i.qty||1);
  }));

  try {
    const aiRes = await fetch('https://models.inference.ai.azure.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GITHUB_AI_KEY}` },
      body: JSON.stringify({
        model: 'gpt-5',
        max_tokens: 700,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'You are a pricing strategist for a coffee shop. Return ONLY valid JSON: { "suggestions": [{ "title": string, "reason": string, "discount_type": "percentage"|"fixed", "discount_value": number, "suggested_code": string, "target_audience": string }] }. Give exactly 4 suggestions.',
          },
          {
            role: 'user',
            content: `Last 30 days: ${orders.length} orders, £${totalRevenue.toFixed(2)} revenue, avg order £${avgOrder.toFixed(2)}. Active offers: ${offers.filter(o=>o.active).map(o=>o.title).join(', ')||'none'}. Category sales: ${JSON.stringify(catCounts)}. Products: ${products.map(p=>`${p.name}(£${p.price})`).join(', ')}.`,
          },
        ],
      }),
    });

    if (!aiRes.ok) throw new Error('GitHub AI error');
    const data = await aiRes.json();
    const result = JSON.parse(data.choices[0].message.content);
    return json(result);
  } catch (e) {
    return json({
      suggestions: [
        { title:'Happy Hour 15% Off', reason:'Boost quiet afternoon hours', discount_type:'percentage', discount_value:15, suggested_code:'HAPPY15', target_audience:'Afternoon customers' },
        { title:'Loyalty £1 Off 5th Visit', reason:'Reward returning customers', discount_type:'fixed', discount_value:1, suggested_code:'LOYAL5', target_audience:'Returning customers' },
        { title:'Morning Special 10% Off', reason:'Drive early morning traffic', discount_type:'percentage', discount_value:10, suggested_code:'EARLY10', target_audience:'Pre-9am customers' },
        { title:'Weekend Brunch Bundle', reason:'Increase average order value', discount_type:'percentage', discount_value:12, suggested_code:'BRUNCH12', target_audience:'Weekend visitors' },
      ],
    });
  }
});
