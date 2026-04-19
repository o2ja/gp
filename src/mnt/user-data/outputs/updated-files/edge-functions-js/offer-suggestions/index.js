// supabase/functions/offer-suggestions/index.js

import { serve }        from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
const SUPABASE_URL   = Deno.env.get('SUPABASE_URL');
const SUPABASE_KEY   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

    const { data: cached } = await supabase
      .from('ai_insights_cache')
      .select('payload')
      .eq('insight_type', 'offer-suggestions')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (cached) {
      return new Response(JSON.stringify(cached.payload), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const d30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const today = new Date().toISOString().split('T')[0];

    const [{ data: inventory }, { data: products }, { data: orders }, { data: activeOffers }] = await Promise.all([
      supabase.from('inventory').select('item_name, quantity, min_threshold, unit'),
      supabase.from('products').select('id, name, category, price, availability'),
      supabase.from('orders').select('items').gte('created_at', d30),
      supabase.from('offers').select('product_id, discount_percent').eq('active', true).gte('end_date', today),
    ]);

    // Build sales velocity map
    const salesMap = {};
    for (const order of orders || []) {
      for (const item of (order.items || [])) {
        const k = item.name || 'Unknown';
        salesMap[k] = (salesMap[k] || 0) + (item.qty || 1);
      }
    }

    const systemPrompt = `You are a pricing and promotions strategist for Faculty Coffee.
Suggest smart offers based on inventory, sales, and current promotions.
Return ONLY a JSON object:
{
  "suggestions": [
    {
      "product_name": "...",
      "discount_percent": 15,
      "duration_days": 3,
      "reason": "...",
      "expected_impact": "...",
      "urgency": "high|medium|low"
    }
  ],
  "flash_deal": { "product_name": "...", "discount_percent": 20, "best_time": "14:00-16:00", "reason": "..." },
  "summary": "2-sentence offer strategy summary"
}`;

    const dayOfWeek = new Date().toLocaleDateString('en-GB', { weekday: 'long' });

    const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_API_KEY}` },
      body: JSON.stringify({
        model:           'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: `Today: ${today} (${dayOfWeek})\nInventory: ${JSON.stringify(inventory)}\nProducts: ${JSON.stringify(products?.map(p => p.name))}\nSales velocity (30d): ${JSON.stringify(salesMap)}\nActive offers: ${activeOffers?.length || 0}` },
        ],
        max_tokens:      600,
        response_format: { type: 'json_object' },
      }),
    });

    const aiData  = await aiRes.json();
    const offerData = JSON.parse(aiData.choices[0].message.content);
    const payload = { offers: offerData, generated_at: new Date().toISOString() };

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    await supabase.from('ai_insights_cache').insert({
      insight_type: 'offer-suggestions',
      payload,
      expires_at: expiresAt,
    });

    return new Response(JSON.stringify(payload), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err) {
    console.error('[offer-suggestions] Error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: corsHeaders,
    });
  }
});
