import { useState, useRef, useEffect } from 'react';
import { Download, Pin, Star } from 'lucide-react';

type ResourceCardProps = {
  resource: any;
  onTogglePin?: (resourceId: string) => void;
  onStar?: (resourceId: string, title: string, unit: string) => void;
};

export default function ResourceCard({ resource, onTogglePin, onStar }: ResourceCardProps) {
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        setShowUnitModal(false);
      }
    };
    if (showUnitModal) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showUnitModal]);

  const units = ['Unit I', 'Unit II', 'Unit III', 'Unit IV', 'Unit V'];
  return (
    <div className="card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px', position: 'relative' }}>
      {showUnitModal && (
        <div ref={modalRef} style={{ position: 'absolute', top: '10px', right: '40px', background: 'var(--bg-secondary)', padding: '12px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', zIndex: 10, display: 'flex', flexDirection: 'column', gap: '8px', border: '1px solid var(--border-color)' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>Select Unit</div>
          {units.map(unit => (
            <button 
              key={unit} 
              className="btn-secondary" 
              style={{ 
                padding: '6px 12px', 
                fontSize: '0.85rem', 
                textAlign: 'left',
                background: selectedUnit === unit ? 'var(--brand-primary)' : undefined,
                color: selectedUnit === unit ? 'white' : undefined,
                border: selectedUnit === unit ? 'none' : undefined
              }}
              onClick={() => {
                setSelectedUnit(unit);
                onStar?.(resource.id, resource.title, unit);
                setShowUnitModal(false);
              }}
            >
              {unit}
            </button>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: '1rem' }}>{resource.title}</h3>
            {resource.is_pinned && <span style={{ color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 700 }}><Pin size={14} /> Pinned</span>}
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '4px' }}>{resource.description}</p>
        </div>
        <div style={{ display: 'flex', gap: '6px', alignSelf: 'flex-start' }}>
          {onStar && (
            <button className="btn-secondary" onClick={() => setShowUnitModal(true)} style={{ padding: '8px', color: selectedUnit ? 'var(--brand-primary)' : 'var(--warning)' }} title="Star to Important Topics">
              <Star size={16} />
            </button>
          )}
          {onTogglePin && (
            <button className="btn-secondary" onClick={() => onTogglePin(resource.id)} style={{ padding: '8px' }}>
              <Pin size={16} />
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <span className="glass" style={{ padding: '6px 10px', borderRadius: '999px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
          {resource.type || 'Resource'}
        </span>
        <a href={resource.file_url} target="_blank" rel="noreferrer" className="btn-primary" style={{ padding: '8px 14px', textDecoration: 'none' }}>
          <Download size={16} /> Download
        </a>
      </div>
    </div>
  );
}
