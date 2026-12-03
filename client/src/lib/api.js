import axios from 'axios';

// Same-origin in production; Vite proxies /api to the Express server in development.
const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

export default api;
