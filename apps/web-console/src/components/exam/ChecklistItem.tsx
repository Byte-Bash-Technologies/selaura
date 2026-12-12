type ChecklistItemProps = {
  topic: any;
  completed: boolean;
  onToggle?: (topicId: string, completed: boolean) => void;
};

export default function ChecklistItem({ topic, completed, onToggle }: ChecklistItemProps) {
  return (
    <label className="card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
      <input
        type="checkbox"
        checked={completed}
        onChange={(e) => onToggle?.(topic.id, e.target.checked)}
        style={{ width: '100%', maxWidth: '18px', height: '18px' }}
      />
      <div style={{ flex: 1 }}>
        <strong style={{ display: 'block', marginBottom: '4px' }}>{topic.title}</strong>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.84rem' }}>{topic.description}</span>
      </div>
      <span style={{ color: completed ? 'var(--success)' : 'var(--warning)', fontWeight: 700, fontSize: '0.8rem' }}>
        {completed ? 'Done' : 'Pending'}
      </span>
    </label>
  );
}
