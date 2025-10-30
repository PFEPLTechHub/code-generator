import React, { useEffect, useMemo, useState } from 'react';
import { API_BASE } from '../config';

const DEFAULT_FILE_TYPES = [
  'Work Order',
  'Acceptance Letter',
  'Data Deletion Certificate',
  'Invoices'
];

const DocumentManagement = () => {
  const [projects, setProjects] = useState([]);
  const [docs, setDocs] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [uploadProject, setUploadProject] = useState('');
  const [uploadType, setUploadType] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [toast, setToast] = useState(null);
  const [customTypes, setCustomTypes] = useState([]);
  const [newType, setNewType] = useState('');

  const api = (p) => `${API_BASE}${p}`;
  const showToast = (type, message) => { setToast({ type, message }); setTimeout(() => setToast(null), 3500); };

  useEffect(() => { fetchProjects(); fetchDocs(); }, []);

  const fetchProjects = async () => {
    try {
      const res = await fetch(api('/api/projects'));
      const data = await res.json();
      setProjects(data);
    } catch (_) {}
  };

  const fetchDocs = async () => {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const res = await fetch(api(`/api/docs?${params.toString()}`));
    const data = await res.json();
    setDocs(Array.isArray(data) ? data : []);
  };

  const fileTypeOptions = useMemo(() => {
    // Merge defaults with custom, preserving order and uniqueness
    const set = new Set([...DEFAULT_FILE_TYPES, ...customTypes]);
    return Array.from(set);
  }, [customTypes]);

  const addNewType = () => {
    const t = (newType || '').trim();
    if (!t) { showToast('error', 'Enter a file type to add'); return; }
    if (DEFAULT_FILE_TYPES.includes(t) || customTypes.includes(t)) {
      showToast('error', 'This file type already exists');
      return;
    }
    setCustomTypes((prev) => [...prev, t]);
    setUploadType(t);
    setNewType('');
    showToast('success', 'File type added');
  };

  const onUpload = async () => {
    if (!uploadProject || !uploadType || !uploadFile) {
      showToast('error', 'Please select project, file type and document');
      return;
    }
    setIsUploading(true);
    const fd = new FormData();
    fd.append('projectCode', uploadProject);
    fd.append('fileType', uploadType);
    fd.append('document', uploadFile);
    try {
      const res = await fetch(api('/api/docs/upload'), { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok) {
        showToast('success', 'Document uploaded');
        setShowModal(false);
        setUploadFile(null); setUploadProject(''); setUploadType('');
        fetchDocs();
      } else {
        showToast('error', data.error || 'Upload failed');
      }
    } catch (_) {
      showToast('error', 'Network error');
    } finally { setIsUploading(false); }
  };

  return (
    <div>
      {/* Filters and Upload */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '12px' }}>
        <input type="date" className="form-control" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ width: 160 }} placeholder="Start date" />
        <input type="date" className="form-control" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ width: 160 }} placeholder="End date" />
        <button className="btn btn-secondary" onClick={fetchDocs}>Submit</button>
        <button className="btn btn-primary" onClick={()=>setShowModal(true)}>Upload New</button>
      </div>

      {/* Table */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', background: '#ffffff', border: '1px solid #e5e7eb' }}>
          <thead>
            <tr style={{ background: '#eef2ff', color: '#1e1e2d', textAlign: 'left' }}>
              <th style={{ padding: '10px', borderBottom: '1px solid #e5e7eb' }}>Person name</th>
              <th style={{ padding: '10px', borderBottom: '1px solid #e5e7eb' }}>Upload timestamp</th>
              <th style={{ padding: '10px', borderBottom: '1px solid #e5e7eb' }}>Document link</th>
              <th style={{ padding: '10px', borderBottom: '1px solid #e5e7eb' }}>Project</th>
              <th style={{ padding: '10px', borderBottom: '1px solid #e5e7eb' }}>File type</th>
            </tr>
          </thead>
          <tbody>
            {docs.map(row => (
              <tr key={row.id} style={{ background: '#f8fafc' }}>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid #e5e7eb' }}>{row.employee_name || row.employee_id || '—'}</td>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid #e5e7eb' }}>
                  {new Date(row.uploaded_at).toLocaleString('en-US', {
                    year: 'numeric', month: 'short', day: 'numeric',
                    hour: 'numeric', minute: '2-digit', hour12: true
                  })}
                </td>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid #e5e7eb' }}>
                  <a href={row.file_path.startsWith('/') ? row.file_path : `/${row.file_path}`} target="_blank" rel="noreferrer">Open</a>
                </td>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid #e5e7eb' }}>{row.project_code}</td>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid #e5e7eb' }}>{row.file_type}</td>
              </tr>
            ))}
            {docs.length === 0 && (
              <tr><td colSpan="5" style={{ padding: '12px', textAlign: 'center', color: '#64748b' }}>No documents found</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
          <div style={{ width: 520, background: '#ffffff', borderRadius: 16, border: '1px solid #e5e7eb', padding: 20, boxShadow: '0 25px 50px -12px rgba(0,0,0,.25)' }}>
            <h3 style={{ marginTop: 0, marginBottom: 6, color: '#0f172a' }}>Upload new document</h3>
            <p style={{ marginTop: 0, marginBottom: 16, color: '#64748b', fontSize: 13 }}>Select a project, choose or add a file type, and attach your file.</p>
            <div className="form-group" style={{ padding: 0 }}>
              <label>Choose project</label>
              <select className="form-control" value={uploadProject} onChange={(e)=>setUploadProject(e.target.value)} style={{ height: 42, borderRadius: 10 }}>
                {projects.map(p => <option key={p.id} value={p.project_code}>{p.project_name} ({p.project_code})</option>)}
              </select>
            </div>
            <div className="form-group" style={{ padding: 0 }}>
              <label>Choose file type</label>
              <select className="form-control" value={uploadType} onChange={(e)=>setUploadType(e.target.value)} style={{ height: 42, borderRadius: 10 }}>
                <option value="" disabled>Select file type</option>
                {fileTypeOptions.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Add new file type"
                  value={newType}
                  onChange={(e)=>setNewType(e.target.value)}
                />
                <button type="button" className="btn btn-secondary" onClick={addNewType} disabled={!newType.trim()}>Add</button>
              </div>
            </div>
            <div className="form-group" style={{ padding: 0 }}>
              <label>Upload document</label>
              <input type="file" className="form-control" onChange={(e)=>setUploadFile(e.target.files[0])} style={{ padding: 10, borderRadius: 10 }} />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
              <button className="btn btn-secondary" onClick={()=>setShowModal(false)} style={{ borderRadius: 10 }}>Cancel</button>
              <button className="btn btn-success" onClick={onUpload} disabled={isUploading || !uploadProject || !uploadType || !uploadFile} style={{ borderRadius: 10, minWidth: 110 }}>
                {isUploading ? 'Uploading…' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast-container">
          <div className={`toast ${toast.type}`}>
            <span className="icon" aria-hidden>ℹ</span>
            <div className="message">{toast.message}</div>
            <button className="close" onClick={()=>setToast(null)}>×</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentManagement;
