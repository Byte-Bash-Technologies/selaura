import { useEffect, useState } from 'react';
import { uiStore } from '../../store';
import { createPortal } from 'react-dom';

export default function IOSAlert() {
  const { alert, hideAlert } = uiStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !alert.isOpen) return null;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 999999,
        padding: '20px',
        animation: 'fadeIn 0.2s ease-out'
      }}
    >
      <div
        className="glass"
        style={{
          width: '100%',
          maxWidth: '300px',
          backgroundColor: 'var(--bg-secondary)',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
          textAlign: 'center',
          animation: 'scaleIn 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
        }}
      >
        <div style={{ padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600, color: 'var(--brand-tertiary)' }}>Selaura</h3>
          <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            {alert.message}
          </p>
        </div>
        <div
          style={{
            borderTop: '1px solid var(--border-color)',
            display: 'flex'
          }}
        >
          <button
            onClick={hideAlert}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              padding: '16px',
              fontSize: '1.1rem',
              fontWeight: 500,
              color: 'var(--brand-primary)',
              cursor: 'pointer',
              outline: 'none',
              transition: 'background 0.2s'
            }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-hover)')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          >
            OK
          </button>
        </div>
      </div>
      <style>
        {`
          @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          @keyframes scaleIn {
            from { transform: scale(0.9); opacity: 0; }
            to { transform: scale(1); opacity: 1; }
          }
        `}
      </style>
    </div>,
    document.body
  );
}
