// supabase/functions/recommend-products/index.js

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
      .eq('insight_type', 'recommend-products')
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
    const [{ data: orders }, { data: products }] = await Promise.all([
      supabase.from('orders').select('items, total, created_at').gte('created_at', d30),
      supabase.from('products').select('id, name, category, price, availability'),
    ]);

    const salesMap = {};
    for (const order of orders || []) {
      for (const item of (order.items || [])) {
        const k = item.name || 'Unknown';
        if (!salesMap[k]) salesMap[k] = { name: k, qty: 0, revenue: 0 };
        salesMap[k].qty     += item.qty || 1;
        salesMap[k].revenue += (item.priceNum || 0) * (item.qty || 1);
      }
    }

    const systemPrompt = `You are a product strategy advisor for Faculty Coffee. 
Return ONLY a JSON object:
{
  "upsell": [{ "product_name": "...", "reason": "...", "suggested_pairing": "..." }],
  "discount": [{ "product_name": "...", "suggested_discount": 15, "reason": "...", "urgency": "high|medium|low" }],
  "promote_now": { "product_name": "...", "channel": "...", "message": "..." },
  "summary": "2-sentence strategy summary"
}`;

    const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_API_KEY}` },
      body: JSON.stringify({
        model:           'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Sales data (30d): ${JSON.stringify(Object.values(salesMap))}\nAll products: ${JSON.stringify(products?.map(p => ({ name: p.name, category: p.category, price: p.price })))}` },
        ],
        max_tokens:      600,
        response_format: { type: 'json_object' },
      }),
    });

    const aiData        = await aiRes.json();
    const recommendations = JSON.parse(aiData.choices[0].message.content);
    const payload       = { recommendations, generated_at: new Date().toISOString() };

    const expiresAt = new Date(Date.now() + 45 * 60 * 1000).toISOString();
    await supabase.from('ai_insights_cache').insert({
      insight_type: 'recommend-products',
      payload,
      expires_at: expiresAt,
    });

    return new Response(JSON.stringify(payload), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err) {
    console.error('[recommend-products] Error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: corsHeaders,
    });
  }
});
