import { useState, useRef, useEffect } from 'react';
import { Calendar, Clock, Zap, Send, Loader2, CheckCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../../../api';

interface SchedulePublishCardProps {
  assessmentId: string;
  topicName: string;
  approvedCount: number;
  onPublished: () => void;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const HOURS_12 = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const MINUTES = Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0'));

function to24(h: string, period: string) {
  const num = parseInt(h);
  if (period === 'AM') return num === 12 ? 0 : num;
  return num === 12 ? 12 : num + 12;
}

function to12(h: number) {
  if (h === 0 || h === 12) return '12';
  return (h % 12).toString();
}

function getDayCount(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

export default function SchedulePublishCard({
  assessmentId,
  topicName: _topicName,
  approvedCount,
  onPublished,
}: SchedulePublishCardProps) {
  const [publishMode, setPublishMode] = useState<'now' | 'schedule'>('now');
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');

  const today = new Date();
  const currentHour = today.getHours();
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedHour, setSelectedHour] = useState(to12(currentHour));
  const [selectedMinute, setSelectedMinute] = useState(today.getMinutes().toString().padStart(2, '0'));
  const [selectedPeriod, setSelectedPeriod] = useState(currentHour >= 12 ? 'PM' : 'AM');
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [showCalendar, setShowCalendar] = useState(false);
  const [showHourPicker, setShowHourPicker] = useState(false);
  const [showMinutePicker, setShowMinutePicker] = useState(false);

  const calendarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (calendarRef.current && !calendarRef.current.contains(e.target as Node)) {
        setShowCalendar(false);
        setShowHourPicker(false);
        setShowMinutePicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getScheduledAt = () => {
    if (!selectedDate) return '';
    const d = new Date(selectedDate);
    d.setHours(to24(selectedHour, selectedPeriod), parseInt(selectedMinute), 0, 0);
    return d.toISOString();
  };

  const formatTime = (h: string, m: string) => {
    const d = new Date();
    d.setHours(to24(h, selectedPeriod), parseInt(m), 0, 0);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handlePublish = async () => {
    if (approvedCount === 0) {
      setError('Approve at least one question before publishing');
      return;
    }
    if (publishMode === 'schedule' && !selectedDate) {
      setError('Please select a date and time to schedule');
      return;
    }
    setPublishing(true);
    setError('');
    try {
      await api.post(`/assessments/${assessmentId}/schedule`, {
        scheduledAt: publishMode === 'schedule' ? getScheduledAt() : undefined,
      });
      onPublished();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to publish');
    } finally {
      setPublishing(false);
    }
  };

  const daysInMonth = getDayCount(viewYear, viewMonth);
  const firstDay = getFirstDayOfMonth(viewYear, viewMonth);
  const calendarDays: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarDays.push(null);
  for (let i = 1; i <= daysInMonth; i++) calendarDays.push(i);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };

  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  const isDateDisabled = (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return d < now;
  };

  const isToday = (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    const now = new Date();
    return d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
  };

  const isSelected = (day: number) => {
    if (!selectedDate) return false;
    return day === selectedDate.getDate() &&
      viewMonth === selectedDate.getMonth() &&
      viewYear === selectedDate.getFullYear();
  };

  return (
    <div className="card" style={{ padding: '0', border: '1px solid var(--border-color)' }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div style={{ width: '100%', maxWidth: '32px', height: '32px', borderRadius: '8px', background: 'rgba(79, 70, 229, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand-primary)' }}>
          <Calendar size={16} />
        </div>
        <div>
          <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800 }}>Publication Settings</h3>
          <p style={{ margin: '1px 0 0', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Choose how to release this assessment</p>
        </div>
      </div>

      <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', background: 'var(--bg-tertiary)', borderRadius: '10px', padding: '3px' }}>
          {[
            { value: 'now', label: 'Publish Now', icon: Zap },
            { value: 'schedule', label: 'Schedule', icon: Clock },
          ].map(opt => {
            const Icon = opt.icon;
            const selected = publishMode === opt.value;
            return (
              <button key={opt.value} onClick={() => setPublishMode(opt.value as 'now' | 'schedule')} style={{
                flex: 1, padding: '10px 14px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                background: selected ? 'var(--bg-secondary)' : 'transparent',
                boxShadow: selected ? 'var(--shadow-sm)' : 'none',
                color: selected ? 'var(--text-primary)' : 'var(--text-muted)',
                fontWeight: 700, fontSize: '0.8rem',
                display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center',
                transition: 'all 0.2s ease',
              }}>
                <Icon size={14} /> {opt.label}
              </button>
            );
          })}
        </div>

        {publishMode === 'schedule' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div ref={calendarRef} style={{ position: 'relative' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => { setShowCalendar(!showCalendar); setShowHourPicker(false); setShowMinutePicker(false); }}
                  className="input-field"
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer',
                    textAlign: 'left', padding: '10px 12px', fontSize: '0.85rem',
                  }}
                >
                  <Calendar size={15} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
                  <span style={{ flex: 1, color: selectedDate ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                    {selectedDate ? formatDate(selectedDate) : 'Select date'}
                  </span>
                  <Clock size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                </button>

                <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
                  <div style={{ position: 'relative' }}>
                    <button
                      onClick={() => { setShowHourPicker(!showHourPicker); setShowCalendar(false); setShowMinutePicker(false); }}
                      style={{
                        padding: '10px 8px', borderRadius: '8px', border: '1px solid var(--border-color)',
                        background: 'var(--input-bg)', cursor: 'pointer', color: 'var(--text-primary)',
                        fontWeight: 700, fontSize: '0.85rem', minWidth: 'min(36px, 100%)', textAlign: 'center',
                      }}
                    >
                      {to12(to24(selectedHour, selectedPeriod))}
                    </button>
                    {showHourPicker && (
                      <div className="glass animate-fade-in" style={{
                        position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)', marginBottom: '4px', zIndex: 999,
                        borderRadius: '8px', border: '1px solid var(--border-color)',
                        boxShadow: 'var(--shadow-md)', maxHeight: '140px', overflowY: 'auto',
                        background: 'var(--bg-secondary)', minWidth: 'min(50px, 100%)',
                      }}>
                        {HOURS_12.map(h => (
                          <button key={h} onClick={() => { setSelectedHour(h); setShowHourPicker(false); }} style={{
                            display: 'block', width: '100%', padding: '5px 10px', border: 'none',
                            background: to12(to24(selectedHour, selectedPeriod)) === h ? 'var(--brand-gradient)' : 'transparent',
                            color: to12(to24(selectedHour, selectedPeriod)) === h ? 'white' : 'var(--text-primary)',
                            cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, textAlign: 'center',
                          }}>{h}</button>
                        ))}
                      </div>
                    )}
                  </div>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.85rem' }}>:</span>
                  <div style={{ position: 'relative' }}>
                    <button
                      onClick={() => { setShowMinutePicker(!showMinutePicker); setShowCalendar(false); setShowHourPicker(false); }}
                      style={{
                        padding: '10px 8px', borderRadius: '8px', border: '1px solid var(--border-color)',
                        background: 'var(--input-bg)', cursor: 'pointer', color: 'var(--text-primary)',
                        fontWeight: 700, fontSize: '0.85rem', minWidth: 'min(36px, 100%)', textAlign: 'center',
                      }}
                    >
                      {selectedMinute}
                    </button>
                    {showMinutePicker && (
                      <div className="glass animate-fade-in" style={{
                        position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)', marginBottom: '4px', zIndex: 999,
                        borderRadius: '8px', border: '1px solid var(--border-color)',
                        boxShadow: 'var(--shadow-md)', maxHeight: '140px', overflowY: 'auto',
                        background: 'var(--bg-secondary)', minWidth: 'min(50px, 100%)',
                      }}>
                        {MINUTES.map(m => (
                          <button key={m} onClick={() => { setSelectedMinute(m); setShowMinutePicker(false); }} style={{
                            display: 'block', width: '100%', padding: '5px 10px', border: 'none',
                            background: selectedMinute === m ? 'var(--brand-gradient)' : 'transparent',
                            color: selectedMinute === m ? 'white' : 'var(--text-primary)',
                            cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, textAlign: 'center',
                          }}>{m}</button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => setSelectedPeriod(p => p === 'AM' ? 'PM' : 'AM')}
                    style={{
                      padding: '10px 6px', borderRadius: '8px', border: '1px solid var(--border-color)',
                      background: 'var(--input-bg)', cursor: 'pointer', color: 'var(--brand-primary)',
                      fontWeight: 800, fontSize: '0.75rem', minWidth: 'min(38px, 100%)', textAlign: 'center',
                    }}
                  >
                    {selectedPeriod}
                  </button>
                </div>
              </div>

              {showCalendar && (
                <div className="glass animate-fade-in" style={{
                  position: 'absolute', bottom: '100%', left: 0, zIndex: 999, marginBottom: '6px',
                  borderRadius: '12px', border: '1px solid var(--border-color)',
                  boxShadow: 'var(--shadow-lg)', overflow: 'hidden',
                  background: 'var(--bg-secondary)', width: '100%', maxWidth: '280px',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px 4px' }}>
                    <button onClick={prevMonth} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '2px', borderRadius: '4px', display: 'flex' }}>
                      <ChevronLeft size={16} />
                    </button>
                    <span style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                      {MONTHS[viewMonth]} {viewYear}
                    </span>
                    <button onClick={nextMonth} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '2px', borderRadius: '4px', display: 'flex' }}>
                      <ChevronRight size={16} />
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', padding: '2px 10px', gap: '1px' }}>
                    {DAYS.map(d => (
                      <div key={d} style={{ textAlign: 'center', fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)', padding: '3px 0' }}>{d}</div>
                    ))}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', padding: '2px 10px 10px', gap: '1px' }}>
                    {calendarDays.map((day, i) => {
                      if (day === null) return <div key={`empty-${i}`} />;
                      const disabled = isDateDisabled(day);
                      const selected = isSelected(day);
                      const todayHL = isToday(day);
                      return (
                        <button
                          key={day}
                          disabled={disabled}
                          onClick={() => { setSelectedDate(new Date(viewYear, viewMonth, day)); setShowCalendar(false); }}
                          style={{
                            width: '100%', aspectRatio: '1', borderRadius: '6px', border: selected ? '2px solid var(--brand-primary)' : todayHL && !selected ? '2px solid var(--border-color)' : '2px solid transparent',
                            background: selected ? 'var(--brand-gradient)' : todayHL && !selected ? 'var(--bg-tertiary)' : 'transparent',
                            color: selected ? 'white' : disabled ? 'var(--text-muted)' : 'var(--text-primary)',
                            fontWeight: selected || todayHL ? 800 : 500,
                            fontSize: '0.75rem', cursor: disabled ? 'not-allowed' : 'pointer',
                            opacity: disabled ? 0.25 : 1, transition: 'all 0.15s ease',
                          }}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ borderTop: '1px solid var(--border-color)', padding: '8px 12px', display: 'flex', gap: '4px' }}>
                    {[
                      { label: 'Tomorrow', get: () => { const d = new Date(); d.setDate(d.getDate() + 1); return d; } },
                      { label: 'Mon', get: () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d; } },
                      { label: 'Next Mon', get: () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7) + 7); return d; } },
                    ].map(q => (
                      <button key={q.label} onClick={() => { setSelectedDate(q.get()); setShowCalendar(false); }} style={{
                        flex: 1, padding: '4px 6px', borderRadius: '5px', border: '1px solid var(--border-color)', background: 'transparent',
                        cursor: 'pointer', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.65rem',
                        transition: 'all 0.15s ease',
                      }}>
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {selectedDate && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '8px', background: 'rgba(79, 70, 229, 0.06)', border: '1px solid rgba(79, 70, 229, 0.15)' }}>
                <Calendar size={13} style={{ color: 'var(--brand-primary)' }} />
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Release: {formatDate(selectedDate)} at {formatTime(selectedHour, selectedMinute)}
                </span>
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle size={14} style={{ color: 'var(--success)' }} />
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
              {approvedCount} question{approvedCount !== 1 ? 's' : ''} approved
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {publishMode === 'now' ? (
              <Zap size={14} style={{ color: 'var(--brand-primary)' }} />
            ) : (
              <Clock size={14} style={{ color: selectedDate ? 'var(--brand-primary)' : 'var(--text-muted)' }} />
            )}
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: publishMode === 'now' || selectedDate ? 'var(--brand-primary)' : 'var(--text-muted)' }}>
              {publishMode === 'now' ? 'Publishes immediately' : selectedDate ? 'Scheduled' : 'Set a date to schedule'}
            </span>
          </div>
        </div>

        {error && (
          <div style={{ padding: '8px 12px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)', color: 'var(--error)', fontSize: '0.8rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Clock size={14} /> {error}
          </div>
        )}

        <button className="btn-primary" onClick={handlePublish} disabled={publishing || approvedCount === 0} style={{
          width: '100%', justifyContent: 'center', padding: '12px', fontSize: '0.9rem',
          opacity: publishing || approvedCount === 0 ? 0.5 : 1,
          cursor: publishing || approvedCount === 0 ? 'not-allowed' : 'pointer', borderRadius: '10px',
        }}>
          {publishing ? <><Loader2 size={16} className="animate-spin" /> Publishing...</> : publishMode === 'now' ? <><Send size={16} /> Publish Assessment ({approvedCount} Questions)</> : <><Calendar size={16} /> Schedule Assessment ({approvedCount} Questions)</>}
        </button>
      </div>
    </div>
  );
}
