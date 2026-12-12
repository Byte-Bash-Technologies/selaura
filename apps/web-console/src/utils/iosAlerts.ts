import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

interface AlertProps {
  title?: string;
  message: string;
  type: 'alert' | 'confirm' | 'prompt' | 'datetime';
  defaultValue?: string;
  onClose: (result: any) => void;
}

const IOSAlertModal: React.FC<AlertProps> = ({ title = 'Selaura', message, type, defaultValue = '', onClose }) => {
  const [inputVal, setInputVal] = useState(defaultValue);



  const handleClose = (result: any) => {
    setTimeout(() => onClose(result), 200);
  };

  const styles = {
    overlay: {
      position: 'fixed' as const, top: 0, left: 0, width: '100%', height: '100%',
      backgroundColor: 'rgba(0, 0, 0, 0.4)',
      backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', justifyContent: 'center', alignItems: 'center',
      zIndex: 999999, padding: '20px',
    },
    sheet: {
      width: '100%', maxWidth: '300px', backgroundColor: 'var(--ios-alert-bg)',
      borderRadius: '16px', overflow: 'hidden' as const, display: 'flex', flexDirection: 'column' as const,
      boxShadow: '0 20px 40px rgba(0,0,0,0.2)', textAlign: 'center' as const,
    },
    body: { padding: '24px 20px', display: 'flex', flexDirection: 'column' as const, gap: '8px' },
    title: { margin: 0, fontSize: '1.1rem', fontWeight: 600, color: 'var(--brand-primary)' },
    msg: { margin: 0, fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: 1.4, whiteSpace: 'pre-wrap' as const },
    input: {
      marginTop: '12px', padding: '10px 12px', borderRadius: '8px',
      border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)',
      color: 'var(--text-primary)', fontSize: '0.95rem', outline: 'none',
      width: '100%', boxSizing: 'border-box' as const,
    },
    divider: { borderTop: '1px solid var(--border-color)', display: 'flex' },
    cancelBtn: {
      flex: 1, background: 'transparent', border: 'none', borderRight: '1px solid var(--border-color)',
      padding: '16px', fontSize: '1.1rem', color: 'var(--text-secondary)', cursor: 'pointer', outline: 'none',
    },
    okBtn: {
      flex: 1, background: 'transparent', border: 'none', padding: '16px',
      fontSize: '1.1rem', fontWeight: 600, color: 'var(--brand-primary)', cursor: 'pointer', outline: 'none',
    },
  };

  return React.createElement('div', { style: styles.overlay },
    React.createElement('div', { className: 'glass', style: styles.sheet },
      React.createElement('div', { style: styles.body },
        React.createElement('h3', { style: styles.title }, title),
        React.createElement('p', { style: styles.msg }, message),
        (type === 'prompt' || type === 'datetime')
          ? React.createElement('input', {
              type: type === 'datetime' ? 'datetime-local' : 'text',
              value: inputVal,
              onChange: (e: React.ChangeEvent<HTMLInputElement>) => setInputVal(e.target.value),
              autoFocus: true,
              style: styles.input,
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key === 'Enter') handleClose(inputVal);
                if (e.key === 'Escape') handleClose(null);
              },
            })
          : null,
      ),
      React.createElement('div', { style: styles.divider },
        (type === 'confirm' || type === 'prompt' || type === 'datetime')
          ? React.createElement('button', {
              onClick: () => handleClose(type === 'prompt' || type === 'datetime' ? null : false),
              style: styles.cancelBtn,
            }, 'Cancel')
          : null,
        React.createElement('button', {
          onClick: () => handleClose(type === 'prompt' || type === 'datetime' ? inputVal : true),
          style: styles.okBtn,
        }, 'OK'),
      ),
    ),
  );
};

const showIOSModal = (type: AlertProps['type'], message: string, defaultValue?: string): Promise<any> => {
  return new Promise((resolve) => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const handleClose = (result: any) => {
      resolve(result);
      setTimeout(() => { root.unmount(); container.remove(); }, 300);
    };

    root.render(React.createElement(IOSAlertModal, { type, message, defaultValue, onClose: handleClose }));
  });
};

export const iosAlert = (message: string) => showIOSModal('alert', message);
export const iosConfirm = (message: string): Promise<boolean> => showIOSModal('confirm', message);
export const iosPrompt = (message: string, defaultValue?: string): Promise<string | null> => showIOSModal('prompt', message, defaultValue);
export const iosPromptDateTime = (message: string, defaultValue?: string): Promise<string | null> => {
  let formattedDefault = '';
  if (defaultValue) {
    const date = new Date(defaultValue);
    if (!isNaN(date.getTime())) {
      const pad = (num: number) => String(num).padStart(2, '0');
      formattedDefault = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }
  }
  return showIOSModal('datetime', message, formattedDefault);
};
