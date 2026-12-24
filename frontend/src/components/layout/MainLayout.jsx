import React, { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import GlobalHeader from './GlobalHeader';
import ResponsiveMobileMenu from './ResponsiveMobileMenu';
import GlobalFooter from './GlobalFooter';
import SearchModal from '../ui/SearchModal';
import Breadcrumbs from '../ui/Breadcrumbs';
import EcologicalScene from '../EcologicalScene';
import SiteInspectorDrawer from '../SiteInspectorDrawer';
import RouteErrorBoundary from '../ui/RouteErrorBoundary';
import { useEcologicalData } from '../../context/EcologicalDataContext';
import { WEBGL_ACTIVE_ROUTES } from '../../routes/routeConfig';

export default function MainLayout() {
  const { pathname } = useLocation();
  const { selectedSiteId, setSelectedSiteId, reducedMotion } = useEcologicalData();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const scrollProgressRef = useRef(0);

  const isWebGLRoute = WEBGL_ACTIVE_ROUTES.has(pathname);

  // Reset scroll position and progress on route navigation
  useEffect(() => {
    scrollProgressRef.current = 0;
    window.scrollTo(0, 0);
    setMobileMenuOpen(false);
  }, [pathname]);

  return (
    <div className="gpi-shell">
      {/* Mount the WebGL 3D forest, wildlife & camera-trap scene ONLY on / and /observatory */}
      {isWebGLRoute && (
        <div className="webgl-backdrop">
          <EcologicalScene
            scrollProgressRef={scrollProgressRef}
            reducedMotion={reducedMotion}
          />
        </div>
      )}

      <GlobalHeader
        onOpenSearch={() => setSearchOpen(true)}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
      />

      <ResponsiveMobileMenu
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
      />

      <div className="gpi-main-wrap">
        <Breadcrumbs />
        <RouteErrorBoundary>
          <Outlet context={{ scrollProgressRef }} />
        </RouteErrorBoundary>
        <GlobalFooter />
      </div>

      <SiteInspectorDrawer
        siteId={selectedSiteId}
        onClose={() => setSelectedSiteId(null)}
      />
    </div>
  );
}
