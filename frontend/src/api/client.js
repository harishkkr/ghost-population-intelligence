import { isSupabaseConfigured, supabase } from '../lib/supabase';

export const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');
export const API_BASE = API_ORIGIN ? `${API_ORIGIN}/api` : '/api';

export function apiUrl(path) {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${clean}`;
}

export function wsUrl(path) {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (API_ORIGIN) {
    const wsOrigin = API_ORIGIN.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    return `${wsOrigin}${clean}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${clean}`;
}

export async function getAuthHeaders() {
  if (!isSupabaseConfigured || !supabase) return {};
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function fetchJson(path) {
  const headers = await getAuthHeaders();
  const res = await fetch(apiUrl(path), { headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${path} failed (${res.status}): ${text}`);
  }
  return res.json();
}

export const api = {
  getHealth: () => fetchJson('/health'),
  getOverview: () => fetchJson('/overview'),
  getCoefficients: () => fetchJson('/coefficients'),
  getSites: (region = 'ALL') =>
    fetchJson(`/sites?region=${encodeURIComponent(region)}`),
  getRanking: (budget = 40, region = 'ALL') =>
    fetchJson(`/ranking?budget=${encodeURIComponent(budget)}&region=${encodeURIComponent(region)}`),
  getSiteDetail: (siteId) => fetchJson(`/sites/${encodeURIComponent(siteId)}`),
  getTrajectories: ({ region = 'ALL', status = 'ALL', limit = 120 } = {}) =>
    fetchJson(
      `/trajectories?region=${encodeURIComponent(region)}&status=${encodeURIComponent(status)}&limit=${limit}`
    ),
};
