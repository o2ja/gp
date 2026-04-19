// supabase/functions/predict-sales/index.js

import { serve }        from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
const SUPABASE_URL   = Deno.env.get('SUPABASE_URL');
const SUPABASE_KEY   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const CACHE_TTL_MINS = 60;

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

    // Check cache
    const { data: cached } = await supabase
      .from('ai_insights_cache')
      .select('payload')
      .eq('insight_type', 'predict-sales')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (cached) {
      return new Response(JSON.stringify(cached.payload), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-Cache': 'HIT' },
      });
    }

    // Fetch last 30 days of orders
    const d30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: orders } = await supabase
      .from('orders')
      .select('total, created_at, status')
      .gte('created_at', d30)
      .neq('status', 'cancelled');

    // Aggregate by day
    const dayMap = {};
    for (const order of orders || []) {
      const day = order.created_at?.split('T')[0] || '';
      dayMap[day] = (dayMap[day] || 0) + (order.total || 0);
    }

    const historicalData = Object.entries(dayMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, revenue]) => ({ date, revenue: Number(revenue.toFixed(2)) }));

    const systemPrompt = `You are a sales forecasting model for Faculty Coffee, a specialty café in Birmingham UK.
Given historical daily revenue data, predict the next 7 days' revenue.
Return ONLY a JSON object with this structure:
{
  "predictions": [
    { "date": "YYYY-MM-DD", "predicted_revenue": 123.45, "confidence": "high|medium|low", "note": "brief reason" }
  ],
  "weekly_total": 456.78,
  "trend": "growing|stable|declining",
  "summary": "2-sentence plain-English forecast summary",
  "factors": ["factor1", "factor2"]
}`;

    const userMsg = `Historical daily revenue (last 30 days):
${JSON.stringify(historicalData, null, 2)}

Today's date: ${new Date().toISOString().split('T')[0]}
Predict next 7 days. Consider weekday/weekend patterns for a city-centre café.`;

    const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_API_KEY}` },
      body: JSON.stringify({
        model:           'gpt-4o-mini',
        messages:        [{ role: 'system', content: systemPrompt }, { role: 'user', content: userMsg }],
        max_tokens:      800,
        response_format: { type: 'json_object' },
      }),
    });

    if (!aiRes.ok) throw new Error(`OpenAI error: ${aiRes.status}`);
    const aiData   = await aiRes.json();
    const forecast = JSON.parse(aiData.choices[0].message.content);

    const payload = {
      forecast,
      historical:   historicalData,
      generated_at: new Date().toISOString(),
    };

    const expiresAt = new Date(Date.now() + CACHE_TTL_MINS * 60 * 1000).toISOString();
    await supabase.from('ai_insights_cache').insert({
      insight_type: 'predict-sales',
      payload,
      expires_at: expiresAt,
    });

    return new Response(JSON.stringify(payload), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-Cache': 'MISS' },
    });

  } catch (err) {
    console.error('[predict-sales] Error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
