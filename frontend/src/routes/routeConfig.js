export const PRIMARY_NAV_ROUTES = [
  { path: '/', label: 'Home' },
  { path: '/observatory', label: 'Observatory' },
  { path: '/command-center', label: 'Command Center' },
  { path: '/bias-engine', label: 'Bias Engine' },
  { path: '/psi-vs-p', label: 'ψ vs p' },
  { path: '/field-audit', label: 'Field Audit' },
  { path: '/research', label: 'Research' },
  { path: '/data-methodology', label: 'Methodology' },
  { path: '/about', label: 'About' },
  { path: '/contact', label: 'Contact' },
];

export const ALL_ROUTES_META = {
  '/': { title: 'Observatory Home', section: 'Experience' },
  '/observatory': { title: '3D Observatory', section: 'Experience' },
  '/command-center': { title: 'Command Center', section: 'Operations' },
  '/bias-engine': { title: 'Bias Engine', section: 'Intelligence' },
  '/psi-vs-p': { title: 'ψ vs p Analysis', section: 'Intelligence' },
  '/field-audit': { title: 'Field Audit Ranker', section: 'Intelligence' },
  '/research': { title: 'Research & Findings', section: 'Science' },
  '/data-methodology': { title: 'Data & Methodology', section: 'Science' },
  '/about': { title: 'About', section: 'Platform' },
  '/contact': { title: 'Contact', section: 'Platform' },
  '/privacy-policy': { title: 'Privacy Policy', section: 'Legal' },
  '/terms': { title: 'Terms of Use', section: 'Legal' },
};

// Routes where the WebGL 3D forest, wildlife & camera-trap scene is active
export const WEBGL_ACTIVE_ROUTES = new Set(['/', '/observatory']);
