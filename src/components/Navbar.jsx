import React from 'react';

const links = [
  { href: '#/code', key: '/code', label: 'Code Generation' },
  { href: '#/unknown', key: '/unknown', label: 'Document Management' },
  { href: '#/history', key: '/history', label: 'History' },
  { href: '#/summary', key: '/summary', label: 'Project Summary' },
  { href: '#/admin', key: '/admin', label: 'Admin Panel' },
];

const Navbar = ({ activeRoute, user, onLogout }) => {
  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('isAuthenticated');
    onLogout();
    window.location.hash = '#/login';
  };

  return (
    <nav className="navbar navbar--indigo" role="navigation" aria-label="Primary">
      <div className="nav-inner nav-inner--centered">
        <div className="nav-left">
          <a href="#/code" aria-label="Home" className="brand-logo-link">
            <img src="/logo2.png" alt="PFEPL Logo" className="brand-logo" />
          </a>
        </div>
        <div className="nav-center">
          <a href="#/code" className="brand-title" aria-label="Home">
            <span className="brand-stack">
              <span className="brand-title-main">PFEPL Code Generator</span>
              <span className="brand-title-sub">Project code management</span>
            </span>
          </a>
        </div>
        <ul className="nav-right" role="menubar">
          {links.map((l) => (
            <li key={l.key} role="none">
              <a
                role="menuitem"
                className={`nav-item ${activeRoute === l.key ? 'active' : ''}`}
                href={l.href}
                aria-current={activeRoute === l.key ? 'page' : undefined}
              >
                {l.label}
              </a>
            </li>
          ))}
          {user && (
            <li role="none" className="user-section">
              <span className="user-name">Welcome, {user.name}</span>
              <button className="logout-btn" onClick={handleLogout}>
                Logout
              </button>
            </li>
          )}
        </ul>
      </div>
    </nav>
  );
};

export default Navbar;
