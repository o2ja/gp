// src/admin/AdminLogin.js
import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAdminContext } from './AdminContext';
import styles from './AdminLogin.module.css';

export default function AdminLogin() {
  const { login, loading, error } = useAdminContext();
  const navigate  = useNavigate();
  const location  = useLocation();
  const from      = location.state?.from?.pathname || '/admin/dashboard';

  const [form, setForm]     = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await login(form.email.trim(), form.password);
    if (ok) navigate(from, { replace: true });
  }

  return (
    <div className={styles.page}>
      {/* Background coffee rings decoration */}
      <div className={styles.ring1} />
      <div className={styles.ring2} />
      <div className={styles.ring3} />

      <div className={styles.card}>
        {/* Logo */}
        <div className={styles.logoWrap}>
          <div className={styles.logoIcon}>☕</div>
          <h1 className={styles.brand}>Faculty Coffee</h1>
          <p className={styles.subtitle}>Admin Dashboard</p>
        </div>

        {/* Form */}
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label}>Email</label>
            <input
              type="email"
              className={styles.input}
              placeholder="admin@coffee.com"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              required
              autoFocus
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Password</label>
            <div className={styles.passWrap}>
              <input
                type={showPass ? 'text' : 'password'}
                className={styles.input}
                placeholder="••••••••"
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                required
              />
              <button
                type="button"
                className={styles.eyeBtn}
                onClick={() => setShowPass(v => !v)}
                tabIndex={-1}
              >
                {showPass ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {error && (
            <div className={styles.errorBox}>
              <span>⚠️</span> {error}
            </div>
          )}

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={loading}
          >
            {loading ? (
              <span className={styles.spinner} />
            ) : (
              <>Sign In <span className={styles.arrow}>→</span></>
            )}
          </button>
        </form>

        <p className={styles.hint}>
          This is a restricted area. Unauthorised access is prohibited.
        </p>
      </div>
    </div>
  );
}
