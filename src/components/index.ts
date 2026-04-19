// supabase/functions/get-insights/index.ts
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY')!;
const SUPABASE_URL   = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_KEY   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CACHE_TTL_MINS = 30;

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    // Verify Supabase JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });

    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

    // ── Check cache ──────────────────────────────────────────
    const { data: cached } = await supabase
      .from('ai_insights_cache')
      .select('payload, expires_at')
      .eq('insight_type', 'get-insights')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (cached) {
      console.log('[get-insights] Serving from cache');
      return new Response(JSON.stringify(cached.payload), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-Cache': 'HIT' },
      });
    }

    // ── Fetch recent data ────────────────────────────────────
    const now   = new Date();
    const d7    = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const today = now.toISOString().split('T')[0];

    const [ordersRes, inventoryRes, productsRes] = await Promise.all([
      supabase.from('orders').select('id,total,status,created_at,items').gte('created_at', d7),
      supabase.from('inventory').select('item_name,quantity,min_threshold,unit'),
      supabase.from('products').select('id,name,category,price,availability'),
    ]);

    const orders    = ordersRes.data    || [];
    const inventory = inventoryRes.data || [];
    const products  = productsRes.data  || [];

    const todayOrders  = orders.filter(o => o.created_at?.startsWith(today));
    const todaySales   = todayOrders.reduce((s, o) => s + (o.total || 0), 0);
    const lowStock     = inventory.filter(i => i.quantity <= i.min_threshold);
    const totalRevenue = orders.reduce((s, o) => s + (o.total || 0), 0);

    // Count top products from JSONB items
    const productCounts: Record<string, { name: string; count: number; revenue: number }> = {};
    for (const order of orders) {
      const items = Array.isArray(order.items) ? order.items : [];
      for (const item of items) {
        const k = item.name || item.id || 'Unknown';
        if (!productCounts[k]) productCounts[k] = { name: k, count: 0, revenue: 0 };
        productCounts[k].count   += item.qty || 1;
        productCounts[k].revenue += (item.priceNum || 0) * (item.qty || 1);
      }
    }
    const topProducts = Object.values(productCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // ── Build GPT prompt ─────────────────────────────────────
    const systemPrompt = `You are an expert coffee shop business analyst for Faculty Coffee, Birmingham. 
Analyse the data provided and return a JSON object with these exact keys:
{
  "summary": "2-3 sentence executive summary of current performance",
  "trends": ["trend1", "trend2", "trend3"],
  "action_items": [
    { "priority": "high|medium|low", "action": "specific actionable recommendation", "reason": "why" }
  ],
  "sentiment": "positive|neutral|concerning",
  "highlight": "One standout insight in 1 sentence"
}
Be specific to a coffee shop context. Mention actual product names and numbers where relevant.`;

    const userMsg = `Today: ${today}
Today's orders: ${todayOrders.length} | Today's revenue: £${todaySales.toFixed(2)}
Last 7 days orders: ${orders.length} | Last 7 days revenue: £${totalRevenue.toFixed(2)}
Low stock items: ${lowStock.map(i => `${i.item_name} (${i.quantity} ${i.unit} left)`).join(', ') || 'None'}
Top products (last 7d): ${topProducts.map(p => `${p.name}: ${p.count} sold, £${p.revenue.toFixed(2)}`).join('; ')}
Total products: ${products.length} | Available: ${products.filter(p => p.availability).length}
Pending orders: ${orders.filter(o => o.status === 'pending').length}`;

    // ── Call OpenAI ──────────────────────────────────────────
    const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_API_KEY}` },
      body: JSON.stringify({
        model:      'gpt-4o-mini',
        messages:   [{ role: 'system', content: systemPrompt }, { role: 'user', content: userMsg }],
        max_tokens: 600,
        response_format: { type: 'json_object' },
      }),
    });

    if (!aiRes.ok) throw new Error(`OpenAI error: ${aiRes.status}`);
    const aiData = await aiRes.json();
    const insights = JSON.parse(aiData.choices[0].message.content);

    const payload = {
      insights,
      metrics: {
        today_orders:   todayOrders.length,
        today_sales:    todaySales,
        week_orders:    orders.length,
        week_revenue:   totalRevenue,
        low_stock:      lowStock,
        top_products:   topProducts,
        pending_orders: orders.filter(o => o.status === 'pending').length,
      },
      generated_at: new Date().toISOString(),
    };

    // ── Store in cache ───────────────────────────────────────
    const expiresAt = new Date(Date.now() + CACHE_TTL_MINS * 60 * 1000).toISOString();
    await supabase.from('ai_insights_cache').insert({ insight_type: 'get-insights', payload, expires_at: expiresAt });

    console.log('[get-insights] Fresh data generated');
    return new Response(JSON.stringify(payload), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-Cache': 'MISS' },
    });

  } catch (err) {
    console.error('[get-insights] Error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
