import { iosAlert, iosConfirm, iosPrompt } from '../utils/iosAlerts';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

type Step = 'create' | 'lookup' | 'syllabus' | 'review';

type SyllabusMatch = {
    id: string;
    subjectName: string;
    courseId: string;
    versionNumber: number;
    publishedAt: string;
    totalUnits: number;
    totalTopics: number;
};

type Topic = {
    id: string;
    name: string;
    sort_order: number;
    confidence: number | null;
    approved: boolean;
};

type Unit = {
    id: string;
    name: string;
    sort_order: number;
    topics: Topic[];
};



const styles = {
    page: { width: '100%', color: 'var(--text-primary)' },
    card: {
        background: 'var(--bg-secondary)',
        borderRadius: '12px',
        padding: '24px',
        marginBottom: '20px',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-sm)',
        color: 'var(--text-primary)',
    },
    label: { display: 'block', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '4px' },
    input: {
        width: '100%',
        padding: '10px',
        borderRadius: '6px',
        border: '1px solid var(--border-color)',
        background: 'var(--bg-primary)',
        color: 'var(--text-primary)',
        marginBottom: '12px',
        boxSizing: 'border-box' as const,
    },
    btn: {
        padding: '10px 18px',
        borderRadius: '6px',
        border: 'none',
        background: 'var(--brand-primary, #2563eb)',
        color: '#fff',
        fontWeight: 600,
        cursor: 'pointer',
        marginRight: '8px',
    },
    btnSecondary: {
        padding: '10px 18px',
        borderRadius: '6px',
        border: '1px solid var(--border-color)',
        background: 'var(--bg-secondary)',
        color: 'var(--text-primary)',
        cursor: 'pointer',
        marginRight: '8px',
    },
    steps: {
        display: 'flex',
        gap: '8px',
        marginBottom: '24px',
        flexWrap: 'wrap' as const,
    },
    step: (active: boolean) => ({
        padding: '6px 12px',
        borderRadius: '999px',
        fontSize: '13px',
        background: active ? 'rgba(59, 130, 246, 0.15)' : 'var(--bg-tertiary)',
        color: active ? 'var(--brand-primary)' : 'var(--text-secondary)',
    }),
};

function getError(err: any) {
    return (
        err?.response?.data?.message ||
        err?.response?.data?.error?.message ||
        err?.response?.data?.error ||
        'Request failed'
    );
}

function confidenceLabel(c: number | null) {
    if (c == null) return '—';
    const pct = c > 1 ? c : c * 100;
    return `${Math.round(pct)}%`;
}

function confidenceIcon(c: number | null) {
    const pct = c == null ? 100 : c > 1 ? c : c * 100;
    if (pct >= 80) return '✓';
    if (pct >= 65) return '·';
    return '⚠';
}

