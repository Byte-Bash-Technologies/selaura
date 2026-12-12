import { iosPrompt, iosAlert } from '../utils/iosAlerts';
import { useEffect, useMemo, useState, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ListTodo, Plus, Search } from 'lucide-react';
import api from '../api';
import ExamTopicCard from '../components/exam/ExamTopicCard';
import ChecklistItem from '../components/exam/ChecklistItem';
import { authStore } from '../store';

export default function ExamSpaceDetails() {
  const { classId, examSpaceId } = useParams();
  const { user } = authStore();
  const isTeacher = user?.role === 'teacher';
  const [space, setSpace] = useState<any>(null);
  const [topics, setTopics] = useState<any[]>([]);
  const [checklist, setChecklist] = useState<any>({ topics: [], progress: { completed: 0, total: 0, percentage: 0 } });
  const [tab, setTab] = useState<'topics' | 'checklist' | 'custom_checklists'>('topics');
  const [search, setSearch] = useState('');
  const resolvedClassId = useMemo(() => classId ?? '', [classId]);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [sliderStyle, setSliderStyle] = useState({ left: 0, width: 0, opacity: 0 });

  useEffect(() => {
    // Small timeout ensures DOM layout has completed before calculating offsets
    const timer = setTimeout(() => {
      if (!tabsRef.current) return;
      const activeBtn = tabsRef.current.querySelector('button[data-active="true"]') as HTMLButtonElement;
      if (activeBtn) {
        setSliderStyle({
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
          opacity: 1
        });
        const container = tabsRef.current;
        const scrollLeft = activeBtn.offsetLeft - (container.offsetWidth / 2) + (activeBtn.offsetWidth / 2);
        container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [tab]);

  const load = async () => {
    const [spaceRes, topicsRes] = await Promise.all([
      api.get(`/exam-spaces/${examSpaceId}`),
      api.get(`/exam-spaces/${examSpaceId}/topics`),
    ]);
    setSpace(spaceRes.data);
    setTopics(topicsRes.data || []);
    if (topicsRes.data?.length) {
      const currentStudentId = user?.role === 'student' ? user.id : spaceRes.data?.created_by;
      const checklistRes = await api.get(`/exam-spaces/${examSpaceId}/checklist/student/${currentStudentId ?? ''}`).catch(() => null);
      if (checklistRes?.data) setChecklist(checklistRes.data);
    }
  };

  useEffect(() => {
    if (examSpaceId) load();
  }, [examSpaceId]);

  const toggleComplete = async (topicId: string, completed: boolean) => {
    const currentStudentId = user?.role === 'student' ? user.id : space?.created_by;
    await api.patch(`/exam-spaces/${examSpaceId}/checklist/student/${currentStudentId ?? ''}`, {
      exam_topic_id: topicId,
      completed,
    });
    load();
  };

  const addTopic = async () => {
    const title = await iosPrompt('Topic title');
    if (!title) return;
    await api.post(`/exam-spaces/${examSpaceId}/topics`, {
      title,
      source_type: 'MANUAL',
      is_manual: true,
    });
    iosAlert('Topic added successfully!');
    load();
  };



  const syllabusTopics = topics.filter(t => !t.description?.startsWith('CHECKLIST:'));
  const filteredTopics = syllabusTopics.filter(t => t.title.toLowerCase().includes(search.toLowerCase()));

  // Calculate syllabus checklist progress manually so it doesn't include custom checklists
  const syllabusChecklistTopics = (checklist?.topics || topics).filter((t: any) => !t.description?.startsWith('CHECKLIST:'));
  const syllabusCompleted = syllabusChecklistTopics.filter((t: any) => t.completed).length;
  const syllabusTotal = syllabusChecklistTopics.length;
  const syllabusPercentage = syllabusTotal > 0 ? Math.round((syllabusCompleted / syllabusTotal) * 100) : 0;

  return (
    <div className="animate-fade-in" style={{ display: 'grid', gap: '24px' }}>
      <Link to={`/${user?.role || 'student'}/general/${resolvedClassId}/exam-mode`} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', padding: 0, textDecoration: 'none' }}>
        <ArrowLeft size={16} /> Back
      </Link>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 800, margin: 0, background: 'var(--brand-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            {space?.title || 'Exam Space'}
          </h2>
          <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0 0', fontSize: '0.95rem' }}>{space?.description}</p>
        </div>
      </div>

      <div ref={tabsRef} style={{ 
        display: 'inline-flex',
        width: 'max-content',
        background: 'var(--bg-secondary)', 
        padding: '6px', 
        borderRadius: '16px',
        maxWidth: '100%',
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
        position: 'relative',
        scrollbarWidth: 'none', // Firefox
        msOverflowStyle: 'none' // IE/Edge
      }}>
        <div style={{
          position: 'absolute',
          top: 6,
          height: 'calc(100% - 12px)',
          left: sliderStyle.left,
          width: sliderStyle.width,
          opacity: sliderStyle.opacity,
          background: 'var(--brand-primary)',
          borderRadius: '12px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
          transition: 'all 0.4s cubic-bezier(0.25, 1, 0.3, 1)',
          zIndex: 0
        }} />
        <button 
          data-active={tab === 'topics'}
          onClick={() => setTab('topics')}
          style={{
            position: 'relative', zIndex: 1,
            display: 'flex', alignItems: 'center', gap: '6px',
            padding: '6px 12px', borderRadius: '12px',
            background: 'transparent',
            color: tab === 'topics' ? '#ffffff' : 'var(--text-secondary)',
            border: 'none', cursor: 'pointer', fontWeight: 600, transition: 'color 0.3s ease',
            flexShrink: 0, whiteSpace: 'nowrap', fontSize: '0.85rem'
          }}
        >
          <ListTodo size={16} /> Syllabus Topics
        </button>
        <button 
          data-active={tab === 'custom_checklists'}
          onClick={() => setTab('custom_checklists')}
          style={{
            position: 'relative', zIndex: 1,
            display: 'flex', alignItems: 'center', gap: '6px',
            padding: '6px 12px', borderRadius: '12px',
            background: 'transparent',
            color: tab === 'custom_checklists' ? '#ffffff' : 'var(--text-secondary)',
            border: 'none', cursor: 'pointer', fontWeight: 600, transition: 'color 0.3s ease',
            flexShrink: 0, whiteSpace: 'nowrap', fontSize: '0.85rem'
          }}
        >
          <Plus size={16} /> Checklist
        </button>
        <button 
          data-active={tab === 'checklist'}
          onClick={() => setTab('checklist')}
          style={{
            position: 'relative', zIndex: 1,
            display: 'flex', alignItems: 'center', gap: '6px',
            padding: '6px 12px', borderRadius: '12px',
            background: 'transparent',
            color: tab === 'checklist' ? '#ffffff' : 'var(--text-secondary)',
            border: 'none', cursor: 'pointer', fontWeight: 600, transition: 'color 0.3s ease',
            flexShrink: 0, whiteSpace: 'nowrap', fontSize: '0.85rem'
          }}
        >
          <CheckCircle2 size={16} /> Revision Progress
        </button>
      </div>

      {tab === 'topics' && (
        <section style={{ display: 'grid', gap: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
            <div style={{ 
              display: 'flex', alignItems: 'center', gap: '12px', 
              background: 'var(--bg-secondary)', padding: '10px 16px', 
              borderRadius: '12px', flex: 1, maxWidth: '400px'
            }}>
              <Search size={18} color="var(--text-secondary)" />
              <input 
                placeholder="Search topics..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: 'var(--text-primary)' }}
              />
            </div>
            {isTeacher && (
              <button className="btn-primary" onClick={addTopic} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px' }}>
                <Plus size={18} /> Add Topic Manually
              </button>
            )}
          </div>
          
          <div style={{ display: 'grid', gap: '12px' }}>
            {filteredTopics.length > 0 ? (
              filteredTopics.map((topic) => <ExamTopicCard key={topic.id} topic={topic} onToggleComplete={toggleComplete} />)
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', background: 'var(--bg-secondary)', borderRadius: '16px', color: 'var(--text-secondary)' }}>
                No topics found. Add topics manually or star them from your General section.
              </div>
            )}
          </div>
        </section>
      )}

      {tab === 'checklist' && (
        <section style={{ display: 'grid', gap: '20px' }}>
          <div className="card" style={{ padding: '30px', background: 'linear-gradient(135deg, rgba(79,70,229,0.08), rgba(6,182,212,0.08))', border: '1px solid rgba(79,70,229,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: '0 0 4px 0', fontSize: '1.2rem' }}>Revision Status</h3>
                <span style={{ color: 'var(--text-secondary)' }}>{syllabusCompleted} of {syllabusTotal} topics mastered</span>
              </div>
              <strong style={{ fontSize: '2rem', color: 'var(--brand-primary)', lineHeight: 1 }}>{syllabusPercentage}%</strong>
            </div>
            <div style={{ height: '12px', background: 'rgba(0,0,0,0.05)', borderRadius: '6px', overflow: 'hidden' }}>
              <div style={{ 
                height: '100%', 
                background: 'var(--brand-gradient)', 
                width: `${syllabusPercentage}%`, 
                transition: 'width 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
                borderRadius: '6px'
              }} />
            </div>
          </div>
          <div style={{ display: 'grid', gap: '12px' }}>
            {syllabusChecklistTopics.length > 0 ? (
              syllabusChecklistTopics.map((topic: any) => (
                <ChecklistItem key={topic.id} topic={topic} completed={topic.completed ?? false} onToggle={toggleComplete} />
              ))
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', background: 'var(--bg-secondary)', borderRadius: '16px', color: 'var(--text-secondary)' }}>
                No topics available for revision yet.
              </div>
            )}
          </div>
        </section>
      )}{tab === 'custom_checklists' && (
        <section style={{ display: 'grid', gap: '20px' }}>
          {isTeacher && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '-10px' }}>
              <button className="btn-primary" onClick={async () => {
                const name = await iosPrompt('Checklist Name (e.g. Final Review)');
                if (!name) return;
                await api.post(`/exam-spaces/${examSpaceId}/topics`, {
                  title: `Checklist Placeholder for ${name}`,
                  description: `CHECKLIST:${name}`,
                  source_type: 'MANUAL',
                  is_manual: true,
                });
                load();
              }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px' }}>
                <Plus size={18} /> Create New Checklist
              </button>
            </div>
          )}

          <div style={{ display: 'grid', gap: '24px' }}>
            {Object.entries(
              topics.filter(t => t.description?.startsWith('CHECKLIST:')).reduce((acc, topic) => {
                const listName = topic.description.split('CHECKLIST:')[1];
                if (!acc[listName]) acc[listName] = [];
                if (!topic.title.startsWith('Checklist Placeholder')) acc[listName].push(topic);
                return acc;
              }, {} as Record<string, any[]>)
            ).length > 0 ? (
              Object.entries(
                topics.filter(t => t.description?.startsWith('CHECKLIST:')).reduce((acc, topic) => {
                  const listName = topic.description.split('CHECKLIST:')[1];
                  if (!acc[listName]) acc[listName] = [];
                  if (!topic.title.startsWith('Checklist Placeholder')) acc[listName].push(topic);
                  return acc;
                }, {} as Record<string, any[]>)
              ).map(([listName, items]) => (
                <div key={listName} className="card" style={{ padding: '24px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--brand-primary)' }}>{listName}</h3>
                    {isTeacher && (
                      <button className="btn-secondary" onClick={async () => {
                        const itemsStr = await iosPrompt(`Add item(s) to ${listName} (separate by commas for multiple)`);
                        if (!itemsStr) return;
                        const items = itemsStr.split(',').map(i => i.trim()).filter(Boolean);
                        for (const item of items) {
                          await api.post(`/exam-spaces/${examSpaceId}/topics`, {
                            title: item,
                            description: `CHECKLIST:${listName}`,
                            source_type: 'MANUAL',
                            is_manual: true,
                          });
                        }
                        load();
                      }} style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
                        <Plus size={16} /> Add Item(s)
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'grid', gap: '8px' }}>
                    {(items as any[]).map((topic: any) => (
                      <ChecklistItem key={topic.id} topic={topic} completed={topic.completed ?? false} onToggle={toggleComplete} />
                    ))}
                    {(items as any[]).length === 0 && (
                      <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-secondary)', background: 'var(--bg-secondary)', borderRadius: '12px' }}>
                        No items added to this checklist yet.
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', background: 'var(--bg-secondary)', borderRadius: '16px', color: 'var(--text-secondary)' }}>
                You haven't created any custom checklists yet.
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
