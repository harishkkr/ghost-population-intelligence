export const PUBLIC_NAV_ROUTES = [
  { path: '/', label: 'Home' },
  { path: '/research', label: 'Research' },
  { path: '/data-methodology', label: 'Methodology' },
  { path: '/about', label: 'About' },
  { path: '/contact', label: 'Contact' },
];

export const AUTHENTICATED_NAV_ROUTES = [
  { path: '/command-center', label: 'Command Center' },
  { path: '/observatory', label: 'Observatory' },
  { path: '/live-monitoring', label: 'Live Monitoring' },
  { path: '/bias-engine', label: 'Bias Engine' },
  { path: '/psi-vs-p', label: 'ψ vs p' },
  { path: '/field-audit', label: 'Field Audit' },
];

export const PRIMARY_NAV_ROUTES = [
  ...PUBLIC_NAV_ROUTES,
  ...AUTHENTICATED_NAV_ROUTES,
];

export const ALL_ROUTES_META = {
  '/': { title: 'Observatory Home', section: 'Public' },
  '/research': { title: 'Research & Findings', section: 'Public' },
  '/data-methodology': { title: 'Data & Methodology', section: 'Public' },
  '/about': { title: 'About', section: 'Public' },
  '/contact': { title: 'Contact', section: 'Public' },
  '/command-center': { title: 'Command Center', section: 'Operations' },
  '/observatory': { title: '3D Observatory', section: 'Operations' },
  '/live-monitoring': { title: 'Live Wildlife Surveillance', section: 'Operations' },
  '/mobile-camera': { title: 'Mobile Camera Stream', section: 'Operations' },
  '/bias-engine': { title: 'Bias Engine', section: 'Intelligence' },
  '/psi-vs-p': { title: 'ψ vs p Analysis', section: 'Intelligence' },
  '/field-audit': { title: 'Field Audit Ranker', section: 'Intelligence' },
  '/privacy-policy': { title: 'Privacy Policy', section: 'Legal' },
  '/terms': { title: 'Terms of Use', section: 'Legal' },
  '/login': { title: 'Operator Login', section: 'Access' },
  '/signup': { title: 'Create Account', section: 'Access' },
  '/forgot-password': { title: 'Reset Password', section: 'Access' },
  '/reset-password': { title: 'Set New Password', section: 'Access' },
};

// Routes where the WebGL 3D forest, wildlife & camera-trap scene is active
export const WEBGL_ACTIVE_ROUTES = new Set(['/', '/observatory']);
