type PriorityBadgeProps = {
  value?: string;
};

const colors: Record<string, string> = {
  LOW: '#64748b',
  MEDIUM: '#0f766e',
  HIGH: '#ea580c',
  VERY_HIGH: '#b91c1c',
};

export default function PriorityBadge({ value = 'MEDIUM' }: PriorityBadgeProps) {
  return (
    <span style={{
      padding: '4px 10px',
      borderRadius: '999px',
      fontSize: '0.72rem',
      fontWeight: 800,
      color: 'white',
      background: colors[value] || colors.MEDIUM,
      textTransform: 'uppercase',
      letterSpacing: '0.04em'
    }}>
      {value}
    </span>
  );
}
