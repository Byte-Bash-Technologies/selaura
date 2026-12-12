import React from 'react';
import { Skeleton } from './Skeleton';

export default function ListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%' }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card" style={{ padding: '20px', display: 'flex', gap: '16px', alignItems: 'center' }}>
          <Skeleton circle width={48} height={48} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <Skeleton width="40%" height={20} />
            <Skeleton width="70%" height={14} />
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Skeleton width={80} height={32} borderRadius={6} />
            <Skeleton width={80} height={32} borderRadius={6} />
          </div>
        </div>
      ))}
    </div>
  );
}
