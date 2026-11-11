import React, { useState } from 'react';
import AdminShell from './AdminShell';
import AdminDashboard from './AdminDashboard';
import InquiriesView from './InquiriesView';
import ProjectsView from './ProjectsView';
import MapManagementView from './MapManagementView';
import WebsiteContentView from './WebsiteContentView';
import ClientsView from './ClientsView';
import UsersRolesView from './UsersRolesView';
import AuditLogView from './AuditLogView';
import AnalyticsDashboard from '../../pages/admin/AnalyticsDashboard';

export default function AdminPortal({ onNavigateHome }) {
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [selectedProjectIdToOpen, setSelectedProjectIdToOpen] = useState(null);
  const [selectedInquiryIdToOpen, setSelectedInquiryIdToOpen] = useState(null);

  const handleNavigateToProject = (projectId) => {
    setSelectedProjectIdToOpen(projectId);
    setCurrentTab('projects');
  };

  const handleNavigateToInquiry = (inquiryId) => {
    setSelectedInquiryIdToOpen(inquiryId);
    setCurrentTab('inquiries');
  };

  const renderTabContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return <AdminDashboard onSelectTab={setCurrentTab} />;
      case 'analytics':
        return <AnalyticsDashboard />;
      case 'inquiries':
        return (
          <InquiriesView 
            onConvertSuccess={handleNavigateToProject}
            onNavigateToProject={handleNavigateToProject}
            initialInquiryIdForNotes={selectedInquiryIdToOpen}
            onClearInitialInquiry={() => setSelectedInquiryIdToOpen(null)}
          />
        );
      case 'projects':
        return (
          <ProjectsView 
            onNavigateToMap={() => setCurrentTab('map')}
            initialEditingProjectId={selectedProjectIdToOpen}
            onClearInitialEditingProject={() => setSelectedProjectIdToOpen(null)}
            onNavigateToInquiry={handleNavigateToInquiry}
          />
        );
      case 'map':
        return <MapManagementView />;
      case 'content':
        return <WebsiteContentView />;
      case 'clients':
        return <ClientsView />;
      case 'users':
        return <UsersRolesView />;
      case 'audit':
        return <AuditLogView />;
      default:
        return <AdminDashboard onSelectTab={setCurrentTab} />;
    }
  };

  return (
    <AdminShell 
      currentTab={currentTab} 
      onSelectTab={setCurrentTab} 
      onNavigateHome={onNavigateHome}
    >
      {renderTabContent()}
    </AdminShell>
  );
}

