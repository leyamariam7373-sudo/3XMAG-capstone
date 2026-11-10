import React from 'react';
import { PortalMockStateProvider } from '../context/PortalMockStateContext';
import { CategoryProvider } from '../context/CategoryContext';
import AdminPortal from './admin/AdminPortal';
import ClientPortal from './client/ClientPortal';
import PortalErrorBoundary from './PortalErrorBoundary';

export default function PortalContainer({ mode, onNavigateHome }) {
  return (
    <PortalErrorBoundary>
      <CategoryProvider>
        <PortalMockStateProvider>
          {mode === 'admin' ? (
            <AdminPortal onNavigateHome={onNavigateHome} />
          ) : (
            <ClientPortal onNavigateHome={onNavigateHome} />
          )}
        </PortalMockStateProvider>
      </CategoryProvider>
    </PortalErrorBoundary>
  );
}
