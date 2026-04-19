// supabase/functions/admin-login/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import bcrypt from 'https://esm.sh/bcryptjs@2.4.3';
 
const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
 
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
 
serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
 
  // ── 1. Parse body ──────────────────────────────────────────
  let email, password;
  try {
    const body = await req.json();
    email    = (body.email    ?? '').toString().toLowerCase().trim();
    password = (body.password ?? '').toString();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }
 
  if (!email || !password) return json({ error: 'Email and password are required' }, 400);
 
  // ── 2. Build service-role Supabase client ──────────────────
  const supabaseUrl    = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing env vars: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    return json({ error: 'Server misconfiguration' }, 500);
  }
 
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });
 
  // ── 3. Fetch admin by email ────────────────────────────────
  const { data: admin, error: dbError } = await supabase
    .from('admin_users')
    .select('id, email, name, role, password_hash')
    .eq('email', email)
    .maybeSingle();
 
  if (dbError) {
    console.error('DB fetch error:', JSON.stringify(dbError));
    return json({ error: 'Database error' }, 500);
  }
 
  if (!admin) {
    console.log('No admin found for email:', email);
    return json({ error: 'Invalid email or password' }, 401);
  }
 
  // ── 4. Compare password ────────────────────────────────────
  let passwordMatch = false;
  try {
    passwordMatch = await bcrypt.compare(password, admin.password_hash);
  } catch (bcryptErr) {
    console.error('bcrypt.compare error:', bcryptErr);
    return json({ error: 'Password check failed' }, 500);
  }
 
  if (!passwordMatch) {
    console.log('Password mismatch for:', email);
    return json({ error: 'Invalid email or password' }, 401);
  }
 
  // ── 5. Create session ──────────────────────────────────────
  const token      = crypto.randomUUID() + crypto.randomUUID();
  const expires_at = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
 
  const { error: sessionError } = await supabase
    .from('admin_sessions')
    .insert({ admin_id: admin.id, token, expires_at });
 
  if (sessionError) {
    console.error('Session insert error:', JSON.stringify(sessionError));
    return json({ error: 'Could not create session' }, 500);
  }
 
  // ── 6. Update last_login (fire and forget) ─────────────────
  supabase
    .from('admin_users')
    .update({ last_login: new Date().toISOString() })
    .eq('id', admin.id)
    .then(({ error }) => { if (error) console.warn('last_login update failed:', error); });
 
  // ── 7. Return success ──────────────────────────────────────
  console.log('Login success for:', email);
  return json({
    admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
    token,
    expires_at,
  });
});
 