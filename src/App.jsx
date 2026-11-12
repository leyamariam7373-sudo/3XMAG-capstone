
import React, { useContext } from 'react';
import { AppContext } from './context/AppContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import About from './pages/About';
import ClientPage from './pages/ClientPage';
import Methods from './pages/Methods';
import Procedures from './pages/Procedures';
import Contact from './pages/Contact';
import AdminInquiries from './pages/AdminInquiries';
import ProjectFiles from './components/ProjectFiles';
import './App.css';

export default function App() {
  const { currentRoute } = useContext(AppContext);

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
      case 'client-collab':
        return <ClientPage />;
      case 'methods':
      case 'method-uav-mag':
      case 'method-lidar':
      case 'method-radiometrics':
        return <Methods />;
      case 'contact':
        return <Contact />;
      case 'admin-inquiries':
        return <AdminInquiries />;
      case 'project-files':
        return <ProjectFiles />;
      default:
        return <Home />;
    }
  };

  return (
    <div className="app-wrapper">
      <Navbar />
      <main className="main-content">
        {renderPage()}
      </main>
      <Footer />
    </div>
  );
}
