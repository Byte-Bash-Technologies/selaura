import React, { useState } from 'react';
import { PanelLeft } from 'lucide-react';

interface MobileHeaderProps {
  isOpen: boolean;
  setIsOpen: (val: boolean) => void;
  isDesktop: boolean;
}

export default function MobileHeader({ isOpen, setIsOpen, isDesktop }: MobileHeaderProps) {
  if (isDesktop) return null;

  return (
    <header style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      height: '64px',
      zIndex: 101, // Above sidebar (100) and overlay
      display: 'flex',
      alignItems: 'center',
      padding: '0 16px',
      boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
      backgroundColor: 'var(--border-color)',
      borderBottom: '1px solid var(--border-color)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <button 
          onClick={() => setIsOpen(!isOpen)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%', maxWidth: '32px',
            height: '32px',
            borderRadius: '8px',
            border: 'none',
            background: 'transparent',
            color: 'var(--brand-primary)',
            cursor: 'pointer',
            padding: 0,
            marginLeft: '-4px'
          }}
        >
          <PanelLeft size={24} />
        </button>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <img 
            src="/selaura-logo-full.png" 
            alt="Selaura" 
            style={{ height: '28px', objectFit: 'contain' }} 
          />
          <span style={{ fontWeight: 800, fontSize: '1.25rem', letterSpacing: '-0.02em', color: 'var(--brand-primary)' }}>
            Selaura
          </span>
        </div>
      </div>
    </header>
  );
}
