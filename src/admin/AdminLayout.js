// src/admin/AdminLayout.js
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAdminContext } from './AdminContext';
import styles from './AdminLayout.module.css';

const NAV = [
  { path: '/admin/dashboard',  icon: '📊', label: 'Dashboard'  },
  { path: '/admin/orders',     icon: '🧾', label: 'Orders'     },
  { path: '/admin/products',   icon: '☕', label: 'Products'   },
  { path: '/admin/inventory',  icon: '📦', label: 'Inventory'  },
  { path: '/admin/analytics',  icon: '📈', label: 'Analytics'  },
  { path: '/admin/offers',     icon: '🏷️', label: 'Offers'     },
  { path: '/admin/ai',         icon: '🤖', label: 'AI Assistant'},
];

export default function AdminLayout() {
  const { admin, logout } = useAdminContext();
  const navigate          = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleLogout() {
    logout();
    navigate('/admin/login', { replace: true });
  }

  return (
    <div className={styles.shell}>
      {/* ── Sidebar ── */}
      <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''} ${mobileOpen ? styles.mobileOpen : ''}`}>
        <div className={styles.sideTop}>
          <div className={styles.sideLogoWrap}>
            <span className={styles.sideLogoIcon}>☕</span>
            {!collapsed && <span className={styles.sideBrand}>Faculty Admin</span>}
          </div>
          <button
            className={styles.collapseBtn}
            onClick={() => setCollapsed(v => !v)}
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? '›' : '‹'}
          </button>
        </div>

        <nav className={styles.nav}>
          {NAV.map(({ path, icon, label }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                `${styles.navItem} ${isActive ? styles.navActive : ''}`
              }
              onClick={() => setMobileOpen(false)}
              title={collapsed ? label : undefined}
            >
              <span className={styles.navIcon}>{icon}</span>
              {!collapsed && <span className={styles.navLabel}>{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className={styles.sideBottom}>
          <button className={styles.logoutBtn} onClick={handleLogout} title="Logout">
            <span>🚪</span>
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className={styles.overlay} onClick={() => setMobileOpen(false)} />
      )}

      {/* ── Main area ── */}
      <div className={`${styles.main} ${collapsed ? styles.mainExpanded : ''}`}>
        {/* Top bar */}
        <header className={styles.topbar}>
          <button
            className={styles.menuBtn}
            onClick={() => setMobileOpen(v => !v)}
            aria-label="Open menu"
          >
            ☰
          </button>
          <div className={styles.topRight}>
            <span className={styles.adminChip}>
              <span className={styles.roleIcon}>
                {admin?.role === 'super_admin' ? '⭐' : '👤'}
              </span>
              {admin?.name || admin?.email}
            </span>
            <button className={styles.topLogout} onClick={handleLogout}>
              Sign out
            </button>
          </div>
        </header>

        {/* Page content */}
        <div className={styles.content}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