export default function ClassWizard() {
    const navigate = useNavigate();
    const [step, setStep] = useState<Step>('create');
    const [loading, setLoading] = useState(false);

    const [form, setForm] = useState({
        className: '',
        subjectName: '',
        subjectCode: '',
        section: '',
        year: '',
        semester: '',
        courseId: '',
    });
    const [subjectId, setSubjectId] = useState('');
    const [lookup, setLookup] = useState<{ found: boolean; matches: SyllabusMatch[] } | null>(
        null,
    );
    const [syllabusFile, setSyllabusFile] = useState<File | null>(null);
    const [draft, setDraft] = useState<any>(null);
    const [loadingText, setLoadingText] = useState<string | null>(null);

    // AI Generation inputs

    const createClass = async () => {
        setLoading(true);
        try {
            const res = await api.post('/teacher/classes', {
                className: form.className,
                subjectName: form.subjectName,
                subjectCode: form.subjectCode,
                section: form.section || undefined,
                year: form.year || undefined,
                semester: form.semester ? Number(form.semester) : undefined,
                courseId: form.courseId || undefined,
            });
            setSubjectId(res.data.subjectId);
            setStep('lookup');
            // New class/subject created — refresh navbar hierarchy and dashboard stats
            window.dispatchEvent(new Event('hierarchy-updated'));
            window.dispatchEvent(new Event('dashboard-invalidate'));
            if (form.courseId) await runLookup(res.data.subjectId);
            else setStep('syllabus');
        } catch (err: any) {
            iosAlert(getError(err));
        } finally {
            setLoading(false);
        }
    };


    const runLookup = useCallback(
        async (sid?: string) => {
            if (!form.courseId?.trim()) {
                setLookup({ found: false, matches: [] });
                return;
            }
            setLoading(true);
            try {
                const res = await api.get('/teacher/syllabi/lookup', {
                    params: {
                        courseId: form.courseId,
                        subjectName: form.subjectName,
                    },
                });
                setLookup(res.data);
                if (!sid) setStep('lookup');
            } catch (err: any) {
                iosAlert(getError(err));
            } finally {
                setLoading(false);
            }
        },
        [form.courseId, form.subjectName],
    );

    const uploadAndExtract = async () => {
        if (!syllabusFile || !subjectId) return;
        setLoading(true);
        setLoadingText('Uploading & Extracting syllabus...');
        try {
            const fd = new FormData();
            fd.append('syllabus', syllabusFile);
            const res = await api.post(
                `/teacher/classes/${subjectId}/syllabus/extract?courseId=${encodeURIComponent(form.courseId || '')}&subjectName=${encodeURIComponent(form.subjectName)}`,
                fd,
                { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180000 },
            );
            setDraft(res.data);
            setStep('review');
        } catch (err: any) {
            iosAlert(getError(err));
        } finally {
            setLoading(false);
            setLoadingText(null);
        }
    };

    const useExisting = async (sourceVersionId: string) => {
        if (!subjectId) return;
        setLoading(true);
        try {
            const res = await api.post(
                `/teacher/classes/${subjectId}/syllabus/use-existing`,
                { sourceVersionId },
            );
            setDraft(res.data);
            setStep('review');
        } catch (err: any) {
            iosAlert(getError(err));
        } finally {
            setLoading(false);
        }
    };

    const viewExisting = async (versionId: string) => {
        setLoading(true);
        try {
            const res = await api.get(`/teacher/syllabus-versions/${versionId}`);
            setDraft(res.data);
            setStep('review');
        } catch (err: any) {
            iosAlert(getError(err));
        } finally {
            setLoading(false);
        }
    };

    const refreshDraft = async () => {
        if (!draft?.id) return;
        const res = await api.get(`/teacher/syllabus-versions/${draft.id}`);
        setDraft(res.data);
    };

    const approveAll = async () => {
        if (!draft?.id) return;
        setLoading(true);
        try {
            const res = await api.post(`/teacher/syllabus-versions/${draft.id}/approve-all`);
            setDraft(res.data);
        } catch (err: any) {
            iosAlert(getError(err));
        } finally {
            setLoading(false);
        }
    };

    const publish = async (acknowledgeWarnings = false) => {
        if (!draft?.id) return;
        setLoading(true);
        try {
            const res = await api.post(
                `/teacher/syllabus-versions/${draft.id}/publish?acknowledgeWarnings=${acknowledgeWarnings}`,
            );
            if (!res.data.published) {
                const proceed = await iosConfirm(
                    `Warnings:\n${res.data.warnings?.join('\n')}\n\nPublish anyway?`,
                );
                if (proceed) await publish(true);
                return;
            }
            iosAlert(`Published as Version ${res.data.versionNumber}`);
            navigate('/teacher');
        } catch (err: any) {
            iosAlert(getError(err));
        } finally {
            setLoading(false);
        }
    };

    const updateTopic = async (topicId: string, patch: { name?: string; approved?: boolean }) => {
        if (!draft?.id) return;
        const res = await api.patch(
            `/teacher/syllabus-versions/${draft.id}/topics/${topicId}`,
            patch,
        );
        setDraft(res.data);
    };

    const deleteTopic = async (topicId: string) => {
        if (!draft?.id || !await iosConfirm('Delete this topic?')) return;
        const res = await api.delete(
            `/teacher/syllabus-versions/${draft.id}/topics/${topicId}`,
        );
        setDraft(res.data);
    };

    const addTopic = async (unitId: string) => {
        const name = await iosPrompt('New topic name');
        if (!name?.trim() || !draft?.id) return;
        const res = await api.post(
            `/teacher/syllabus-versions/${draft.id}/units/${unitId}/topics`,
            { name: name.trim() },
        );
        setDraft(res.data);
    };

    const addUnit = async () => {
        const name = await iosPrompt('New unit name');
        if (!name?.trim() || !draft?.id) return;
        const res = await api.post(`/teacher/syllabus-versions/${draft.id}/units`, {
            name: name.trim(),
        });
        setDraft(res.data);
    };

    const renameUnit = async (unitId: string, current: string) => {
        const name = await iosPrompt('Unit name', current);
        if (!name?.trim() || !draft?.id) return;
        const res = await api.patch(
            `/teacher/syllabus-versions/${draft.id}/units/${unitId}`,
            { name: name.trim() },
        );
        setDraft(res.data);
    };

    const deleteUnit = async (unitId: string) => {
        if (!draft?.id || !await iosConfirm('Delete this unit and all its topics?')) return;
        const res = await api.delete(
            `/teacher/syllabus-versions/${draft.id}/units/${unitId}`,
        );
        setDraft(res.data);
    };

    const moveTopic = async (unit: Unit, topicIndex: number, direction: -1 | 1) => {
        if (!draft?.id) return;
        const newIndex = topicIndex + direction;
        if (newIndex < 0 || newIndex >= unit.topics.length) return;
        const ids = [...unit.topics].sort((a, b) => a.sort_order - b.sort_order).map((t) => t.id);
        [ids[topicIndex], ids[newIndex]] = [ids[newIndex], ids[topicIndex]];
        const res = await api.put(
            `/teacher/syllabus-versions/${draft.id}/units/${unit.id}/reorder-topics`,
            { orderedIds: ids },
        );
        setDraft(res.data);
    };

    const moveUnit = async (unitIndex: number, direction: -1 | 1) => {
        if (!draft?.id) return;
        const sorted = [...draft.units].sort((a, b) => a.sort_order - b.sort_order);
        const newIndex = unitIndex + direction;
        if (newIndex < 0 || newIndex >= sorted.length) return;
        const ids = sorted.map((u) => u.id);
        [ids[unitIndex], ids[newIndex]] = [ids[newIndex], ids[unitIndex]];
        const res = await api.put(
            `/teacher/syllabus-versions/${draft.id}/reorder-units`,
            { orderedIds: ids },
        );
        setDraft(res.data);
    };

    const isReadOnly = draft?.status === 'APPROVED';

    return (
        <div style={styles.page}>
            {loadingText && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.4)', backdropFilter: 'blur(4px)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000,
                }}>
                    <div className="animate-scale-in" style={{
                        background: 'rgba(255, 255, 255, 0.95)', backdropFilter: 'blur(10px)',
                        padding: '32px 40px', borderRadius: '24px', display: 'flex', flexDirection: 'column',
                        alignItems: 'center', gap: '16px', boxShadow: '0 10px 40px rgba(0, 0, 0, 0.15)',
                        maxWidth: '85%', textAlign: 'center'
                    }}>
                        <div className="spinner" style={{ width: '100%', maxWidth: '48px', height: '48px', borderWidth: '4px', borderColor: 'var(--brand-primary) transparent var(--brand-primary) transparent' }} />
                        <div style={{ color: 'var(--text-primary)', fontWeight: 700, fontSize: '1.2rem', marginTop: '8px' }}>
                            {loadingText}
                        </div>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0, maxWidth: '280px', lineHeight: '1.5' }}>
                            Please wait while our AI analyzes and structures your curriculum.
                        </p>
                    </div>
                </div>
            )}
            <h2 style={{ marginTop: 0 }}>Create Class & Syllabus</h2>
            <p style={{ color: '#64748b' }}>
                AI assists — you review and approve before anything reaches students.
            </p>

            <div style={styles.steps}>
                <span style={styles.step(step === 'create')}>1. Class</span>
                <span style={styles.step(step === 'lookup')}>2. Course ID</span>
                <span style={styles.step(step === 'syllabus')}>3. Syllabus</span>
                <span style={styles.step(step === 'review')}>4. Review & Publish</span>
            </div>

            {step === 'create' && (
                <div style={styles.card}>
                    <h3>Step 1: Create Class</h3>
                    <label style={styles.label}>Batch *</label>
                    <input
                        style={styles.input}
                        placeholder="e.g. 2026-2027"
                        value={form.className}
                        onChange={(e) => setForm({ ...form, className: e.target.value })}
                    />
                    <label style={styles.label}>Subject Name (Full Form) *</label>
                    <input
                        style={styles.input}
                        placeholder="e.g. Artificial Intelligence and Machine Learning"
                        value={form.subjectName}
                        onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                    />
                    <label style={styles.label}>Subject Abbreviation *</label>
                    <input
                        style={styles.input}
                        placeholder="e.g. AIML"
                        value={form.subjectCode}
                        onChange={(e) => setForm({ ...form, subjectCode: e.target.value })}
                    />
                    <label style={styles.label}>Section</label>
                    <input
                        style={styles.input}
                        value={form.section}
                        onChange={(e) => setForm({ ...form, section: e.target.value })}
                    />
                    <label style={styles.label}>Year</label>
                    <input
                        style={styles.input}
                        placeholder="2nd Year"
                        value={form.year}
                        onChange={(e) => setForm({ ...form, year: e.target.value })}
                    />
                    <label style={styles.label}>Semester</label>
                    <input
                        style={styles.input}
                        type="number"
                        min={1}
                        max={12}
                        value={form.semester}
                        onChange={(e) => setForm({ ...form, semester: e.target.value })}
                    />
                    <label style={styles.label}>Course ID (optional)</label>
                    <input
                        style={styles.input}
                        placeholder="CS2203"
                        value={form.courseId}
                        onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                    />
                    <button
                        style={styles.btn}
                        disabled={loading || !form.className || !form.subjectName}
                        onClick={createClass}
                    >
                        {loading ? 'Creating...' : 'Continue'}
                    </button>
                    <button style={styles.btnSecondary} onClick={() => navigate('/teacher')}>
                        Cancel
                    </button>
                </div>
            )}

            {step === 'lookup' && (
                <div style={styles.card}>
                    <h3>Step 2: Course ID Lookup</h3>
                    {lookup?.found ? (
                        <>
                            <p style={{ color: '#1d4ed8', lineHeight: 1.5 }}>
                                There is an existing syllabus in our system for Course ID{' '}
                                <strong>{form.courseId}</strong>.
                            </p>
                            {lookup.matches.map((m) => (
                                <div
                                    key={m.id}
                                    style={{
                                        border: '1px solid #e2e8f0',
                                        borderRadius: '8px',
                                        padding: '16px',
                                        marginBottom: '12px',
                                    }}
                                >
                                    <p style={{ margin: '0 0 8px' }}>
                                        <strong>{m.subjectName}</strong> · Version {m.versionNumber}
                                    </p>
                                    <p style={{ margin: 0, fontSize: '14px', color: '#64748b' }}>
                                        {m.totalUnits} units · {m.totalTopics} topics · Updated{' '}
                                        {m.publishedAt
                                            ? new Date(m.publishedAt).toLocaleDateString()
                                            : '—'}
                                    </p>
                                    <div style={{ marginTop: '12px' }}>
                                        <button
                                            style={styles.btn}
                                            onClick={() => useExisting(m.id)}
                                            disabled={loading}
                                        >
                                            Use Existing Syllabus
                                        </button>
                                        <button
                                            style={styles.btnSecondary}
                                            onClick={() => viewExisting(m.id)}
                                        >
                                            View Existing
                                        </button>
                                    </div>
                                </div>
                            ))}
                            <hr />
                            <button
                                style={styles.btnSecondary}
                                onClick={() => setStep('syllabus')}
                            >
                                Upload New Syllabus Instead
                            </button>
                        </>
                    ) : (
                        <>
                            <p style={{ color: '#64748b' }}>
                                No approved syllabus found for this Course ID and subject.
                            </p>
                            <button style={styles.btn} onClick={() => setStep('syllabus')}>
                                Upload Syllabus
                            </button>
                        </>
                    )}
                </div>
            )}

            {step === 'syllabus' && (
                <div style={styles.card}>
                    <h3>Step 3: Upload Syllabus</h3>
                    <p style={{ fontSize: '14px', color: '#64748b' }}>
                        PDF, DOCX, TXT, MD, or images/scans. Original file is stored permanently.
                        AI creates a <strong>draft only</strong> — not visible to students until you
                        publish.
                    </p>
                    <input
                        type="file"
                        accept=".pdf,.docx,.txt,.md,image/*"
                        onChange={(e) => setSyllabusFile(e.target.files?.[0] ?? null)}
                    />
                    <div style={{ marginTop: '16px' }}>
                        <button
                            style={styles.btn}
                            disabled={!syllabusFile || loading}
                            onClick={uploadAndExtract}
                        >
                            {loading ? 'Extracting with AI...' : 'Upload & Extract'}
                        </button>
                        <button style={styles.btnSecondary} onClick={() => setStep('lookup')}>
                            Back
                        </button>
                    </div>
                </div>
            )}

            {step === 'review' && draft && (
                <div style={styles.card}>
                    <h3>
                        Step 4: Verify Syllabus{' '}
                        <span
                            style={{
                                fontSize: '13px',
                                fontWeight: 500,
                                color: '#64748b',
                            }}
                        >
                            (Draft v{draft.version_number} · {draft.status})
                        </span>
                    </h3>

                    {draft.warnings?.length > 0 && (
                        <div
                            style={{
                                background: 'rgba(245, 158, 11, 0.1)',
                                border: '1px solid rgba(245, 158, 11, 0.25)',
                                padding: '12px',
                                borderRadius: '8px',
                                marginBottom: '16px',
                                fontSize: '14px',
                                color: 'var(--text-primary)',
                            }}
                        >
                            <strong>Warnings</strong>
                            <ul style={{ margin: '8px 0 0', paddingLeft: '20px' }}>
                                {draft.warnings.map((w: string) => (
                                    <li key={w}>{w}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {!isReadOnly && (
                        <div style={{ marginBottom: '16px' }}>
                            <button style={styles.btn} onClick={approveAll} disabled={loading}>
                                Approve All Topics
                            </button>
                            <button style={styles.btnSecondary} onClick={addUnit}>
                                + Add Unit
                            </button>
                        </div>
                    )}

                    {[...draft.units]
                        .sort((a, b) => a.sort_order - b.sort_order)
                        .map((unit, unitIndex) => (
                            <div
                                key={unit.id}
                                style={{
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '8px',
                                    padding: '16px',
                                    marginBottom: '16px',
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        flexWrap: 'wrap',
                                        gap: '8px',
                                    }}
                                >
                                    <h4 style={{ margin: 0 }}>{unit.name}</h4>
                                    {!isReadOnly && (
                                        <div>
                                            <button
                                                style={styles.btnSecondary}
                                                onClick={() => moveUnit(unitIndex, -1)}
                                            >
                                                ↑ Unit
                                            </button>
                                            <button
                                                style={styles.btnSecondary}
                                                onClick={() => moveUnit(unitIndex, 1)}
                                            >
                                                ↓ Unit
                                            </button>
                                            <button
                                                style={styles.btnSecondary}
                                                onClick={() => renameUnit(unit.id, unit.name)}
                                            >
                                                Rename
                                            </button>
                                            <button
                                                style={styles.btnSecondary}
                                                onClick={() => deleteUnit(unit.id)}
                                            >
                                                Delete Unit
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <ul style={{ listStyle: 'none', padding: 0, marginTop: '12px' }}>
                                    {[...unit.topics]
                                        .sort((a, b) => a.sort_order - b.sort_order)
                                        .map((topic, topicIndex) => (
                                            <li
                                                key={topic.id}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '8px',
                                                    padding: '8px 0',
                                                    borderBottom: '1px solid #f1f5f9',
                                                    flexWrap: 'wrap',
                                                }}
                                            >
                                                <span
                                                    title={`Confidence ${confidenceLabel(topic.confidence)}`}
                                                    style={{
                                                        width: '100%', maxWidth: '24px',
                                                        color:
                                                            (topic.confidence ?? 100) < 65
                                                                ? '#d97706'
                                                                : '#16a34a',
                                                    }}
                                                >
                                                    {confidenceIcon(topic.confidence)}
                                                </span>
                                                <input
                                                    style={{
                                                        flex: 1,
                                                        minWidth: 'min(200px, 100%)',
                                                        padding: '6px 8px',
                                                        border: '1px solid #e2e8f0',
                                                        borderRadius: '4px',
                                                    }}
                                                    value={topic.name}
                                                    disabled={isReadOnly}
                                                    onChange={(e) =>
                                                        updateTopic(topic.id, {
                                                            name: e.target.value,
                                                        })
                                                    }
                                                />
                                                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                                                    {confidenceLabel(topic.confidence)}
                                                </span>
                                                {!isReadOnly && (
                                                    <>
                                                        <label style={{ fontSize: '13px' }}>
                                                            <input
                                                                type="checkbox"
                                                                checked={topic.approved}
                                                                onChange={(e) =>
                                                                    updateTopic(topic.id, {
                                                                        approved: e.target.checked,
                                                                    })
                                                                }
                                                            />{' '}
                                                            OK
                                                        </label>
                                                        <button
                                                            style={styles.btnSecondary}
                                                            onClick={() =>
                                                                moveTopic(unit, topicIndex, -1)
                                                            }
                                                        >
                                                            ↑
                                                        </button>
                                                        <button
                                                            style={styles.btnSecondary}
                                                            onClick={() =>
                                                                moveTopic(unit, topicIndex, 1)
                                                            }
                                                        >
                                                            ↓
                                                        </button>
                                                        <button
                                                            style={styles.btnSecondary}
                                                            onClick={() => deleteTopic(topic.id)}
                                                        >
                                                            ×
                                                        </button>
                                                    </>
                                                )}
                                            </li>
                                        ))}
                                </ul>
                                {!isReadOnly && (
                                    <button
                                        style={{ ...styles.btnSecondary, marginTop: '8px' }}
                                        onClick={() => addTopic(unit.id)}
                                    >
                                        + Add Topic
                                    </button>
                                )}
                            </div>
                        ))}

                    {!isReadOnly && draft.status !== 'APPROVED' && (
                        <div style={{ marginTop: '20px' }}>
                            <button
                                style={{ ...styles.btn, background: '#16a34a' }}
                                onClick={() => publish(false)}
                                disabled={loading}
                            >
                                Publish Syllabus
                            </button>
                            <button style={styles.btnSecondary} onClick={() => refreshDraft()}>
                                Refresh
                            </button>
                            <button style={styles.btnSecondary} onClick={() => navigate('/teacher')}>
                                Save draft & exit
                            </button>
                        </div>
                    )}

                    {isReadOnly && (
                        <button style={styles.btn} onClick={() => navigate('/teacher')}>
                            Back to dashboard
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
