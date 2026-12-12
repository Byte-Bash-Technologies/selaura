import React, { useState, useEffect, useCallback } from 'react';
import api from '../api';
import InstitutionOverview from '../components/institution/InstitutionOverview';
import PageSkeleton from '../components/ui/PageSkeleton';
import { cacheGetWithAge, cacheSet, cacheDelete, CACHE_KEYS, TTL } from '../utils/cache';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

export default function InstitutionDash() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [timeFilter, setTimeFilter] = useState('All Time');

  const loadData = useCallback(async (filter: string, invalidateCache = false) => {
    const key = CACHE_KEYS.dashboardStats(filter);

    if (invalidateCache) cacheDelete(key);

    const cached = cacheGetWithAge<any>(key, TTL.dashboardStats);

    if (cached) {
      // Serve stale/fresh data instantly — no blank skeleton
      setStats(cached.data);
      setLoading(false);

      if (!cached.stale) return; // fresh — no need to refetch
      // stale — silently revalidate in background
    }

    try {
      if (!cached) setLoading(true);
      const res = await api.get('/institution/dashboard', { params: { timeFilter: filter } });
      setStats(res.data);
      cacheSet(key, res.data);
    } catch (err) {
      console.error('Failed to load institution data', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(timeFilter);
  }, [timeFilter, loadData]);

  // When any mutation fires 'dashboard-invalidate', clear cache and reload
  useEffect(() => {
    const handler = () => {
      const key = CACHE_KEYS.dashboardStats(timeFilter);
      cacheDelete(key);
      loadData(timeFilter, true);
    };
    window.addEventListener('dashboard-invalidate', handler);
    return () => window.removeEventListener('dashboard-invalidate', handler);
  }, [timeFilter, loadData]);

  if (loading && !stats) return showSkeleton ? <PageSkeleton /> : null;

  return (
    <div style={{ width: '100%' }}>
      <InstitutionOverview stats={stats ?? {}} load={() => loadData(timeFilter, true)} timeFilter={timeFilter} setTimeFilter={setTimeFilter} />
    </div>
  );
}