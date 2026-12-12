import React from 'react';

export const Skeleton: React.FC<{
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  className?: string;
  circle?: boolean;
}> = ({ width = '100%', height = '20px', borderRadius = '8px', className = '', circle }) => (
  <>
    <style>{`
      @keyframes skeleton-pulse-local {
        0% { background-color: rgba(226, 232, 240, 1); }
        50% { background-color: rgba(203, 213, 225, 0.4); }
        100% { background-color: rgba(226, 232, 240, 1); }
      }
      .skeleton-loader-local {
        animation: skeleton-pulse-local 1.5s ease-in-out infinite;
        display: inline-block;
        background-color: rgba(226, 232, 240, 1);
      }
    `}</style>
    <div 
      className={`skeleton-loader-local ${className}`}
      style={{ 
        width, 
        height, 
        borderRadius: circle ? '50%' : borderRadius 
      }} 
    />
  </>
);
