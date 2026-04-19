// src/admin/AdminRoute.js
// Wraps any admin page – redirects to /admin/login if not authenticated

import { Navigate, useLocation } from 'react-router-dom';
import { useAdminContext } from './AdminContext';

export default function AdminRoute({ children }) {
  const { admin, loading } = useAdminContext();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: '#0f1117', color: '#c9a96e',
        fontFamily: 'system-ui, sans-serif', fontSize: '1.1rem', gap: '12px',
      }}>
        <span style={{ fontSize: '1.4rem' }}>☕</span>
        Verifying admin access…
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return children;
}
