// src/admin/AdminContext.js
import { createContext, useContext } from 'react';
import { useAdminAuth } from './useAdminAuth';

const AdminContext = createContext(null);

export function AdminProvider({ children }) {
  const auth = useAdminAuth();
  return <AdminContext.Provider value={auth}>{children}</AdminContext.Provider>;
}

export function useAdminContext() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdminContext must be used within AdminProvider');
  return ctx;
}
