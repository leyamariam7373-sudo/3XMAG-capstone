import React from 'react';
import { PortalMockStateProvider } from '../context/PortalMockStateContext';
import { CategoryProvider } from '../context/CategoryContext';
import AdminGate from './admin/AdminGate';
import AdminPortal from './admin/AdminPortal';
import PortalErrorBoundary from './PortalErrorBoundary';

export default function PortalContainer({ onNavigateHome }) {
  return (
    <PortalErrorBoundary>
      <AdminGate onNavigateHome={onNavigateHome}>
        {({ user, signOut }) => (
          <CategoryProvider>
            <PortalMockStateProvider>
              <AdminPortal onNavigateHome={onNavigateHome} userEmail={user.email} onSignOut={signOut} />
            </PortalMockStateProvider>
          </CategoryProvider>
        )}
      </AdminGate>
    </PortalErrorBoundary>
  );
}
