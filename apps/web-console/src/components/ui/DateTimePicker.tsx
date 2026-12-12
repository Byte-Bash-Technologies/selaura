import { useState, useRef, useEffect, useMemo } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const HOURS_12 = ['12', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11'];
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

interface DateTimePickerProps {
  value: string; // ISO string or empty
  onChange: (val: string) => void;
  placeholder?: string;
}

export default function DateTimePicker({ value, onChange, placeholder = 'Select date & time' }: DateTimePickerProps) {
  const [showCalendar, setShowCalendar] = useState(false);
  const [showHourPicker, setShowHourPicker] = useState(false);
  const [showMinutePicker, setShowMinutePicker] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);

  // Parse initial value or use defaults
  const initialDate = value ? new Date(value) : null;
  
  const [selectedDate, setSelectedDate] = useState<Date | null>(initialDate);
  const [viewMonth, setViewMonth] = useState(initialDate ? initialDate.getMonth() : new Date().getMonth());
  const [viewYear, setViewYear] = useState(initialDate ? initialDate.getFullYear() : new Date().getFullYear());
  
  const [selectedHour, setSelectedHour] = useState<string>(initialDate ? initialDate.getHours().toString().padStart(2, '0') : '12');
  const [selectedMinute, setSelectedMinute] = useState<string>(initialDate ? (Math.floor(initialDate.getMinutes() / 5) * 5).toString().padStart(2, '0') : '00');
  const [selectedPeriod, setSelectedPeriod] = useState<'AM' | 'PM'>(initialDate && initialDate.getHours() >= 12 ? 'PM' : 'AM');

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowCalendar(false);
        setShowHourPicker(false);
        setShowMinutePicker(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Sync to parent
  useEffect(() => {
    if (selectedDate) {
      let h = parseInt(selectedHour, 10);
      if (selectedPeriod === 'PM' && h !== 12) h += 12;
      if (selectedPeriod === 'AM' && h === 12) h = 0;
      
      const newD = new Date(selectedDate);
      newD.setHours(h, parseInt(selectedMinute, 10), 0, 0);
      
      // format as YYYY-MM-DDTHH:mm
      const yyyy = newD.getFullYear();
      const mm = String(newD.getMonth() + 1).padStart(2, '0');
      const dd = String(newD.getDate()).padStart(2, '0');
      const hh = String(newD.getHours()).padStart(2, '0');
      const min = String(newD.getMinutes()).padStart(2, '0');
      
      const isoLocal = `${yyyy}-${mm}-${dd}T${hh}:${min}`;
      if (isoLocal !== value) {
        onChange(isoLocal);
      }
    } else {
      if (value !== '') onChange('');
    }
  }, [selectedDate, selectedHour, selectedMinute, selectedPeriod]);

  // Calendar logic
  const calendarDays = useMemo(() => {
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const days: (number | null)[] = Array(firstDay).fill(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);
    return days;
  }, [viewMonth, viewYear]);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); } else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); } else setViewMonth(m => m + 1);
  };

  const isSelected = (day: number) => {
    if (!selectedDate) return false;
    return selectedDate.getDate() === day && selectedDate.getMonth() === viewMonth && selectedDate.getFullYear() === viewYear;
  };
  const isToday = (day: number) => {
    const t = new Date();
    return t.getDate() === day && t.getMonth() === viewMonth && t.getFullYear() === viewYear;
  };
  const isDateDisabled = (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d < today;
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  const to12HourFormat = (hr24: string, period: string) => {
    let h = parseInt(hr24, 10);
    if (period === 'PM' && h > 12) h -= 12;
    if (period === 'AM' && h === 0) h = 12;
    return h.toString().padStart(2, '0');
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'flex', gap: '8px' }}>
      {/* Date Button */}
      <button
        type="button"
        onClick={() => { setShowCalendar(!showCalendar); setShowHourPicker(false); setShowMinutePicker(false); }}
        style={{
          flex: 1, display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer',
          textAlign: 'left', padding: '12px 14px', fontSize: '0.9rem',
          borderRadius: '12px', border: `1.5px solid ${showCalendar ? 'var(--brand-primary)' : 'var(--border-color)'}`,
          background: 'var(--bg-tertiary)', color: selectedDate ? 'var(--text-primary)' : 'var(--text-muted)',
          transition: 'border-color 0.15s ease',
        }}
      >
        <Calendar size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
        <span style={{ flex: 1 }}>{selectedDate ? formatDate(selectedDate) : placeholder}</span>
      </button>

      {/* Time Controls */}
      {selectedDate && (
        <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => { setShowHourPicker(!showHourPicker); setShowCalendar(false); setShowMinutePicker(false); }}
              style={{
                padding: '12px 8px', borderRadius: '10px', border: `1.5px solid ${showHourPicker ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                background: 'var(--bg-tertiary)', cursor: 'pointer', color: 'var(--text-primary)',
                fontWeight: 700, fontSize: '0.9rem', minWidth: 'min(42px, 100%)', textAlign: 'center',
                transition: 'border-color 0.15s ease',
              }}
            >
              {to12HourFormat(selectedHour, selectedPeriod)}
            </button>
            {showHourPicker && (
              <div className="animate-dropdown" style={{
                position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)', marginBottom: '4px', zIndex: 999,
                borderRadius: '12px', border: '1.5px solid var(--border-color)',
                boxShadow: 'var(--shadow-md)', maxHeight: '180px', overflowY: 'auto',
                background: 'var(--bg-secondary)', minWidth: 'min(54px, 100%)',
              }}>
                {HOURS_12.map(h => (
                  <button type="button" key={h} onClick={() => { setSelectedHour(h); setShowHourPicker(false); }} style={{
                    display: 'block', width: '100%', padding: '8px 10px', border: 'none',
                    background: 'transparent',
                    color: to12HourFormat(selectedHour, selectedPeriod) === h ? 'var(--brand-primary)' : 'var(--text-primary)',
                    cursor: 'pointer', fontSize: '0.85rem', fontWeight: to12HourFormat(selectedHour, selectedPeriod) === h ? 700 : 500, textAlign: 'center',
                    transition: 'background 0.1s ease',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-tertiary)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
                  onMouseDown={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--border-color)'; }}
                  onMouseUp={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-tertiary)'; }}
                  >{h}</button>
                ))}
              </div>
            )}
          </div>
          
          <span style={{ color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.9rem' }}>:</span>
          
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => { setShowMinutePicker(!showMinutePicker); setShowCalendar(false); setShowHourPicker(false); }}
              style={{
                padding: '12px 8px', borderRadius: '10px', border: `1.5px solid ${showMinutePicker ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                background: 'var(--bg-tertiary)', cursor: 'pointer', color: 'var(--text-primary)',
                fontWeight: 700, fontSize: '0.9rem', minWidth: 'min(42px, 100%)', textAlign: 'center',
                transition: 'border-color 0.15s ease',
              }}
            >
              {selectedMinute}
            </button>
            {showMinutePicker && (
              <div className="animate-dropdown" style={{
                position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)', marginBottom: '4px', zIndex: 999,
                borderRadius: '12px', border: '1.5px solid var(--border-color)',
                boxShadow: 'var(--shadow-md)', maxHeight: '180px', overflowY: 'auto',
                background: 'var(--bg-secondary)', minWidth: 'min(54px, 100%)',
              }}>
                {MINUTES.map(m => (
                  <button type="button" key={m} onClick={() => { setSelectedMinute(m); setShowMinutePicker(false); }} style={{
                    display: 'block', width: '100%', padding: '8px 10px', border: 'none',
                    background: 'transparent',
                    color: selectedMinute === m ? 'var(--brand-primary)' : 'var(--text-primary)',
                    cursor: 'pointer', fontSize: '0.85rem', fontWeight: selectedMinute === m ? 700 : 500, textAlign: 'center',
                    transition: 'background 0.1s ease',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-tertiary)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
                  onMouseDown={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--border-color)'; }}
                  onMouseUp={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-tertiary)'; }}
                  >{m}</button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSelectedPeriod(p => p === 'AM' ? 'PM' : 'AM')}
            style={{
              padding: '12px 8px', borderRadius: '10px', border: '1.5px solid var(--border-color)',
              background: 'var(--bg-tertiary)', cursor: 'pointer', color: 'var(--brand-primary)',
              fontWeight: 800, fontSize: '0.85rem', minWidth: 'min(44px, 100%)', textAlign: 'center',
            }}
          >
            {selectedPeriod}
          </button>
        </div>
      )}

      {/* Calendar Popover */}
      {showCalendar && (
        <div className="animate-dropdown" style={{
          position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 999,
          borderRadius: '16px', border: '1.5px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)', overflow: 'hidden',
          background: 'var(--bg-secondary)', width: '100%', maxWidth: '280px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px 6px' }}>
            <button type="button" onClick={prevMonth} style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', cursor: 'pointer', color: 'var(--text-secondary)', padding: '4px', borderRadius: '6px', display: 'flex' }}>
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button type="button" onClick={nextMonth} style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', cursor: 'pointer', color: 'var(--text-secondary)', padding: '4px', borderRadius: '6px', display: 'flex' }}>
              <ChevronRight size={16} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', padding: '4px 12px', gap: '2px' }}>
            {DAYS.map(d => (
              <div key={d} style={{ textAlign: 'center', fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', padding: '4px 0' }}>{d}</div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', padding: '2px 12px 12px', gap: '2px' }}>
            {calendarDays.map((day, i) => {
              if (day === null) return <div key={`empty-${i}`} />;
              const disabled = isDateDisabled(day);
              const selected = isSelected(day);
              const todayHL = isToday(day);
              return (
                <button
                  type="button"
                  key={day}
                  disabled={disabled}
                  onClick={() => { setSelectedDate(new Date(viewYear, viewMonth, day)); setShowCalendar(false); }}
                  style={{
                    width: '100%', aspectRatio: '1', borderRadius: '8px', 
                    border: selected ? '2px solid var(--brand-primary)' : todayHL && !selected ? '2px solid var(--border-color)' : '2px solid transparent',
                    background: selected ? 'var(--brand-primary)' : todayHL && !selected ? 'var(--bg-tertiary)' : 'transparent',
                    color: selected ? 'white' : disabled ? 'var(--text-muted)' : 'var(--text-primary)',
                    fontWeight: selected || todayHL ? 800 : 500,
                    fontSize: '0.8rem', cursor: disabled ? 'not-allowed' : 'pointer',
                    opacity: disabled ? 0.3 : 1, transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={e => { if (!disabled && !selected) (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-tertiary)' }}
                  onMouseLeave={e => { if (!disabled && !selected) (e.currentTarget as HTMLButtonElement).style.background = todayHL ? 'var(--bg-tertiary)' : 'transparent' }}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div style={{ borderTop: '1px solid var(--border-color)', padding: '10px 14px', display: 'flex', gap: '6px' }}>
            {[
              { label: 'Tomorrow', get: () => { const d = new Date(); d.setDate(d.getDate() + 1); return d; } },
              { label: 'Next Week', get: () => { const d = new Date(); d.setDate(d.getDate() + 7); return d; } },
            ].map(q => (
              <button type="button" key={q.label} onClick={() => { setSelectedDate(q.get()); setShowCalendar(false); }} style={{
                flex: 1, padding: '6px 8px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-tertiary)',
                cursor: 'pointer', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.75rem',
                transition: 'all 0.15s ease',
              }}>
                {q.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
