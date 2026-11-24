import React, { useState } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { signInWithPassword, authAvailable } from '../../lib/auth';
import '../portalStyles.css';

export default function AdminLogin({ onNavigateHome }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const result = await signInWithPassword(email, password);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      setPassword('');
    }
    // On success the auth listener in AdminGate swaps this screen for the dashboard.
  };

  return (
    <div className="portal-root" style={{ justifyContent: 'center', alignItems: 'center', padding: '24px' }}>
      <div className="p-card" style={{ width: '100%', maxWidth: '380px', padding: '28px' }}>
        <div className="portal-brand-block" style={{ marginBottom: '18px' }}>
          <span className="portal-brand-badge">3XMAG</span>
          <span className="portal-brand-title">Website Admin</span>
        </div>

        <h1 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Lock size={16} /> Sign in
        </h1>
        <p style={{ fontSize: '0.8rem', color: '#71717A', margin: '0 0 18px' }}>
          Administrator access only.
        </p>

        {!authAvailable ? (
          <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '10px 12px', borderRadius: '8px', fontSize: '0.8rem' }}>
            Sign-in is unavailable because Supabase is not configured (check <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>).
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {error && (
              <div role="alert" style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '8px 12px', borderRadius: '8px', fontSize: '0.8rem' }}>
                {error}
              </div>
            )}
            <div>
              <label className="p-label" htmlFor="admin-email">Email</label>
              <input id="admin-email" className="p-input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="p-label" htmlFor="admin-password">Password</label>
              <input id="admin-password" className="p-input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <button type="submit" className="p-btn p-btn-primary" disabled={busy} style={{ width: '100%', justifyContent: 'center' }}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}

        <button type="button" onClick={onNavigateHome} className="p-btn p-btn-secondary p-btn-sm" style={{ marginTop: '16px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <ArrowLeft size={13} /> Back to website
        </button>
      </div>
    </div>
  );
}
