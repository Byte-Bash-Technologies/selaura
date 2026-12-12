import PriorityBadge from './PriorityBadge';

type ExamTopicCardProps = {
  topic: any;
  onToggleComplete?: (topicId: string, completed: boolean) => void;
};

export default function ExamTopicCard({ topic, onToggleComplete }: ExamTopicCardProps) {
  const importance = topic.exam_topic_weightage?.[0]?.importance || topic.importance || 'MEDIUM';
  const completed = topic.completed ?? topic.student_exam_progress?.[0]?.completed ?? false;

  return (
    <div className="card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <h4 style={{ fontSize: '1rem', marginBottom: '6px' }}>{topic.title}</h4>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>{topic.description}</p>
        </div>
        <PriorityBadge value={importance} />
      </div>

      <button className={completed ? 'btn-secondary' : 'btn-primary'} onClick={() => onToggleComplete?.(topic.id, !completed)} style={{ padding: '8px 12px', alignSelf: 'flex-start' }}>
        {completed ? 'Marked complete' : 'Mark complete'}
      </button>
    </div>
  );
}
