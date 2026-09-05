import axios from 'axios';

const baseURL = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:5000';

export const api = axios.create({ baseURL, withCredentials: true });
