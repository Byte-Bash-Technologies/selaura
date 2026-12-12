import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Calendar, Clock, Bell, Megaphone, FileText, CalendarDays, AlarmClock, AlertCircle } from 'lucide-react';
import api from '../api';
import MiniCalendar from '../components/MiniCalendar';
import FullCalendar from '../components/FullCalendar';
import { authStore } from '../store';

export default function GeneralCalendar() {
  const { classId } = useParams();
  const navigate = useNavigate();
  const { user } = authStore();
  const role = user?.role;
  const [events, setEvents] = useState<any[]>([]);
  const [deadlines, setDeadlines] = useState<any>({ assignments: [], assessments: [] });
  const [isFullCalendarOpen, setIsFullCalendarOpen] = useState(false);
  const resolvedClassId = useMemo(() => classId ?? '', [classId]);

  useEffect(() => {
    const load = async () => {
      const [calendarRes, deadlinesRes] = await Promise.all([
        api.get(`/general/calendar/${resolvedClassId}`),
        api.get(`/general/calendar/${resolvedClassId}/deadlines?days=30`),
      ]);
      setEvents(calendarRes.data || []);
      setDeadlines(deadlinesRes.data || { assignments: [], assessments: [] });
    };
    if (resolvedClassId) load();
  }, [resolvedClassId]);

  const getEventStyles = (type: string) => {
    const themeColor = 'var(--brand-primary)';
    const badgeBg = 'var(--bg-tertiary)';
    switch (type) {
      case 'ASSIGNMENT':
        return {
          color: themeColor,
          badgeBg: badgeBg,
          label: 'DEADLINE',
          icon: FileText,
        };
      case 'ASSESSMENT':
        return {
          color: themeColor,
          badgeBg: badgeBg,
          label: 'EXAM',
          icon: Clock,
        };
      case 'REMINDER':
        return {
          color: themeColor,
          badgeBg: badgeBg,
          label: 'REMINDER',
          icon: Bell,
        };
      default:
        return {
          color: 'var(--text-secondary)',
          badgeBg: badgeBg,
          label: 'ANNOUNCEMENT',
          icon: Megaphone,
        };
    }
  };

  const getRemainingDaysText = (dateStr: string) => {
    const diff = new Date(dateStr).getTime() - new Date().getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (days < 0) return 'Overdue';
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    return `In ${days} days`;
  };

  const upcomingDeadlines = useMemo(() => {
    return [
      ...(deadlines.assignments || []).map((a: any) => ({ ...a, type: 'ASSIGNMENT', date: a.due_date })),
      ...(deadlines.assessments || []).map((a: any) => ({ ...a, type: 'ASSESSMENT', date: a.scheduled_at })),
    ].sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [deadlines]);

  const handleEventClick = (item: any) => {
    const id = item.source_id || item.original_id || item.assignment_id || item.assessment_id || item.id;
    if (!id) return;

    if (item.type === 'ASSIGNMENT') {
      if (role === 'teacher') {
         navigate(`/teacher/general/${resolvedClassId}/assignments/${id}`);
      } else {
         navigate(`/student/general/${resolvedClassId}/assignment/${id}`);
      }
    } else if (item.type === 'ASSESSMENT') {
      if (role === 'teacher') {
         navigate(`/teacher/general/${resolvedClassId}/assessments/${id}/analytics`);
      } else {
         navigate(`/student/general/${resolvedClassId}/assessment/${id}`);
      }
    } else {
      if (role === 'teacher') {
         navigate(`/teacher/general/${resolvedClassId}/stream?highlight=${id}`);
      } else {
         navigate(`/student/general/${resolvedClassId}/stream?highlight=${id}`);
      }
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'grid', gap: '24px' }}>
      <style>{`
        .calendar-layout-container {
          display: flex;
          flex-direction: column;
        }
        .mini-calendar-wrapper {
          display: none;
        }
        .mobile-calendar-fab {
          display: flex;
        }
        @media (min-width: 900px) {
          .calendar-layout-container {
            flex-direction: row;
          }
          .mini-calendar-wrapper {
            display: block;
          }
          .mobile-calendar-fab {
            display: none;
          }
        }
      `}</style>
      <header className="card" style={{ position: 'relative', padding: '24px', border: '1px solid var(--border-color)', borderRadius: '16px', background: 'var(--bg-secondary)', width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>Calendar</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: 0 }}>Timeline of assessments, assignments, and announcements.</p>
        </div>
        <button 
          className="mobile-calendar-fab"
          onClick={() => setIsFullCalendarOpen(true)}
          style={{
            position: 'absolute',
            top: '24px',
            right: '24px',
            background: 'transparent',
            color: 'var(--brand-primary)',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
          }}
          title="Open Calendar"
        >
          <CalendarDays size={24} />
        </button>
      </header>

      <div className="calendar-layout-container" style={{ gap: '24px', width: '100%' }}>
        
        {/* Left column: Upcoming Deadlines & All Events */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '24px', minWidth: 0 }}>
        <section className="card" style={{ padding: '24px', borderRadius: '16px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calendar size={18} style={{ color: 'var(--brand-primary)' }} /> Upcoming Deadlines (30 Days)
          </h3>
          <div style={{ display: 'grid', gap: '12px' }}>
            {upcomingDeadlines.length ? upcomingDeadlines.map((item: any) => {
              const styles = getEventStyles(item.type);
              const Icon = styles.icon;
              return (
                <div 
                  key={item.id} 
                  onClick={() => handleEventClick(item)}
                  style={{ 
                    padding: '14px 16px', 
                    borderRadius: '12px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    boxShadow: 'var(--shadow-sm)',
                    position: 'relative',
                    cursor: 'pointer',
                    transition: 'transform 0.2s ease, box-shadow 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', paddingRight: '24px' }}>
                    <div style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      width: '100%', maxWidth: '36px', 
                      height: '36px', 
                      borderRadius: '10px', 
                      backgroundColor: styles.badgeBg, 
                      color: styles.color,
                      flexShrink: 0
                    }}>
                      <Icon size={18} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 500 }}>{item.title}</strong>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {new Date(item.date).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                  <div style={{ flexShrink: 0, marginRight: '24px' }}>
                    <span style={{ 
                      fontSize: '0.72rem', 
                      fontWeight: 600, 
                      padding: '4px 10px', 
                      borderRadius: '12px', 
                      backgroundColor: styles.badgeBg, 
                      color: 'var(--text-secondary)' 
                    }}>
                      {getRemainingDaysText(item.date)}
                    </span>
                  </div>
                  <AlertCircle 
                    size={16} 
                    style={{ 
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      color: 'var(--error)'
                    }} 
                  />
                </div>
              );
            }) : <span style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>No upcoming items.</span>}
          </div>
        </section>

        {/* All Events List */}
        <section className="card" style={{ padding: '24px', borderRadius: '16px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CalendarDays size={18} style={{ color: 'var(--brand-primary)' }} /> All Events
          </h3>
          <div style={{ display: 'grid', gap: '16px', maxHeight: '520px', overflowY: 'auto', paddingRight: '4px' }}>
            {[...events].sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()).length ? [...events].sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((event: any) => {
              const styles = getEventStyles(event.type);
              const Icon = styles.icon;
              const eventDate = new Date(event.date);
              const isReminder = event.type === 'REMINDER';
              const isDeadline = event.type === 'ASSIGNMENT' || event.type === 'ASSESSMENT';
              
              return (
                <div key={event.id} style={{ display: 'flex', gap: '16px', alignItems: 'stretch' }}>
                  {/* Right card */}
                  <div 
                    onClick={() => handleEventClick(event)}
                    style={{ 
                    flex: 1, 
                    padding: '14px 16px', 
                    borderRadius: '12px', 
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: 'var(--shadow-sm)',
                    position: 'relative',
                    cursor: 'pointer',
                    transition: 'transform 0.2s ease, box-shadow 0.2s ease'
                  }}>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center', width: '100%', paddingRight: '24px' }}>
                      <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        width: '100%', maxWidth: '36px', 
                        height: '36px', 
                        borderRadius: '10px', 
                        backgroundColor: styles.badgeBg, 
                        color: styles.color,
                        flexShrink: 0
                      }}>
                        <Icon size={18} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-secondary)', letterSpacing: '0.04em' }}>
                          {styles.label}
                        </span>
                        <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 500 }}>
                          {event.title}
                        </strong>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {eventDate.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>

                    {/* Red alarm clock icon for reminders only */}
                    {isReminder && (
                      <AlarmClock 
                        size={16} 
                        style={{ 
                          position: 'absolute',
                          top: '12px',
                          right: '12px',
                          color: 'var(--error)'
                        }} 
                      />
                    )}

                    {/* Red alert circle icon for deadlines (ASSIGNMENT / ASSESSMENT) */}
                    {isDeadline && (
                      <AlertCircle 
                        size={16} 
                        style={{ 
                          position: 'absolute',
                          top: '12px',
                          right: '12px',
                          color: 'var(--error)'
                        }} 
                      />
                    )}
                  </div>
                </div>
              );
            }) : <span style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>No events yet.</span>}
          </div>
        </section>
        </div> {/* End left column */}

        {/* Right column: Mini Calendar (Desktop only) */}
        <div className="mini-calendar-wrapper" style={{ width: '100%', maxWidth: '340px', flexShrink: 0 }}>
          <div style={{ position: 'sticky', top: '24px' }}>
            <MiniCalendar 
              events={events} 
              deadlines={upcomingDeadlines} 
              onClick={() => setIsFullCalendarOpen(true)} 
            />
          </div>
        </div>

      </div>

      {/* Full Screen Modal Calendar */}
        {isFullCalendarOpen && (
          <FullCalendar
            events={events}
            deadlines={[...deadlines.assignments, ...deadlines.assessments]}
            onClose={() => setIsFullCalendarOpen(false)}
            onEventClick={handleEventClick}
          />
        )}
    </div>
  );
}
