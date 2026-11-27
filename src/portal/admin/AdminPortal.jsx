import React, { useState } from 'react';
import AdminShell from './AdminShell';
import AdminDashboard from './AdminDashboard';
import MapManagementView from './MapManagementView';
import WebsiteContentView from './WebsiteContentView';
import CaseStudiesView from './CaseStudiesView';

export default function AdminPortal({ onNavigateHome, userEmail, onSignOut }) {
  const [currentTab, setCurrentTab] = useState('dashboard');
  // Set by the dashboard "Add Map Pin" launcher; MapManagementView opens its new-entry form once.
  const [startNewPin, setStartNewPin] = useState(false);

  const handleAddMapPin = () => {
    setStartNewPin(true);
    setCurrentTab('map');
  };

  const renderTabContent = () => {
    switch (currentTab) {
      case 'map':
        return <MapManagementView startNewPin={startNewPin} onClearStartNewPin={() => setStartNewPin(false)} />;
      case 'cases':
        return <CaseStudiesView />;
      case 'content':
        return <WebsiteContentView />;
      case 'dashboard':
      default:
        return <AdminDashboard onSelectTab={setCurrentTab} onAddMapPin={handleAddMapPin} />;
    }
  };

  return (
    <AdminShell currentTab={currentTab} onSelectTab={setCurrentTab} onNavigateHome={onNavigateHome} userEmail={userEmail} onSignOut={onSignOut}>
      {renderTabContent()}
    </AdminShell>
  );
}
