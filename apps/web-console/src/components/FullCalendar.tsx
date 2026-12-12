import { useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  format, 
  isSameMonth, 
  isSameDay, 
  isToday,
  addMonths,
  subMonths
} from 'date-fns';
import { ChevronLeft, ChevronRight, X, AlarmClock, CalendarDays } from 'lucide-react';

interface FullCalendarProps {
  events: any[];
  deadlines: any[];
  onClose: () => void;
  onEventClick?: (item: any) => void;
}

export default function FullCalendar({ events, deadlines, onClose, onEventClick }: FullCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  // Prevent background scrolling when modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  const days = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);
    return eachDayOfInterval({ start: startDate, end: endDate });
  }, [currentDate]);

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const getDayItems = (day: Date) => {
    const dayEvents = events.filter(e => isSameDay(new Date(e.date), day)).map(e => ({ ...e, isDeadline: false }));
    const dayDeadlines = deadlines.filter(d => isSameDay(new Date(d.date || d.due_date || d.scheduled_at), day)).map(d => ({ ...d, isDeadline: true }));
    return [...dayEvents, ...dayDeadlines];
  };

  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));


  const content = (
    <div 
      className="full-calendar-overlay"
      style={{
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <style>{`
        .full-calendar-modal {
          background: var(--bg-primary);
          border-radius: 16px;
          width: 100%;
          max-width: 900px;
          height: auto;
          max-height: 90vh;
          display: flex;
          flex-direction: column;
          box-shadow: var(--shadow-lg);
          overflow: hidden;
        }
        @media (max-width: 600px) {
          .full-calendar-modal {
            max-width: 100%;
          }
        }
      `}</style>
      <div 
        className="full-calendar-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ 
          padding: '16px 20px', 
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--bg-secondary)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text-primary)' }}>
              {format(currentDate, 'MMMM yyyy')}
            </h2>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button 
                onClick={prevMonth}
                style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '6px', cursor: 'pointer', color: 'var(--text-primary)' }}
              >
                <ChevronLeft size={18} />
              </button>
              <button 
                onClick={nextMonth}
                style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '6px', cursor: 'pointer', color: 'var(--text-primary)' }}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <button 
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
          >
            <X size={24} />
          </button>
        </div>

        {/* Calendar Grid */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(7, 1fr)', 
            gap: '4px', 
            textAlign: 'center', 
            marginBottom: '12px' 
          }}>
            {weekDays.map(day => (
              <div key={day} style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                {day}
              </div>
            ))}
          </div>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(7, 1fr)', 
            gap: '6px',
          }}>
            {days.map((day, idx) => {
              const items = getDayItems(day);
              const isCurrentMonth = isSameMonth(day, currentDate);
              const isCurrentDay = isToday(day);
              
              const hasDeadline = items.some(item => item.isDeadline);
              const hasEvent = items.length > 0 && !hasDeadline;

              const isSelected = selectedDate && isSameDay(day, selectedDate);

              return (
                <div 
                  key={idx} 
                  onClick={() => setSelectedDate(day)}
                  style={{
                    aspectRatio: '1',
                    opacity: isCurrentMonth ? 1 : 0.4,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ 
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '100%', maxWidth: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: hasDeadline ? 'var(--error)' : hasEvent ? 'var(--brand-primary)' : isCurrentDay ? 'var(--bg-tertiary)' : 'transparent',
                    color: (hasDeadline || hasEvent) ? '#fff' : isCurrentDay ? 'var(--brand-primary)' : 'var(--text-primary)',
                    fontSize: '0.9rem', 
                    fontWeight: (isCurrentDay || hasDeadline || hasEvent) ? 600 : 400,
                    boxShadow: isSelected ? '0 0 0 2px var(--bg-primary), 0 0 0 4px var(--brand-primary)' : 'none',
                  }}>
                    {format(day, 'd')}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Date Events */}
          {selectedDate && (
            <div style={{ marginTop: '24px', borderTop: '1px solid var(--border-color)', paddingTop: '20px' }}>
              <h3 style={{ fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: '16px' }}>
                Events for {format(selectedDate, 'MMMM d, yyyy')}
              </h3>
              {getDayItems(selectedDate).length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '20px 0' }}>
                  No events on this date.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {getDayItems(selectedDate).map((item: any, i: number) => {
                    const isDeadlineOrReminder = item.isDeadline || item.type === 'REMINDER';
                    return (
                      <div 
                        key={i} 
                        onClick={() => {
                          if (onEventClick) {
                            onEventClick(item);
                            onClose();
                          }
                        }}
                        style={{ 
                          padding: '14px 16px', 
                          borderRadius: '12px', 
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-primary)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                          boxShadow: 'var(--shadow-sm)',
                          position: 'relative',
                          paddingRight: '40px',
                          cursor: onEventClick ? 'pointer' : 'default',
                          transition: onEventClick ? 'transform 0.2s ease, box-shadow 0.2s ease' : 'none'
                        }}
                        className={onEventClick ? 'hover-scale' : ''}
                      >
                        <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-secondary)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                          {item.type || (item.isDeadline ? 'DEADLINE' : 'EVENT')}
                        </span>
                        <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 500 }}>
                          {item.title || item.type}
                        </strong>
                        {(item.course_name || item.courseId) && (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            Course: {item.course_name || item.courseId}
                          </span>
                        )}
                        
                        {isDeadlineOrReminder ? (
                          <AlarmClock size={18} color="var(--error)" style={{ position: 'absolute', top: '14px', right: '16px', opacity: 0.8 }} />
                        ) : (
                          <CalendarDays size={18} color="var(--brand-primary)" style={{ position: 'absolute', top: '14px', right: '16px', opacity: 0.8 }} />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
