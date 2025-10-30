// API base resolution for frontend requests
// Priority: window.__API_BASE__ (runtime) > VITE_API_BASE (build-time) > '' (relative)
// Example for ngrok: set VITE_API_BASE="https://<your-id>.ngrok-free.app"
export const API_BASE =
  (typeof window !== 'undefined' && window.__API_BASE__) ||
  import.meta?.env?.VITE_API_BASE ||
  '';
