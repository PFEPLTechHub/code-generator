import React, { useState, useEffect } from 'react';
import { API_BASE } from '../config';

const CodeGenerator = () => {
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [reason, setReason] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState(null); // { type, message }
  const [showRevoke, setShowRevoke] = useState(false);
  const [revoking, setRevoking] = useState(false);

  useEffect(() => { fetchProjects(); }, []);

  const api = (path) => `${API_BASE}${path}`;

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000); // keep visible longer
  };

  const Toast = () => {
    if (!toast) return null;
    const icon = toast.type === 'success' ? '✔' : toast.type === 'error' ? '⚠' : 'ℹ';
    return (
      <div className="toast-container" role="status" aria-live="polite">
        <div className={`toast ${toast.type}`}>
          <span className="icon" aria-hidden="true">{icon}</span>
          <div className="message">{toast.message}</div>
          <button className="close" aria-label="Dismiss" onClick={() => setToast(null)}>×</button>
        </div>
      </div>
    );
  };

  const fetchProjects = async () => {
    try {
      const response = await fetch(api('/api/projects'));
      const data = await response.json();
      setProjects(data);
    } catch (error) {
      setError('Failed to fetch projects');
      showToast('error', 'Failed to fetch projects');
    }
  };

  const handleGenerate = async () => {
    if (!selectedProject || !reason.trim()) {
      setError('Please select a project and enter a reason');
      showToast('error', 'Select a project and enter a reason');
      return;
    }
    setIsGenerating(true);
    setError('');
    setCopied(false);
    try {
      const response = await fetch(api('/api/generate-code'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectCode: selectedProject, reason: reason.trim() }),
      });
      const data = await response.json();
      if (response.ok) {
        setGeneratedCode(data.generatedCode);
        showToast('success', 'Code generated successfully');
      } else {
        const msg = data.error || 'Failed to generate code';
        setError(msg); showToast('error', msg);
      }
    } catch (error) {
      setError('Network error. Please try again.');
      showToast('error', 'Network error while generating code');
    } finally { setIsGenerating(false); }
  };

  const handleFileSelect = (event) => { const file = event.target.files[0]; setSelectedFile(file); };

  const handleUpload = async () => {
    if (!selectedFile || !generatedCode) {
      const msg = 'Please select a file and generate a code first';
      setError(msg); showToast('error', msg); return;
    }
    setIsUploading(true); setError('');
    const formData = new FormData(); formData.append('document', selectedFile); formData.append('generatedCode', generatedCode);
    try {
      const response = await fetch(api('/api/upload-document'), { method: 'POST', body: formData });
      const data = await response.json();
      if (response.ok) {
        showToast('success', 'Document uploaded');
        // Auto-reset the entire form after successful upload
        handleReset();
      } else { const msg = data.error || 'Failed to upload document'; setError(msg); showToast('error', msg); }
    } catch (error) { setError('Network error. Please try again.'); showToast('error', 'Network error while uploading'); }
    finally { setIsUploading(false); }
  };

  const handleReset = () => {
    setSelectedProject(''); setReason(''); setGeneratedCode(''); setSelectedFile(null);
    setError(''); setCopied(false);
    const fileInput = document.getElementById('file-input'); if (fileInput) fileInput.value = '';
  };

  const copyCode = async () => {
    if (!generatedCode) return;
    try { await navigator.clipboard.writeText(generatedCode); setCopied(true); showToast('success', 'Code copied'); setTimeout(() => setCopied(false), 1500); }
    catch { const msg = 'Unable to copy to clipboard'; setError(msg); showToast('error', msg); }
  };

  return (
    <div>
      {error && <div className="error">{error}</div>}

      <div className="form-row">
        <div className="col">
          <div className="form-group">
            <label htmlFor="project-select">Select Project</label>
            <select id="project-select" className="form-control" value={selectedProject} onChange={(e) => setSelectedProject(e.target.value)} disabled={isGenerating}>
              <option value="">Select…</option>
              {projects.map((project) => (
                <option key={project.id} value={project.project_code}>{project.project_name} ({project.project_code})</option>
              ))}
            </select>
          </div>
        </div>
        <div className="col">
          <div className="form-group">
            <label htmlFor="reason">Reason</label>
            <textarea id="reason" className="form-control" value={reason} onChange={(e) => setReason(e.target.value)} rows="2" disabled={isGenerating} />
          </div>
        </div>
      </div>

      <button className="btn btn-primary" onClick={handleGenerate} disabled={isGenerating || !selectedProject || !reason.trim()}>
        {isGenerating && <div className="loading"></div>}
        {isGenerating ? 'Generating…' : 'Generate Code'}
      </button>

      {generatedCode && (
        <div className="result-card">
          <div className="result-toolbar">
            <div className="result-code" style={{ flex: 1 }}>{generatedCode}</div>
            <button type="button" onClick={copyCode} className="copy-btn" title="Copy code" aria-label="Copy code">{copied ? 'Copied' : 'Copy'}</button>
          </div>

          <div className="upload-section">
            <input type="file" id="file-input" className="file-input" onChange={handleFileSelect} accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png" />
            <label htmlFor="file-input" className="file-label">📄 {selectedFile ? selectedFile.name : 'Choose Document to Upload'}</label>

            {selectedFile && (
              <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                <button className="btn btn-success" onClick={handleUpload} disabled={isUploading}>
                  {isUploading && <div className="loading"></div>}
                  {isUploading ? 'Uploading…' : 'Upload Document'}
                </button>
                <button className="btn btn-secondary" onClick={() => { setSelectedFile(null); const fileInput = document.getElementById('file-input'); if (fileInput) fileInput.value = ''; }}>
                  Cancel
                </button>
              </div>
            )}
            {!selectedFile && (
              <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                <button className="btn btn-secondary" onClick={() => setShowRevoke(true)}>
                  Revoke Code
                </button>
              </div>
            )}
          </div>

          {showRevoke && (
            <div className="modal-overlay" onClick={() => !revoking && setShowRevoke(false)}>
              <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Revoke code?</h3>
                  <button className="modal-close" onClick={() => !revoking && setShowRevoke(false)}>×</button>
                </div>
                <div className="modal-body">
                  <p style={{ marginTop: 0, color: '#374151' }}>
                    This will remove <code>{generatedCode}</code> from the database so it can be re-generated. This action cannot be undone.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
                    <button className="btn btn-secondary" onClick={() => setShowRevoke(false)} disabled={revoking}>Cancel</button>
                    <button className="btn btn-success" onClick={async () => {
                      if (!generatedCode) return;
                      setRevoking(true);
                      try {
                        const res = await fetch(api('/api/revoke-code'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code_value: generatedCode }) });
                        const data = await res.json();
                        if (res.ok) { showToast('success', 'Code revoked'); setShowRevoke(false); handleReset(); }
                        else { showToast('error', data.error || 'Failed to revoke'); }
                      } catch (_) { showToast('error', 'Network error while revoking'); }
                      finally { setRevoking(false); }
                    }} disabled={revoking}>
                      {revoking ? 'Revoking…' : 'Confirm Revoke'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <Toast />
    </div>
  );
};

export default CodeGenerator;
