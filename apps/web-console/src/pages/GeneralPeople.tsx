import { iosAlert } from '../utils/iosAlerts';
import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import { authStore } from '../store';
import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

export default function GeneralPeople() {
  const { classId } = useParams();
  const navigate = useNavigate();
  const { user } = authStore();
  const isTeacher = user?.role === 'teacher';
  const [people, setPeople] = useState<any>(null);
  const [classCode, setClassCode] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const resolvedClassId = useMemo(() => classId ?? '', [classId]);

  const load = async () => {
    setLoading(true);
    const promises = [
      api.get(`/classes/${resolvedClassId}/people`),
    ];
    if (isTeacher) {
      promises.push(api.get(`/classes/${resolvedClassId}/class-code`).catch(() => ({ data: { class_code: '' } } as any)));
    }
    const [peopleRes, codeRes] = await Promise.all(promises);
    setPeople(peopleRes.data);
    if (isTeacher && codeRes) {
      setClassCode(codeRes.data.class_code || '');
    }
    setLoading(false);
  };

  useEffect(() => {
    if (resolvedClassId) load();
  }, [resolvedClassId]);

  const addTeacher = async () => {
    try {
      await api.post(`/classes/${resolvedClassId}/teachers`, { email: teacherEmail });
      setTeacherEmail('');
      iosAlert('Co-teacher added successfully!');
      load();
      window.dispatchEvent(new Event('dashboard-invalidate'));
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.response?.data?.message || 'Failed to add co-teacher';
      iosAlert(msg);
    }
  };

  const inviteStudent = async () => {
    try {
      await api.post(`/classes/${resolvedClassId}/invite-students`, { email: studentEmail });
      setStudentEmail('');
      iosAlert('Student invited successfully!');
      load();
      window.dispatchEvent(new Event('dashboard-invalidate'));
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.response?.data?.message || 'Failed to invite student';
      iosAlert(msg);
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'grid', gap: '20px' }}>

      {!isTeacher && (
        <div style={{ padding: '0 8px' }}>
          <h2>People</h2>
        </div>
      )}

      {isTeacher && (
        <section className="card" style={{ padding: '22px', display: 'grid', gap: '12px' }}>
          <h2>People</h2>
          <div className="glass" style={{ padding: '14px', borderRadius: '12px' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Class code</div>
            <strong style={{ fontSize: '1.4rem', letterSpacing: '0.12em' }}>{classCode || 'Pending'}</strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '12px' }}>
            <input className="input-field" placeholder="Co-teacher email" value={teacherEmail} onChange={(e) => setTeacherEmail(e.target.value)} />
            <button className="btn-primary" onClick={addTeacher}>Add co-teacher</button>
            <input className="input-field" placeholder="Student email" value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} />
            <button className="btn-primary" onClick={inviteStudent}>Invite student</button>
          </div>
        </section>
      )}

      {loading ? (showSkeleton ? <ListSkeleton /> : null) : (
        <section style={{ display: 'grid', gap: '16px', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))' }}>
          <div className="card">
            <h3 style={{ marginBottom: '12px' }}>Teachers</h3>
            <div style={{ display: 'grid', gap: '10px' }}>
              {people?.teachers?.length ? people.teachers.map((entry: any) => {
                const targetUserId = entry.teacher_id || entry.user_id;
                return (
                  <div key={entry.id ?? entry.teacher_id} className="glass" style={{ padding: '10px 12px', borderRadius: '10px' }}>
                    <span 
                      className={targetUserId ? "hover-underline" : ""}
                      onClick={() => targetUserId && navigate(`/${user?.role}/user/${targetUserId}`)}
                      style={{ cursor: targetUserId ? 'pointer' : 'default', color: 'var(--brand-primary)' }}
                    >
                      {entry.users?.full_name || entry.full_name || entry.users?.email || 'Teacher'}
                    </span>
                  </div>
                );
              }) : <span style={{ color: 'var(--text-secondary)' }}>No co-teachers yet.</span>}
            </div>
          </div>
          <div className="card">
            <h3 style={{ marginBottom: '12px' }}>Students</h3>
            <div style={{ display: 'grid', gap: '10px' }}>
              {people?.students?.length ? people.students.map((entry: any) => {
                const targetUserId = entry.student_id || entry.user_id;
                return (
                  <div key={entry.id ?? entry.student_id} className="glass" style={{ padding: '10px 12px', borderRadius: '10px' }}>
                    <span 
                      className={targetUserId ? "hover-underline" : ""}
                      onClick={() => targetUserId && navigate(`/${user?.role}/user/${targetUserId}`)}
                      style={{ cursor: targetUserId ? 'pointer' : 'default', color: 'var(--brand-primary)' }}
                    >
                      {entry.users?.full_name || entry.full_name || entry.users?.email || 'Student'}
                    </span>
                  </div>
                );
              }) : <span style={{ color: 'var(--text-secondary)' }}>No students yet.</span>}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
