import { useEffect, useState } from 'react';

type CountdownWidgetProps = {
  targetDate: string;
};

function formatRemaining(targetDate: string) {
  const diff = new Date(targetDate).getTime() - Date.now();
  if (diff <= 0) return 'Exam day';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  return `${days}d ${hours}h`;
}

export default function CountdownWidget({ targetDate }: CountdownWidgetProps) {
  const [remaining, setRemaining] = useState(() => formatRemaining(targetDate));

  useEffect(() => {
    const timer = window.setInterval(() => setRemaining(formatRemaining(targetDate)), 60_000);
    return () => window.clearInterval(timer);
  }, [targetDate]);

  return (
    <div className="card" style={{ padding: '20px', background: 'var(--brand-gradient)', color: 'white', border: 'none' }}>
      <div style={{ fontSize: '0.8rem', opacity: 0.85, marginBottom: '6px' }}>Countdown</div>
      <div style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.03em' }}>{remaining}</div>
      <div style={{ fontSize: '0.85rem', opacity: 0.9, marginTop: '6px' }}>{new Date(targetDate).toLocaleString()}</div>
    </div>
  );
}
