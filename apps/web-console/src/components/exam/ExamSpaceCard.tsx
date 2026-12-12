import { CalendarDays, Layers3, Archive } from 'lucide-react';
import { Link } from 'react-router-dom';
import CountdownWidget from './CountdownWidget';
import { authStore } from '../../store';

type ExamSpaceCardProps = {
  classId: string;
  examSpace: any;
};

export default function ExamSpaceCard({ classId, examSpace }: ExamSpaceCardProps) {
  const { user } = authStore();
  const role = user?.role || 'student';
  const path = `/${role}/general/${classId}/exam-mode/${examSpace.id}`;

  return (
    <article className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
        <div>
          <h3 style={{ fontSize: '1.05rem', marginBottom: '4px' }}>{examSpace.title}</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{examSpace.description}</p>
        </div>
        {examSpace.is_archived && <span className="glass" style={{ padding: '6px 10px', borderRadius: '999px', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Archive size={14} /> Archived</span>}
      </div>

      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><CalendarDays size={14} /> {new Date(examSpace.exam_date).toLocaleDateString()}</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><Layers3 size={14} /> {examSpace.topic_count ?? 0} topics</span>
      </div>

      <CountdownWidget targetDate={examSpace.exam_date} />

      <Link to={path} className="btn-primary" style={{ textDecoration: 'none', padding: '10px 14px', textAlign: 'center' }}>
        Open exam space
      </Link>
    </article>
  );
}
