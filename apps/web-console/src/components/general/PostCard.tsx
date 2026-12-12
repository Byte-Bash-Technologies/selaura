import { iosAlert } from '../../utils/iosAlerts';
import { useState, useRef, useEffect } from 'react';
import { MessageCircle, Pin, MoreHorizontal, ThumbsUp, Star } from 'lucide-react';
import api from '../../api';

type PostCardProps = {
  post: any;
  onOpenComments?: (postId: string) => void;
  onTogglePin?: (postId: string) => void;
  onReact?: (postId: string, reactionType: string) => void;
  onStar?: (postId: string, title: string, unit: string) => void;
  onEdit?: (post: any) => void;
  onDelete?: (postId: string) => void;
};

const postLabels: Record<string, string> = {
  ANNOUNCEMENT: 'Announcement',
  STUDY_MATERIAL: 'Study Material',
  REMINDER: 'Reminder',
  POLL: 'Poll',
  QUESTION_OF_DAY: 'Question of the Day',
};

export default function PostCard({ post, onOpenComments, onTogglePin, onReact, onStar, onEdit, onDelete }: PostCardProps) {
  const attachments = post.post_attachments ?? post.attachments ?? [];
  const comments = post.post_comments?.[0]?.count ?? post.comment_count ?? 0;
  const reactions = post.post_reactions?.[0]?.count ?? post.reaction_count ?? 0;
  const [isAnimatingReaction, setIsAnimatingReaction] = useState(false);
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        setShowUnitModal(false);
      }
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    if (showUnitModal || showMenu) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showUnitModal, showMenu]);

  const units = ['Unit I', 'Unit II', 'Unit III', 'Unit IV', 'Unit V'];

  const handleReactClick = () => {
    setIsAnimatingReaction(true);
    onReact?.(post.id, 'LIKE');
    setTimeout(() => setIsAnimatingReaction(false), 400); // Duration of the animation
  };

  const [pollData, setPollData] = useState<{ options: any[], has_voted: boolean, voted_option_id: string | null } | null>(null);
  const [isVoting, setIsVoting] = useState(false);

  useEffect(() => {
    if (post.type === 'POLL') {
      api.get(`/general/posts/${post.id}/poll-results`).then(res => {
        setPollData(res.data);
      }).catch(err => console.error(err));
    }
  }, [post]);

  const handleVote = async (optionId: string) => {
    if (isVoting || pollData?.has_voted) return;
    setIsVoting(true);
    try {
      await api.post(`/general/polls/${optionId}/vote`);
      const res = await api.get(`/general/posts/${post.id}/poll-results`);
      setPollData(res.data);
    } catch (err: any) {
      const message = err.response?.data?.message || err.response?.data?.error?.message || '';
      const isAlreadyVoted = typeof message === 'string' && message.toLowerCase().includes('already voted');
      // If user already voted (e.g. race condition or stale state), silently refresh results
      if (isAlreadyVoted) {
        try {
          const res = await api.get(`/general/posts/${post.id}/poll-results`);
          setPollData(res.data);
        } catch (_) { /* ignore */ }
      } else {
        console.error('Vote error:', err.response?.data || err);
        iosAlert(typeof message === 'string' && message ? message : 'Failed to vote. Please try again.');
      }
    } finally {
      setIsVoting(false);
    }
  };

  const renderPoll = () => {
    if (post.type !== 'POLL' || !pollData) return null;
    
    // Safely extract options array, falling back if the API format is unexpected
    const options = Array.isArray(pollData.options) ? pollData.options : (Array.isArray(pollData) ? pollData : []);
    if (!options || options.length === 0) return null;

    const totalVotes = options.reduce((sum: number, opt: any) => sum + (opt.poll_votes?.[0]?.count || 0), 0);
    
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
        {options.map((opt: any) => {
          const votes = opt.poll_votes?.[0]?.count || 0;
          const percentage = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
          const isVoted = pollData.voted_option_id === opt.id;
          
          return (
            <div key={opt.id} style={{ position: 'relative' }}>
              <button
                disabled={pollData.has_voted || isVoting}
                onClick={() => handleVote(opt.id)}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  border: isVoted ? '1px solid var(--brand-primary)' : '1px solid var(--border-color)',
                  background: 'transparent',
                  textAlign: 'left',
                  cursor: pollData.has_voted ? 'default' : 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: isVoted ? 'var(--brand-primary)' : 'var(--text-primary)',
                  fontWeight: isVoted ? 600 : 400,
                  zIndex: 1
                }}
              >
                {pollData.has_voted && (
                  <div style={{
                    position: 'absolute',
                    top: 0, left: 0, bottom: 0,
                    width: `${percentage}%`,
                    backgroundColor: isVoted ? 'rgba(37, 99, 235, 0.15)' : 'var(--bg-tertiary)',
                    zIndex: -1,
                    transition: 'width 0.5s ease-out'
                  }} />
                )}
                <span>{opt.option_text}</span>
                {pollData.has_voted && <span>{percentage}%</span>}
              </button>
            </div>
          );
        })}
        {pollData.has_voted && (
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
          </div>
        )}
      </div>
    );
  };

  return (
    <article className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', position: 'relative' }}>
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
                onStar?.(post.id, post.title, unit);
                setShowUnitModal(false);
              }}
            >
              {unit}
            </button>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
            <span style={{
              padding: '4px 10px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800,
              background: 'var(--brand-gradient)', color: 'white', textTransform: 'uppercase', letterSpacing: '0.04em'
            }}>
              {postLabels[post.type] ?? post.type}
            </span>
            {post.is_pinned && <span style={{ color: 'var(--warning)', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Pin size={14} /> Pinned</span>}
          </div>
          <h3 style={{ fontSize: '1.05rem', marginBottom: '4px' }}>{post.title}</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', whiteSpace: 'pre-wrap' }}>{post.content}</p>
          {renderPoll()}
        </div>
        <div style={{ display: 'flex', gap: '6px', alignSelf: 'flex-start', position: 'relative' }}>
          {onStar && (
            <button className="btn-secondary" onClick={() => setShowUnitModal(true)} style={{ padding: '8px', color: selectedUnit ? 'var(--brand-primary)' : 'var(--warning)' }} title="Star to Important Topics">
              <Star size={16} />
            </button>
          )}
          <button className="btn-secondary" onClick={() => setShowMenu(!showMenu)} style={{ padding: '8px' }}>
            <MoreHorizontal size={16} />
          </button>

          {showMenu && (
            <div ref={menuRef} style={{ position: 'absolute', top: '100%', right: 0, marginTop: '8px', background: 'var(--bg-secondary)', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', zIndex: 20, display: 'flex', flexDirection: 'column', border: '1px solid var(--border-color)', minWidth: 'min(140px, 100%)', overflow: 'hidden' }}>
              {onTogglePin && (
                 <button onClick={() => { onTogglePin(post.id); setShowMenu(false); }} style={{ padding: '10px 16px', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                   {post.is_pinned ? 'Unpin post' : 'Pin to top'}
                 </button>
              )}
              {onEdit && (
                 <button onClick={() => { onEdit(post); setShowMenu(false); }} style={{ padding: '10px 16px', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                   Edit post
                 </button>
              )}
              {onDelete && (
                 <button onClick={() => { onDelete(post.id); setShowMenu(false); }} style={{ padding: '10px 16px', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', color: 'var(--error)', fontSize: '0.85rem', borderTop: '1px solid var(--border-color)' }}>
                   Delete post
                 </button>
              )}
            </div>
          )}
        </div>
      </div>

      {attachments.length > 0 && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {attachments.map((attachment: any) => (
            <a key={attachment.id ?? attachment.file_url} href={attachment.file_url} target="_blank" rel="noreferrer" className="glass" style={{
              padding: '8px 12px', borderRadius: '999px', color: 'var(--text-primary)', textDecoration: 'none', fontSize: '0.82rem',
              maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-block'
            }}>
              {attachment.file_name ?? 'Attachment'}
            </a>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
          <button 
            onClick={handleReactClick}
            className={`reaction-btn ${isAnimatingReaction ? 'animate-pop' : ''}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            <ThumbsUp size={14} /> {reactions}
          </button>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><MessageCircle size={14} /> {comments}</span>
        </div>
        <button className="btn-primary" onClick={() => onOpenComments?.(post.id)} style={{ padding: '8px 14px' }}>
          View discussion
        </button>
      </div>
    </article>
  );
}
