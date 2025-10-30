import React, { useState } from 'react';
import { API_BASE } from '../config';

const Login = () => {
  const [id, setId] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const api = (path) => (API_BASE ? `${API_BASE}${path}` : path);

  const attemptLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!id.trim() || !pin.trim()) {
      setError('Please enter both ID and PIN.');
      return;
    }
    setLoading(true);
    
    try {
      const res = await fetch(api('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee_id: id.trim(), password: pin.trim() })
      });
      const data = await res.json();
      
      if (res.ok) {
        setSuccess('Login successful! Redirecting...');
        setError('');
        // Store user info in localStorage
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('isAuthenticated', 'true');
        // Force page reload to update authentication state
        setTimeout(() => {
          window.location.reload();
        }, 200);
      } else {
        setError(data.message || 'Invalid credentials');
        setSuccess('');
      }
    } catch (err) {
      setError('Network error. Please try again.');
      setSuccess('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card" role="main" aria-labelledby="loginTitle">
        <h2 id="loginTitle">Admin / Client Login</h2>
        <p className="lead">Enter your ID and PIN to access the dashboard.</p>

        <form id="loginForm" autoComplete="off" onSubmit={attemptLogin}>
          <label htmlFor="id">Your ID</label>
          <input
            id="id"
            name="id"
            type="text"
            placeholder="e.g., admin or client"
            autoComplete="off"
            value={id}
            onChange={(e) => setId(e.target.value)}
            required
          />

          <label htmlFor="pin">Your PIN</label>
          <input
            id="pin"
            name="pin"
            type="password"
            placeholder="e.g., 1234"
            autoComplete="off"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            required
          />

          <button id="loginBtn" className="btn" type="submit" aria-live="polite" disabled={loading}>
            <span id="btnText">
              {loading ? (
                <span className="btn-loading"><span className="loader" aria-hidden="true" /></span>
              ) : (
                'Login'
              )}
            </span>
          </button>
        </form>

        {error && <div id="errorMsg" className="error" role="alert">{error}</div>}
        {success && <div id="successMsg" className="success">{success}</div>}
      </div>
    </div>
  );
};

export default Login;


