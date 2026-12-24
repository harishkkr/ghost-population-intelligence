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

async function fetchJson(path) {
  const target = apiUrl(path);
  let res;
  try {
    res = await fetch(target);
  } catch {
    throw new Error(
      `Backend offline or unreachable (${API_ORIGIN || 'http://127.0.0.1:8000'}). Start FastAPI and refresh.`
    );
  }

  if (!res.ok) {
    const text = await res.text();
    if (res.status === 401 || res.status === 403) {
      throw new Error(`Authentication required for ${path} (HTTP ${res.status}).`);
    }
    if ((res.status === 500 || res.status === 502 || res.status === 504) && !text.trim().startsWith('{')) {
      throw new Error(
        `Backend offline or proxy error on ${path} (HTTP ${res.status}). Ensure FastAPI is running on port 8000.`
      );
    }
    throw new Error(`API ${path} error (HTTP ${res.status}): ${text || res.statusText}`);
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
