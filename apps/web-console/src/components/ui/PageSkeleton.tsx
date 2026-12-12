import React from 'react';
import { Skeleton } from './Skeleton';

export default function PageSkeleton() {
  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px', width: '100%', padding: '10px 0' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <Skeleton width={300} height={36} />
        <Skeleton width={200} height={20} />
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
        {[1, 2, 3].map(i => (
          <div key={i} className="card stat-card" style={{ display: 'flex', gap: '16px', padding: '24px' }}>
            <Skeleton circle width={48} height={48} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', justifyContent: 'center' }}>
              <Skeleton width="60%" height={16} />
              <Skeleton width="40%" height={28} />
            </div>
          </div>
        ))}
      </div>

      <div className="card dash-main-col" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Skeleton width="40%" height={28} />
        <Skeleton width="100%" height={16} />
        <Skeleton width="90%" height={16} />
        <Skeleton width="100%" height={48} borderRadius={8} />
      </div>
    </div>
  );
}
