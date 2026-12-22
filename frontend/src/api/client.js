const API_BASE = '/api';

async function fetchJson(path) {
  const res = await fetch(`${API_BASE}${path}`);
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
