import React, { useEffect, useState } from 'react';
import { API_BASE } from '../config';

const AdminPanel = () => {
  const [activeView, setActiveView] = useState('emp');
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [message, setMessage] = useState({ text: '', type: '' });

  const api = (path) => `${API_BASE}${path}`;
  const showMessage = (text, type) => { setMessage({ text, type }); setTimeout(() => setMessage({ text: '', type: '' }), 3000); };

  useEffect(() => {
    fetchEmployees();
    fetchProjects();
  }, []);

  const fetchEmployees = async () => {
    try {
      const res = await fetch(api('/api/employees'));
      const data = await res.json();
      setEmployees(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch employees:', error);
    }
  };

  const fetchProjects = async () => {
    try {
      const res = await fetch(api('/api/projects'));
      const data = await res.json();
      setProjects(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch projects:', error);
    }
  };

  const handleEmployeeSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const name = formData.get('name').trim();
    const id = formData.get('id').trim();
    const password = formData.get('password');

    if (!name || !id || !password) {
      showMessage('Fill all fields.', 'err');
      return;
    }

    try {
      const res = await fetch(api('/api/employees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, id, password })
      });
      const data = await res.json();
      
      if (res.ok) {
        showMessage(data.message || 'Employee added successfully', 'ok');
        fetchEmployees();
        e.target.reset();
      } else {
        showMessage(data.message || 'Failed to add employee', 'err');
      }
    } catch (error) {
      showMessage('Network error', 'err');
    }
  };

  const handleProjectSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const name = formData.get('name').trim();
    const code = formData.get('code').trim();

    if (!name || !code) {
      showMessage('Fill all fields.', 'err');
      return;
    }

    try {
      const res = await fetch(api('/api/projects'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, code })
      });
      const data = await res.json();
      
      if (res.ok) {
        showMessage(data.message || 'Project added successfully', 'ok');
        fetchProjects();
        e.target.reset();
      } else {
        showMessage(data.message || 'Failed to add project', 'err');
      }
    } catch (error) {
      showMessage('Network error', 'err');
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-wrap">
        <section className="admin-panel-card">
          <div className="admin-grid2">
            <button 
              className={`admin-bigbtn ${activeView === 'emp' ? 'active' : ''}`}
              onClick={() => setActiveView('emp')}
            >
              Employee
            </button>
            <button 
              className={`admin-bigbtn ${activeView === 'proj' ? 'active' : ''}`}
              onClick={() => setActiveView('proj')}
            >
              Project
            </button>
          </div>

          {activeView === 'emp' && (
            <div className="admin-view">
              <form onSubmit={handleEmployeeSubmit} className="admin-form" autoComplete="off">
                <div className="admin-fgrid">
                  <div>
                    <label>Full Name</label>
                    <input className="admin-inp" name="name" required placeholder="Enter name" autoComplete="off" />
                  </div>
                  <div>
                    <label>Employee ID</label>
                    <input className="admin-inp" name="id" required placeholder="Enter ID" autoComplete="off" inputMode="text" />
                  </div>
                  <div>
                    <label>Password</label>
                    <input className="admin-inp" name="password" type="password" required placeholder="••••••" autoComplete="new-password" />
                  </div>
                </div>
                <div className="admin-actions">
                  <span className={`admin-msg ${message.type}`}>{message.text}</span>
                  <button className="admin-btn" type="submit">Add Employee</button>
                </div>
              </form>
              <div className="admin-tablewrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Employee UID</th>
                      <th>Employee Name</th>
                      <th>Employee ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map(emp => (
                      <tr key={emp.employee_details_uid}>
                        <td>{emp.employee_details_uid}</td>
                        <td>{emp.employee_name}</td>
                        <td>{emp.employee_id}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeView === 'proj' && (
            <div className="admin-view">
              <form onSubmit={handleProjectSubmit} className="admin-form" autoComplete="off">
                <div className="admin-fgrid2">
                  <div>
                    <label>Project Name</label>
                    <input className="admin-inp" name="name" required placeholder="Project Name" autoComplete="off" />
                  </div>
                  <div>
                    <label>Project Code</label>
                    <input className="admin-inp" name="code" required placeholder="VDR01" autoComplete="off" />
                  </div>
                </div>
                <div className="admin-actions">
                  <span className={`admin-msg ${message.type}`}>{message.text}</span>
                  <button className="admin-btn" type="submit">Add Project</button>
                </div>
              </form>
              <div className="admin-tablewrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Project Name</th>
                      <th>Project Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projects.map(proj => (
                      <tr key={proj.id}>
                        <td>{proj.project_name}</td>
                        <td>{proj.project_code}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default AdminPanel;
