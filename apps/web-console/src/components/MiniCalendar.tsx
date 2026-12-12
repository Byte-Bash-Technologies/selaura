import { useMemo } from 'react';
import { 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  format, 
  isSameMonth, 
  isSameDay, 
  isToday
} from 'date-fns';

interface MiniCalendarProps {
  events: any[];
  deadlines: any[];
  onClick: () => void;
}

export default function MiniCalendar({ events, deadlines, onClick }: MiniCalendarProps) {
  const currentDate = new Date();
  
  const days = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);
    return eachDayOfInterval({ start: startDate, end: endDate });
  }, [currentDate]);

  const weekDays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  // Helper to check if a day has any events or deadlines
  const getDayIndicators = (day: Date) => {
    const hasEvent = events.some(e => isSameDay(new Date(e.date), day));
    const hasDeadline = deadlines.some(d => isSameDay(new Date(d.date || d.due_date || d.scheduled_at), day));
    
    return { hasEvent, hasDeadline };
  };

  return (
    <div 
      className="card mini-calendar"
      onClick={onClick}
      style={{ 
        padding: '20px', 
        borderRadius: '16px', 
        border: '1px solid var(--border-color)', 
        background: 'var(--bg-secondary)', 
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        boxShadow: 'var(--shadow-sm)',
        width: '100%'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = 'var(--shadow-md)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'none';
        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
          {format(currentDate, 'MMMM yyyy')}
        </h3>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', background: 'var(--bg-tertiary)', padding: '4px 8px', borderRadius: '12px' }}>
          Expand
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', textAlign: 'center', marginBottom: '8px' }}>
        {weekDays.map(day => (
          <div key={day} style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            {day}
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
        {days.map((day, idx) => {
          const indicators = getDayIndicators(day);
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isCurrentDay = isToday(day);

          return (
            <div 
              key={idx} 
              style={{
                aspectRatio: '1',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '8px',
                background: isCurrentDay ? 'var(--brand-primary)' : 'transparent',
                color: isCurrentDay 
                  ? '#fff' 
                  : isCurrentMonth ? 'var(--text-primary)' : 'var(--text-muted)',
                fontWeight: isCurrentDay ? 600 : 400,
                fontSize: '0.85rem',
                position: 'relative'
              }}
            >
              <span>{format(day, 'd')}</span>
              
              {/* Indicators container */}
              <div style={{ display: 'flex', gap: '2px', position: 'absolute', bottom: '4px' }}>
                {indicators.hasEvent && (
                  <div style={{ 
                    width: '100%', maxWidth: '4px', height: '4px', borderRadius: '50%', 
                    background: isCurrentDay ? 'rgba(255,255,255,0.8)' : 'var(--brand-primary)' 
                  }} />
                )}
                {indicators.hasDeadline && (
                  <div style={{ 
                    width: '100%', maxWidth: '4px', height: '4px', borderRadius: '50%', 
                    background: isCurrentDay ? 'rgba(255,255,255,1)' : 'var(--error)' 
                  }} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
