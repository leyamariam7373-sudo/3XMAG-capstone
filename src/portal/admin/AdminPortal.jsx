import React, { useState } from 'react';
import AdminShell from './AdminShell';
import AdminDashboard from './AdminDashboard';
import MapManagementView from './MapManagementView';
import WebsiteContentView from './WebsiteContentView';

export default function AdminPortal({ onNavigateHome, userEmail, onSignOut }) {
  const [currentTab, setCurrentTab] = useState('dashboard');
  // Set by the dashboard "Add Map Pin" launcher; MapManagementView opens its new-entry form once.
  const [startNewPin, setStartNewPin] = useState(false);
  // Set by the dashboard's "Open" on a waiting change; the content editor goes to that box once.
  const [openKey, setOpenKey] = useState(null);
  // Set by the dashboard's "Open" on a draft project; the project manager opens that project once.
  const [openProject, setOpenProject] = useState(null);

  const handleAddMapPin = () => {
    setStartNewPin(true);
    setCurrentTab('map');
  };

  const renderTabContent = () => {
    switch (currentTab) {
      case 'map':
        return <MapManagementView userEmail={userEmail} startNewPin={startNewPin} onClearStartNewPin={() => setStartNewPin(false)} openProject={openProject} onOpenedProject={() => setOpenProject(null)} />;
      case 'content':
        return <WebsiteContentView openKey={openKey} onOpened={() => setOpenKey(null)} />;
      case 'dashboard':
      default:
        return <AdminDashboard onSelectTab={setCurrentTab} onAddMapPin={handleAddMapPin} onOpenChange={(key) => { setOpenKey(key); setCurrentTab('content'); }} onOpenProject={(id) => { setOpenProject(id); setCurrentTab('map'); }} />;
    }
  };

  return (
    <AdminShell currentTab={currentTab} onSelectTab={setCurrentTab} onNavigateHome={onNavigateHome} userEmail={userEmail} onSignOut={onSignOut}>
      {renderTabContent()}
    </AdminShell>
  );
}
