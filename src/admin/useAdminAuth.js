// src/admin/useAdminAuth.js
import { useState, useEffect, useCallback } from 'react';
import supabase from '../components/supabaseClient'; // your existing anon client

export function useAdminAuth() {
  const [admin, setAdmin]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  // ── Resolve Supabase Auth session → admin row ──────────────
  async function resolveAdmin(authUser) {
    if (!authUser) { setAdmin(null); return; }

    const { data, error: dbError } = await supabase
      .from('admin_users')
      .select('id, email, name, role')
      .eq('auth_id', authUser.id)
      .maybeSingle();

    if (dbError || !data) {
      // Signed into Supabase Auth but not an admin — sign them out
      await supabase.auth.signOut();
      setAdmin(null);
      setError('You do not have admin access.');
    } else {
      setAdmin(data);
    }
  }

  // ── On mount: restore existing session ────────────────────
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      await resolveAdmin(session?.user ?? null);
      setLoading(false);
    });

    // Keep in sync if session changes (tab focus, expiry, etc.)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        await resolveAdmin(session?.user ?? null);
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // ── Login ──────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    setError('');
    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.toLowerCase().trim(),
        password,
      });

      if (authError) throw new Error(authError.message);

      await resolveAdmin(data.user);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Logout ─────────────────────────────────────────────────
  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setAdmin(null);
  }, []);

  // ── Auth headers for Edge Function calls ──────────────────
  const [accessToken, setAccessToken] = useState('');
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setAccessToken(session?.access_token ?? '');
    });
  }, [admin]);

  const authHeaders = accessToken
    ? { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }
    : {};

  return { admin, loading, error, login, logout, authHeaders, isAdmin: !!admin };
}
