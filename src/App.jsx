import React, { useEffect, useState } from 'react';
import CodeGenerator from './components/CodeGenerator';
import Navbar from './components/Navbar';
import DocumentManagement from './pages/DocumentManagement';
import History from './pages/History';
import ProjectSummary from './pages/ProjectSummary';
import AdminPanel from './pages/AdminPanel';
import Login from './pages/Login';

function App() {
  const [route, setRoute] = useState(window.location.hash.replace('#', '') || '/code');
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    // Check authentication on app load
    const storedUser = localStorage.getItem('user');
    const storedAuth = localStorage.getItem('isAuthenticated');
    
    if (storedUser && storedAuth === 'true') {
      setUser(JSON.parse(storedUser));
      setIsAuthenticated(true);
    } else {
      setIsAuthenticated(false);
      setUser(null);
    }

    const onHashChange = () => setRoute(window.location.hash.replace('#', '') || '/code');
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleLogout = () => {
    setUser(null);
    setIsAuthenticated(false);
  };

  const renderRoute = () => {
    // If not authenticated and not on login page, redirect to login
    if (!isAuthenticated && route !== '/login') {
      return <Login />;
    }

    // If authenticated and on login page, redirect to main app
    if (isAuthenticated && route === '/login') {
      window.location.hash = '#/code';
      return null;
    }

    switch (route) {
      case '/code':
        return (
          <div className="content">
            <div className="card">
              <CodeGenerator />
            </div>
          </div>
        );
      case '/unknown':
        return <div className="content"><DocumentManagement /></div>;
      case '/history':
        return <History />;
      case '/summary':
        return <ProjectSummary />;
      case '/admin':
        return <AdminPanel />;
      case '/login':
        return <Login />;
      default:
        return <div className="content"><div className="card" style={{textAlign:'center'}}>Page (coming soon)</div></div>;
    }
  };

  return (
    <div className="container">
      {isAuthenticated && <Navbar activeRoute={route} user={user} onLogout={handleLogout} />}
      {renderRoute()}
    </div>
  );
}

export default App;
