import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const EcologicalDataContext = createContext(null);

export function EcologicalDataProvider({ children }) {
  const [overview, setOverview] = useState(null);
  const [coefficients, setCoefficients] = useState(null);
  const [rankingData, setRankingData] = useState(null);
  const [budget, setBudget] = useState(40);
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingRank, setLoadingRank] = useState(false);
  const [selectedSiteId, setSelectedSiteId] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingOverview(true);
    Promise.all([api.getOverview(), api.getCoefficients()])
      .then(([ov, coef]) => {
        if (!cancelled) {
          setOverview(ov);
          setCoefficients(coef);
          setLoadingOverview(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setApiError(err.message);
          setLoadingOverview(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingRank(true);
    api
      .getRanking(budget, regionFilter)
      .then((res) => {
        if (!cancelled) {
          setRankingData(res);
          setLoadingRank(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setApiError(err.message);
          setLoadingRank(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [budget, regionFilter]);

  const value = {
    overview,
    coefficients,
    rankingData,
    budget,
    setBudget,
    regionFilter,
    setRegionFilter,
    loadingOverview,
    loadingRank,
    selectedSiteId,
    setSelectedSiteId,
    apiError,
    reducedMotion,
  };

  return (
    <EcologicalDataContext.Provider value={value}>
      {children}
    </EcologicalDataContext.Provider>
  );
}

export function useEcologicalData() {
  const ctx = useContext(EcologicalDataContext);
  if (!ctx) {
    throw new Error('useEcologicalData must be used inside EcologicalDataProvider');
  }
  return ctx;
}
