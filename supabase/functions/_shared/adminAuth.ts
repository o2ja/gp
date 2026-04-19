// supabase/functions/_shared/adminAuth.ts
// Import this in every admin Edge Function to verify the caller is a valid admin

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

export async function verifyAdminToken(req: Request): Promise<{ admin: any | null; error: string | null }> {
  const auth = req.headers.get('Authorization');
  if (!auth || !auth.startsWith('Bearer ')) {
    return { admin: null, error: 'Missing authorization header' };
  }

  const token = auth.replace('Bearer ', '').trim();
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  const { data: session, error } = await supabase
    .from('admin_sessions')
    .select('admin_id, expires_at, admin_users(id, email, name, role)')
    .eq('token', token)
    .gt('expires_at', new Date().toISOString())
    .single();

  if (error || !session) {
    return { admin: null, error: 'Invalid or expired session' };
  }

  return { admin: session.admin_users, error: null };
}

export const cors = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

export function getSupabase() {
  return createClient(SUPABASE_URL, SUPABASE_KEY);
}
