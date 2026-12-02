import React, { useContext, useEffect } from 'react';
import { AppContext } from './context/AppContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Seo from './components/Seo';
import Analytics from './components/Analytics';
import Home from './pages/Home';
import About from './pages/About';
import ClientPage from './pages/ClientPage';
import Methods from './pages/Methods';
import Procedures from './pages/Procedures';
import Contact from './pages/Contact';
import CaseStudies from './pages/CaseStudies';
import PortalContainer from './portal/PortalContainer';
import './App.css';

const ROUTE_PATHS = {
  home: '/',
  about: '/about',
  procedures: '/procedures',
  methods: '/methods',
  'method-uav-mag': '/methods/uav-aeromagnetics',
  'method-lidar': '/methods/complementary',
  'method-radiometrics': '/methods/research',
  'client-mining': '/industries/mining-critical-minerals',
  'client-defense': '/industries/defense-government',
  'client-env': '/industries/environmental-infrastructure',
  contact: '/contact',
  'case-studies': '/case-studies',
  admin: '/admin',
};

export default function App() {
  const { currentRoute, navigateTo, caseSlug, isPreview } = useContext(AppContext);
  const pathname = currentRoute === 'case-studies' && caseSlug
    ? `/case-studies/${encodeURIComponent(caseSlug)}`
    : ROUTE_PATHS[currentRoute] || '/';

  useEffect(() => {
    const url = `${pathname}${window.location.search}`;
    window.history.replaceState({}, '', url);
  }, [pathname]);

  // Clean isolation: render the admin console directly without the public navbar/footer
  if (currentRoute === 'admin') {
    return <PortalContainer onNavigateHome={() => navigateTo('home')} />;
  }

  const renderPage = () => {
    switch (currentRoute) {
      case 'home':
        return <Home />;
      case 'about':
        return <About />;
      case 'procedures':
        return <Procedures />;
      case 'client-mining':
      case 'client-defense':
      case 'client-env':
        return <ClientPage />;
      case 'methods':
      case 'method-uav-mag':
      case 'method-lidar':
      case 'method-radiometrics':
        return <Methods />;
      case 'contact':
        return <Contact />;
      case 'case-studies':
        return <CaseStudies />;
      default:
        return <Home />;
    }
  };

  return (
    <>
      <Seo route={currentRoute} pathname={pathname} />
      {/* visitor analytics (HubSpot): only after the visitor accepts, never in the admin preview */}
      <Analytics pathname={pathname} disabled={isPreview} />
      <div className="app-wrapper">
        <Navbar />
        <main className="main-content">
          {renderPage()}
        </main>
        <Footer />
      </div>
    </>
  );
}
