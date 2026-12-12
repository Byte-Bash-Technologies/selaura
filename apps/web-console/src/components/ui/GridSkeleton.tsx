import React from 'react';
import { Skeleton } from './Skeleton';

export default function GridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '24px', width: '100%' }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1 }}>
              <Skeleton width="80%" height={24} />
              <Skeleton width="40%" height={16} />
            </div>
            <Skeleton width={32} height={32} borderRadius={8} />
          </div>
          
          <div style={{ display: 'flex', gap: '12px', marginTop: '10px' }}>
            <Skeleton width={80} height={28} borderRadius={14} />
            <Skeleton width={100} height={28} borderRadius={14} />
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
            <Skeleton width={120} height={36} borderRadius={8} />
          </div>
        </div>
      ))}
    </div>
  );
}
