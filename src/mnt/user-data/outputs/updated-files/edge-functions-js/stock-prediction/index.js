// supabase/functions/stock-prediction/index.js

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
      .eq('insight_type', 'stock-prediction')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (cached) {
      return new Response(JSON.stringify(cached.payload), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const d7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const [{ data: inventory }, { data: orders }] = await Promise.all([
      supabase.from('inventory').select('*'),
      supabase.from('orders').select('items, created_at').gte('created_at', d7),
    ]);

    // Calculate weekly usage velocity per item name
    const weeklyItemUsage = {};
    for (const order of orders || []) {
      for (const item of (order.items || [])) {
        const k = item.name || 'Unknown';
        weeklyItemUsage[k] = (weeklyItemUsage[k] || 0) + (item.qty || 1);
      }
    }

    const systemPrompt = `You are a stock management advisor for Faculty Coffee.
Analyse current inventory vs usage velocity and return ONLY a JSON object:
{
  "alerts": [
    { "item": "...", "current_qty": 5, "unit": "kg", "days_remaining": 2, "urgency": "critical|warning|ok", "action": "Order X more units" }
  ],
  "reorder_list": [{ "item": "...", "amount_to_order": "...", "supplier_note": "..." }],
  "critical_count": 2,
  "summary": "1-sentence summary of stock health"
}
critical = runs out within 1 day. warning = runs out within 3 days.`;

    const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_API_KEY}` },
      body: JSON.stringify({
        model:           'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Current inventory: ${JSON.stringify(inventory)}\nWeekly usage: ${JSON.stringify(weeklyItemUsage)}\nToday: ${new Date().toISOString().split('T')[0]}` },
        ],
        max_tokens:      600,
        response_format: { type: 'json_object' },
      }),
    });

    const aiData    = await aiRes.json();
    const prediction = JSON.parse(aiData.choices[0].message.content);
    const payload   = { prediction, inventory, generated_at: new Date().toISOString() };

    const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
    await supabase.from('ai_insights_cache').insert({
      insight_type: 'stock-prediction',
      payload,
      expires_at: expiresAt,
    });

    return new Response(JSON.stringify(payload), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err) {
    console.error('[stock-prediction] Error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: corsHeaders,
    });
  }
});
