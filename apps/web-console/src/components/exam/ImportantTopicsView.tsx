import PageSkeleton from '../ui/PageSkeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';
import { iosAlert, iosPrompt } from '../../utils/iosAlerts';
import { useEffect, useState, useRef } from 'react';
import { Plus, Star, Link as LinkIcon, FileText, ChevronDown, ChevronUp } from 'lucide-react';
import api from '../../api';
import { authStore } from '../../store';

interface ImportantTopicsViewProps {
  classId: string;
  examSpace: any | null;
}

export default function ImportantTopicsView({ classId, examSpace }: ImportantTopicsViewProps) {
  const { user } = authStore();
  const isTeacher = user?.role === 'teacher';
  const [topics, setTopics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [expandedUnit, setExpandedUnit] = useState<string>('Unit I');
  const containerRef = useRef<HTMLDivElement>(null);
  const [sliderStyle, setSliderStyle] = useState({ top: 0, left: 0, width: 0, height: 0, opacity: 0 });

  const units = ['Unit I', 'Unit II', 'Unit III', 'Unit IV', 'Unit V'];

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!containerRef.current) return;
      const activeHeader = containerRef.current.querySelector('div[data-active="true"]') as HTMLElement;
      if (activeHeader) {
        setSliderStyle({
          top: activeHeader.offsetTop,
          left: activeHeader.offsetLeft,
          width: activeHeader.offsetWidth,
          height: activeHeader.offsetHeight,
          opacity: 1
        });
      } else {
        setSliderStyle(prev => ({ ...prev, opacity: 0 }));
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [expandedUnit, topics.length, loading]);

  const loadTopics = async () => {
    if (!examSpace) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get(`/exam-spaces/${examSpace.id}/topics`);
      setTopics(res.data || []);
    } catch (err) {
      console.error('Failed to load topics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTopics();
  }, [examSpace]);

  const toggleUnit = (unit: string) => {
    setExpandedUnit(prev => (prev === unit ? '' : unit));
  };

  const addTopic = async (unit: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const title = await iosPrompt(`Enter important topic for ${unit}`);
    if (!title) return;
    try {
      await api.post(`/exam-spaces/important/${classId}/topics`, { title, unit });
      window.location.reload(); 
    } catch (err) {
      console.error(err);
      iosAlert('Failed to add topic');
    }
  };

  const getSourceIcon = (sourceType: string) => {
    switch (sourceType) {
      case 'NOTE': return <FileText size={16} />;
      case 'RESOURCE': return <LinkIcon size={16} />;
      default: return <Star size={16} />;
    }
  };

  if (loading) return showSkeleton ? <PageSkeleton /> : null;

  return (
    <div ref={containerRef} className="animate-fade-in" style={{ display: 'grid', gap: '16px', position: 'relative' }}>
      <div style={{
          position: 'absolute',
          top: sliderStyle.top,
          left: sliderStyle.left,
          width: sliderStyle.width,
          height: sliderStyle.height,
          opacity: sliderStyle.opacity,
          background: 'var(--brand-gradient)',
          borderRadius: '999px',
          boxShadow: '0 4px 20px rgba(79, 70, 229, 0.2)',
          transition: 'all 0.4s cubic-bezier(0.25, 1, 0.3, 1)',
          zIndex: 0,
          pointerEvents: 'none'
      }} />
      {units.map((unit, index) => {
        const unitTopics = topics.filter(t => t.description === unit);
        const isExpanded = expandedUnit === unit;
        
        return (
          <section key={unit} style={{ 
            display: 'flex', flexDirection: 'column', alignItems: 'flex-start',
            width: '100%'
          }}>
            <div 
              data-active={isExpanded}
              onClick={() => toggleUnit(unit)}
              className="hover:bg-brand-primary hover:text-white"
              style={{ 
                position: 'relative', zIndex: 1,
                padding: '8px 24px 8px 8px', 
                display: 'flex', 
                alignItems: 'center',
                cursor: 'pointer',
                background: isExpanded ? 'transparent' : 'var(--bg-secondary)',
                color: isExpanded ? 'white' : 'var(--text-primary)',
                borderRadius: '999px',
                border: '1px solid ' + (isExpanded ? 'transparent' : 'var(--border-color)'),
                transition: 'color 0.3s ease',
                width: '100%',
                maxWidth: '800px',
                gap: '20px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                <div style={{ 
                  width: '100%', maxWidth: '36px', height: '36px', borderRadius: '50%', 
                  background: isExpanded ? 'white' : 'var(--brand-gradient)', 
                  color: isExpanded ? 'var(--brand-primary)' : 'white',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 800, fontSize: '1rem',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                }}>
                  {index + 1}
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', margin: 0, fontWeight: 700, color: 'inherit' }}>{unit}</h3>
                  <div style={{ fontSize: '0.8rem', opacity: 0.8, marginTop: '2px', color: 'inherit' }}>
                    {unitTopics.length} {unitTopics.length === 1 ? 'topic' : 'topics'}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {isTeacher && (
                  <button 
                    onClick={(e) => addTopic(unit, e)} 
                    style={{ 
                      padding: '6px 14px', 
                      fontSize: '0.85rem',
                      borderRadius: '20px',
                      background: isExpanded ? 'rgba(255,255,255,0.2)' : 'var(--bg-primary)',
                      color: isExpanded ? 'white' : 'var(--text-primary)',
                      border: isExpanded ? 'none' : '1px solid var(--border-color)',
                      display: 'flex', alignItems: 'center', gap: '6px',
                      cursor: 'pointer',
                      transition: 'background 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = isExpanded ? 'rgba(255,255,255,0.3)' : 'var(--bg-secondary)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = isExpanded ? 'rgba(255,255,255,0.2)' : 'var(--bg-primary)'}
                  >
                    <Plus size={16} /> Add Topic
                  </button>
                )}
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  width: '100%', maxWidth: '28px', height: '28px',
                  borderRadius: '50%',
                  background: isExpanded ? 'rgba(255,255,255,0.2)' : 'var(--bg-primary)',
                  transition: 'background 0.2s'
                }}>
                  {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
              </div>
            </div>

            {isExpanded && (
              <div style={{ 
                padding: '20px 24px', 
                background: 'transparent', 
                marginTop: '8px',
                width: '100%',
                boxSizing: 'border-box'
              }}>
                {unitTopics.length > 0 ? (
                  <div style={{ display: 'inline-grid', gap: '12px', maxWidth: '100%' }}>
                    {unitTopics.map(topic => (
                      <div key={topic.id} style={{ 
                        padding: '16px 20px', borderRadius: '16px', 
                        background: 'var(--bg-secondary)', border: '1px solid rgba(0,0,0,0.05)',
                        display: 'flex', alignItems: 'center', gap: '16px',
                        transition: 'transform 0.2s',
                        cursor: 'default',
                        width: 'auto'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
                      onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                      >
                        <div style={{ 
                          width: '100%', maxWidth: '40px', height: '40px', borderRadius: '12px',
                          background: 'rgba(79, 70, 229, 0.1)', color: 'var(--brand-primary)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                          {getSourceIcon(topic.source_type)}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '1.05rem', marginBottom: '4px' }}>{topic.title}</div>
                          {topic.source_type !== 'MANUAL' ? (
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Star size={12} /> Starred from {topic.source_type.toLowerCase()}
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Plus size={12} /> Manually added
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ 
                    padding: '12px 24px', 
                    border: '1px dashed var(--border-color)', borderRadius: '999px', 
                    color: 'var(--text-secondary)', fontSize: '0.9rem',
                    background: 'var(--bg-secondary)',
                    display: 'inline-flex', alignItems: 'center', gap: '8px',
                    width: 'fit-content'
                  }}>
                    <Star size={16} style={{ opacity: 0.5 }} />
                    No important topics added for this unit yet.
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
