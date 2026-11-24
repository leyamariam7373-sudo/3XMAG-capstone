import React, { useEffect, useState } from 'react';
import { getCurrentUser, onAuthChange, signOut } from '../../lib/auth';
import AdminLogin from './AdminLogin';
import '../portalStyles.css';

/**
 * Renders `children({ user, signOut })` only for a signed-in admin; otherwise the login screen.
 * Admin data providers live inside `children`, so nothing is fetched before sign-in.
 *
 * This is a UI gate. The real protection is the database: writes to website tables are
 * only allowed for the `authenticated` role (20261124_admin_auth_rls.sql).
 */
export default function AdminGate({ onNavigateHome, children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => {
    let active = true;
    getCurrentUser().then((u) => { if (active) setUser(u); });
    const unsubscribe = onAuthChange((u) => { if (active) setUser(u); });
    return () => { active = false; unsubscribe(); };
  }, []);

  if (user === undefined) {
    return (
      <div className="portal-root" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <span style={{ fontSize: '0.85rem', color: '#71717A' }}>Checking session…</span>
      </div>
    );
  }
  if (!user) return <AdminLogin onNavigateHome={onNavigateHome} />;
  return children({ user, signOut });
}
