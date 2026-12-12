import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Code2, Languages, BookOpen, Layers, FileCode2,
  Plus, ChevronRight, ChevronDown, RefreshCw, Pencil, Trash2, Eye, EyeOff,
  Settings2,
} from 'lucide-react';
import api from '../../api';
import { iosAlert, iosConfirm } from '../../utils/iosAlerts';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';

const difficultyColors: Record<string, string> = {
  beginner: '#22c55e',
  easy: '#84cc16',
  intermediate: '#f59e0b',
  advanced: '#f97316',
  challenge: '#ef4444',
};

// Module-level cache so navigating to/from the problem editor doesn't reset the page.
let pageCache: { tree: any[] | null; languages: any[] | null; tab: 'courses' | 'languages'; expanded: string[] } = {
  tree: null,
  languages: null,
  tab: 'courses',
  expanded: [],
};

export default function SuperAdminDSA() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'courses' | 'languages'>(pageCache.tab);
  const [tree, setTree] = useState<any[]>(pageCache.tree ?? []);
  const [languages, setLanguages] = useState<any[]>(pageCache.languages ?? []);
  const [loading, setLoading] = useState(pageCache.tree === null);
  const showSkeleton = useDelayedLoading(loading);

  const [expanded, setExpanded] = useState<Set<string>>(new Set(pageCache.expanded));

  // Modals
  const [modal, setModal] = useState<any>(null);

  const load = useCallback(async (silent = false) => {
    setLoading(!silent);
    try {
      const [treeRes, langRes] = await Promise.all([
        api.get('/dsa/admin/courses'),
        api.get('/dsa/admin/languages'),
      ]);
      pageCache.tree = treeRes.data || [];
      pageCache.languages = langRes.data || [];
      setTree(pageCache.tree);
      setLanguages(pageCache.languages);
    } catch (err: any) {
      console.error(err);
      iosAlert(err?.response?.data?.message || 'Failed to load DSA content');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(pageCache.tree !== null);
  }, [load]);

  useEffect(() => {
    pageCache.tab = tab;
    pageCache.expanded = [...expanded];
  }, [tab, expanded]);

  const toggle = (id: string, siblings: string[]) => {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else {
      for (const sib of siblings) if (sib !== id) next.delete(sib);
      next.add(id);
    }
    setExpanded(next);
  };

  const submitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    const m = modal;
    try {
      if (m.type === 'create-course') {
        await api.post('/dsa/admin/courses', {
          title: data.get('title'),
          description: data.get('description') || null,
          is_active: true,
          language_ids: form.querySelectorAll<HTMLInputElement>('input[name="langs"]:checked').length
            ? Array.from(form.querySelectorAll<HTMLInputElement>('input[name="langs"]:checked')).map(i => i.value)
            : undefined,
        });
      } else if (m.type === 'edit-course') {
        await api.patch(`/dsa/admin/courses/${m.id}`, {
          title: data.get('title'),
          description: data.get('description') || null,
          is_active: data.get('is_active') === 'on',
        });
      } else if (m.type === 'create-chapter') {
        await api.post('/dsa/admin/chapters', { title: data.get('title'), description: data.get('description') || null, course_id: data.get('course_id') });
      } else if (m.type === 'edit-chapter') {
        await api.patch(`/dsa/admin/chapters/${m.id}`, { title: data.get('title'), description: data.get('description') || null, is_active: data.get('is_active') === 'on' });
      } else if (m.type === 'create-level') {
        await api.post('/dsa/admin/levels', { title: data.get('title'), description: data.get('description') || null, difficulty: data.get('difficulty') || 'beginner', chapter_id: data.get('chapter_id') });
      } else if (m.type === 'edit-level') {
        await api.patch(`/dsa/admin/levels/${m.id}`, { title: data.get('title'), description: data.get('description') || null, difficulty: data.get('difficulty') || 'beginner', is_active: data.get('is_active') === 'on' });
      } else if (m.type === 'create-problem') {
        await api.post('/dsa/admin/problems', {
          title: data.get('title'),
          level_id: data.get('level_id'),
          short_description: data.get('short_description') || null,
          problem_statement: data.get('problem_statement'),
          difficulty: data.get('difficulty') || 'easy',
          points: Number(data.get('points') || 10),
          is_active: true,
          is_published: data.get('is_published') === 'on',
        });
      } else if (m.type === 'edit-problem') {
        await api.patch(`/dsa/admin/problems/${m.id}`, {
          title: data.get('title'),
          short_description: data.get('short_description') || null,
          difficulty: data.get('difficulty') || 'easy',
          points: Number(data.get('points') || 10),
          is_active: data.get('is_active') === 'on',
          is_published: data.get('is_published') === 'on',
        });
      } else if (m.type === 'create-language') {
        await api.post('/dsa/admin/languages', {
          name: data.get('name'),
          version: data.get('version') || null,
          execution_language: data.get('execution_language') || null,
          is_active: true,
        });
      } else if (m.type === 'edit-language') {
        await api.patch(`/dsa/admin/languages/${m.id}`, {
          name: data.get('name'),
          version: data.get('version') || null,
          execution_language: data.get('execution_language') || null,
          is_active: data.get('is_active') === 'on',
        });
      }
      setModal(null);
      load(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.response?.data?.error?.message;
      iosAlert(Array.isArray(msg) ? msg.join('\n') : (msg || 'Operation failed'));
    }
  };

  const setActive = async (kind: string, id: string, isActive: boolean) => {
    try {
      if (kind === 'course') await api.patch(`/dsa/admin/courses/${id}`, { is_active: isActive });
      if (kind === 'chapter') await api.patch(`/dsa/admin/chapters/${id}`, { is_active: isActive });
      if (kind === 'level') await api.patch(`/dsa/admin/levels/${id}`, { is_active: isActive });
      if (kind === 'language') await api.patch(`/dsa/admin/languages/${id}`, { is_active: isActive });
      updateLocalFlag(kind, id, isActive);
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to update status');
    }
  };

  const setPublished = async (id: string, isPublished: boolean) => {
    try {
      await api.patch(`/dsa/admin/problems/${id}/published`, { is_published: isPublished });
      updateLocalProblem(id, (p) => ({ ...p, is_published: isPublished }));
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to update publish state');
    }
  };

  // Update the matching item's is_active flag in the tree without a full reload.
  const updateLocalFlag = (kind: string, id: string, isActive: boolean) => {
    if (kind === 'language') {
      setLanguages((langs) => {
        const next = langs.map((l) => (l.id === id ? { ...l, is_active: isActive } : l));
        pageCache.languages = next;
        return next;
      });
      return;
    }
    setTree((prev) => {
      let next = prev;
      if (kind === 'course') {
        next = prev.map((c) => (c.id === id ? { ...c, is_active: isActive } : c));
      }
      if (kind === 'chapter') {
        next = prev.map((c) => ({
          ...c,
          chapters: (c.chapters || []).map((ch: any) => (ch.id === id ? { ...ch, is_active: isActive } : ch)),
        }));
      }
      if (kind === 'level') {
        next = prev.map((c) => ({
          ...c,
          chapters: (c.chapters || []).map((ch: any) => ({
            ...ch,
            levels: (ch.levels || []).map((lv: any) => (lv.id === id ? { ...lv, is_active: isActive } : lv)),
          })),
        }));
      }
      pageCache.tree = next;
      return next;
    });
  };

  // Update a single problem in the tree without a full reload.
  const updateLocalProblem = (id: string, mapper: (p: any) => any) => {
    setTree((prev) => {
      const next = prev.map((c) => ({
        ...c,
        chapters: (c.chapters || []).map((ch: any) => ({
          ...ch,
          levels: (ch.levels || []).map((lv: any) => ({
            ...lv,
            problems: (lv.problems || []).map((p: any) => (p.id === id ? mapper(p) : p)),
          })),
        })),
      }));
      pageCache.tree = next;
      return next;
    });
  };

  const deleteProblem = async (p: any) => {
    const ok = await iosConfirm(`Delete problem "${p.title}"? This removes its examples, test cases and content.`);
    if (!ok) return;
    try {
      await api.delete(`/dsa/admin/problems/${p.id}`);
      load(true);
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to delete problem');
    }
  };

  const activeBadge = (isActive: boolean) => (
    <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: isActive ? 'rgba(38,166,154,0.12)' : 'rgba(239,68,68,0.12)', color: isActive ? 'var(--brand-primary)' : 'var(--error)' }}>
      {isActive ? 'ACTIVE' : 'HIDDEN'}
    </span>
  );

  const publishedBadge = (isPublished: boolean) => (
    <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: isPublished ? 'rgba(99,102,241,0.12)' : 'rgba(100,116,139,0.15)', color: isPublished ? '#6366f1' : 'var(--text-secondary)' }}>
      {isPublished ? 'PUBLISHED' : 'DRAFT'}
    </span>
  );

  const modalTitle: Record<string, string> = {
    'create-course': 'Create Course',
    'edit-course': 'Edit Course',
    'create-chapter': 'Create Chapter',
    'edit-chapter': 'Edit Chapter',
    'create-level': 'Create Level',
    'edit-level': 'Edit Level',
    'create-problem': 'Create Problem',
    'edit-problem': 'Edit Problem',
    'create-language': 'Add Language',
    'edit-language': 'Edit Language',
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Code2 size={26} color="var(--brand-primary)" />
            <div>
              <h2 className="dash-header-title" style={{ margin: 0 }}>DSA Content</h2>
              <p className="dash-header-subtitle" style={{ margin: 0 }}>Courses, chapters, levels, problems and languages.</p>
            </div>
          </div>
          <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => load()}><RefreshCw size={15} /> Refresh</button>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className={tab === 'courses' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab('courses')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <BookOpen size={15} /> Courses &amp; Problems
          </button>
          <button className={tab === 'languages' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab('languages')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Languages size={15} /> Languages
          </button>
        </div>
      </header>

      {loading ? (showSkeleton ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {[1, 2, 3].map(i => <Skeleton key={i} height={56} borderRadius={10} />)}
        </div>
      ) : null) : tab === 'languages' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => setModal({ type: 'create-language' })}>
              <Plus size={15} /> Add Language
            </button>
          </div>
          {languages.length === 0 ? (
            <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>No languages yet.</div>
          ) : (
            languages.map((l) => (
              <div key={l.id} className="card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>{l.name}</span>
                    {activeBadge(l.is_active)}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                    slug: {l.slug} {l.version ? `· v${l.version}` : ''} {l.execution_language ? `· runs as ${l.execution_language}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button className="btn-minimal" title="Edit" onClick={() => setModal({ type: 'edit-language', id: l.id, ...l })}><Pencil size={16} /></button>
                  <button className="btn-minimal" title={l.is_active ? 'Hide' : 'Show'} onClick={() => setActive('language', l.id, !l.is_active)}>
                    {l.is_active ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => setModal({ type: 'create-course' })}>
              <Plus size={15} /> Create Course
            </button>
          </div>

          {tree.length === 0 ? (
            <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>No courses yet. Create one to get started.</div>
          ) : tree.map((course) => (
            <div key={course.id} className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <button className="btn-minimal" onClick={() => toggle(course.id, [])}>
                  {expanded.has(course.id) ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </button>
                <BookOpen size={18} style={{ color: 'var(--brand-primary)' }} />
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1.02rem' }}>{course.title}</span>
                {activeBadge(course.is_active)}
                {course.language_ids?.length > 0 && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    {course.language_ids.length} language{course.language_ids.length > 1 ? 's' : ''}
                  </span>
                )}
                <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button className="btn-minimal" title="Add chapter" onClick={() => setModal({ type: 'create-chapter', course_id: course.id })}><Plus size={16} /></button>
                  <button className="btn-minimal" title="Edit" onClick={() => setModal({ type: 'edit-course', id: course.id, ...course })}><Pencil size={16} /></button>
                  <button className="btn-minimal" title={course.is_active ? 'Hide' : 'Show'} onClick={() => setActive('course', course.id, !course.is_active)}>
                    {course.is_active ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {expanded.has(course.id) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingLeft: '26px', borderLeft: '2px solid var(--border-color)', marginLeft: '10px' }}>
                  {(course.chapters || []).length === 0 && (
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No chapters yet.</div>
                  )}
                  {(course.chapters || []).map((ch: any) => (
                    <div key={ch.id} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <button className="btn-minimal" onClick={() => toggle(ch.id, (course.chapters || []).map((c: any) => c.id))}>
                          {expanded.has(ch.id) ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </button>
                        <Layers size={16} style={{ color: 'var(--brand-primary)' }} />
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{ch.title}</span>
                        {activeBadge(ch.is_active)}
                        <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
                          <button className="btn-minimal" title="Add level" onClick={() => setModal({ type: 'create-level', chapter_id: ch.id })}><Plus size={15} /></button>
                          <button className="btn-minimal" title="Edit" onClick={() => setModal({ type: 'edit-chapter', id: ch.id, ...ch })}><Pencil size={15} /></button>
                          <button className="btn-minimal" title={ch.is_active ? 'Hide' : 'Show'} onClick={() => setActive('chapter', ch.id, !ch.is_active)}>
                            {ch.is_active ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                      </div>

                      {expanded.has(ch.id) && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingLeft: '24px', borderLeft: '2px solid var(--border-color)', marginLeft: '10px' }}>
                          {(ch.levels || []).length === 0 && (
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No levels yet.</div>
                          )}
                          {(ch.levels || []).map((lv: any) => (
                            <div key={lv.id} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                <button className="btn-minimal" onClick={() => toggle(lv.id, (ch.levels || []).map((l: any) => l.id))}>
                                  {expanded.has(lv.id) ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                </button>
                                <FileCode2 size={15} style={{ color: 'var(--brand-primary)' }} />
                                <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.92rem' }}>{lv.title}</span>
                                {lv.difficulty && (
                                  <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: `${difficultyColors[lv.difficulty]}22`, color: difficultyColors[lv.difficulty] }}>
                                    {lv.difficulty.toUpperCase()}
                                  </span>
                                )}
                                {activeBadge(lv.is_active)}
                                <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
                                  <button className="btn-minimal" title="Add problem" onClick={() => setModal({ type: 'create-problem', level_id: lv.id })}><Plus size={15} /></button>
                                  <button className="btn-minimal" title="Edit" onClick={() => setModal({ type: 'edit-level', id: lv.id, ...lv })}><Pencil size={15} /></button>
                                  <button className="btn-minimal" title={lv.is_active ? 'Hide' : 'Show'} onClick={() => setActive('level', lv.id, !lv.is_active)}>
                                    {lv.is_active ? <EyeOff size={15} /> : <Eye size={15} />}
                                  </button>
                                </div>
                              </div>

                              {expanded.has(lv.id) && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingLeft: '22px', borderLeft: '2px solid var(--border-color)', marginLeft: '10px' }}>
                                  {(lv.problems || []).length === 0 && (
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No problems yet.</div>
                                  )}
                                  {(lv.problems || []).map((p: any) => (
                                    <div key={p.id} className="glass" style={{ padding: '12px 14px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                      <FileCode2 size={15} style={{ color: 'var(--text-secondary)' }} />
                                      <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>{p.title}</span>
                                      {p.difficulty && (
                                        <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: `${difficultyColors[p.difficulty]}22`, color: difficultyColors[p.difficulty] }}>
                                          {p.difficulty.toUpperCase()}
                                        </span>
                                      )}
                                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{p.points} pts</span>
                                      {publishedBadge(p.is_published)}
                                      {activeBadge(p.is_active)}
                                      <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
                                        <button className="btn-minimal" title="Manage content" onClick={() => navigate(`/super-admin/dsa/problems/${p.id}`)}><Settings2 size={15} /></button>
                                        <button className="btn-minimal" title={p.is_published ? 'Unpublish' : 'Publish'} onClick={() => setPublished(p.id, !p.is_published)}>
                                          {p.is_published ? <EyeOff size={15} /> : <Eye size={15} />}
                                        </button>
                                        <button className="btn-minimal" title="Edit" onClick={() => navigate(`/super-admin/dsa/problems/${p.id}`)}><Pencil size={15} /></button>
                                        <button className="btn-minimal" title="Delete" style={{ color: 'var(--error)' }} onClick={() => deleteProblem(p)}><Trash2 size={15} /></button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', overflowY: 'auto' }} onClick={() => setModal(null)}>
          <div className="card" style={{ padding: '28px', width: '100%', maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--text-primary)' }}>{modalTitle[modal.type]}</h3>
            <form onSubmit={submitModal} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {modal.type === 'create-course' && (
                <>
                  <input className="input-field" name="title" placeholder="Course title" required />
                  <textarea className="input-field" name="description" placeholder="Description" rows={2} />
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>Supported languages</div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {languages.map((l) => (
                        <label key={l.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', color: 'var(--text-primary)', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', padding: '6px 10px', borderRadius: '8px', cursor: 'pointer' }}>
                          <input type="checkbox" name="langs" value={l.id} />
                          {l.name}
                        </label>
                      ))}
                      {languages.length === 0 && <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Add languages first in the Languages tab.</span>}
                    </div>
                  </div>
                </>
              )}
              {modal.type === 'edit-course' && (
                <>
                  <input className="input-field" name="title" defaultValue={modal.title} placeholder="Course title" required />
                  <textarea className="input-field" name="description" defaultValue={modal.description || ''} placeholder="Description" rows={2} />
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                    <input type="checkbox" name="is_active" defaultChecked={modal.is_active !== false} /> Active
                  </label>
                </>
              )}
              {modal.type === 'create-chapter' && (
                <>
                  <input className="input-field" name="title" placeholder="Chapter title" required />
                  <textarea className="input-field" name="description" placeholder="Description" rows={2} />
                  <input type="hidden" name="course_id" value={modal.course_id} />
                </>
              )}
              {modal.type === 'edit-chapter' && (
                <>
                  <input className="input-field" name="title" defaultValue={modal.title} placeholder="Chapter title" required />
                  <textarea className="input-field" name="description" defaultValue={modal.description || ''} placeholder="Description" rows={2} />
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                    <input type="checkbox" name="is_active" defaultChecked={modal.is_active !== false} /> Active
                  </label>
                </>
              )}
              {modal.type === 'create-level' && (
                <>
                  <input className="input-field" name="title" placeholder="Level title" required />
                  <textarea className="input-field" name="description" placeholder="Description" rows={2} />
                  <select className="input-field" name="difficulty" defaultValue="beginner">
                    {Object.keys(difficultyColors).map(d => <option key={d} value={d}>{d.toUpperCase()}</option>)}
                  </select>
                  <input type="hidden" name="chapter_id" value={modal.chapter_id} />
                </>
              )}
              {modal.type === 'edit-level' && (
                <>
                  <input className="input-field" name="title" defaultValue={modal.title} placeholder="Level title" required />
                  <textarea className="input-field" name="description" defaultValue={modal.description || ''} placeholder="Description" rows={2} />
                  <select className="input-field" name="difficulty" defaultValue={modal.difficulty || 'beginner'}>
                    {Object.keys(difficultyColors).map(d => <option key={d} value={d}>{d.toUpperCase()}</option>)}
                  </select>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                    <input type="checkbox" name="is_active" defaultChecked={modal.is_active !== false} /> Active
                  </label>
                </>
              )}
              {modal.type === 'create-problem' && (
                <>
                  <input className="input-field" name="title" placeholder="Problem title" required />
                  <input className="input-field" name="short_description" placeholder="Short description" />
                  <textarea className="input-field" name="problem_statement" placeholder="Problem statement" rows={4} required />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <select className="input-field" name="difficulty" defaultValue="easy">
                      {Object.keys(difficultyColors).map(d => <option key={d} value={d}>{d.toUpperCase()}</option>)}
                    </select>
                    <input className="input-field" name="points" type="number" defaultValue={10} placeholder="Points" />
                  </div>
                  <input type="hidden" name="level_id" value={modal.level_id} />
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                    <input type="checkbox" name="is_published" /> Publish immediately
                  </label>
                </>
              )}
              {modal.type === 'edit-problem' && (
                <>
                  <input className="input-field" name="title" defaultValue={modal.title} placeholder="Problem title" required />
                  <input className="input-field" name="short_description" defaultValue={modal.short_description || ''} placeholder="Short description" />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <select className="input-field" name="difficulty" defaultValue={modal.difficulty || 'easy'}>
                      {Object.keys(difficultyColors).map(d => <option key={d} value={d}>{d.toUpperCase()}</option>)}
                    </select>
                    <input className="input-field" name="points" type="number" defaultValue={modal.points || 10} placeholder="Points" />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                    <input type="checkbox" name="is_active" defaultChecked={modal.is_active !== false} /> Active
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                    <input type="checkbox" name="is_published" defaultChecked={modal.is_published === true} /> Published
                  </label>
                </>
              )}
              {modal.type === 'create-language' && (
                <>
                  <input className="input-field" name="name" placeholder="Language name (e.g. JavaScript)" required />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <input className="input-field" name="version" placeholder="Version (e.g. ES2023)" />
                    <input className="input-field" name="execution_language" placeholder="Runtime id (e.g. javascript)" />
                  </div>
                </>
              )}
              {modal.type === 'edit-language' && (
                <>
                  <input className="input-field" name="name" defaultValue={modal.name} placeholder="Language name" required />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <input className="input-field" name="version" defaultValue={modal.version || ''} placeholder="Version" />
                    <input className="input-field" name="execution_language" defaultValue={modal.execution_language || ''} placeholder="Runtime id" />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                    <input type="checkbox" name="is_active" defaultChecked={modal.is_active !== false} /> Active
                  </label>
                </>
              )}
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button type="button" className="btn-secondary" onClick={() => setModal(null)}>Cancel</button>
                <button type="submit" className="btn-primary">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
