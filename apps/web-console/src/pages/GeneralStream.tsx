import { iosAlert } from '../utils/iosAlerts';
import { useEffect, useMemo, useState, useRef } from 'react';
import { authStore } from '../store';
import { createPortal } from 'react-dom';
import { useParams, useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import api from '../api';
import PostCard from '../components/general/PostCard';
import FileUpload from '../components/common/FileUpload';
import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

const initialPost = {
  type: 'ANNOUNCEMENT',
  title: '',
  content: '',
  allow_comments: true,
  poll_options: '',
};

export default function GeneralStream() {
  const { classId } = useParams();
  const { user } = authStore();
  const isTeacher = user?.role === 'teacher';
  const [posts, setPosts] = useState<any[]>([]);
  const [draft, setDraft] = useState(initialPost);
  const [files, setFiles] = useState<FileList | null>(null);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postToDelete, setPostToDelete] = useState<string | null>(null);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const typeDropdownRef = useRef<HTMLDivElement>(null);

  const [activeCommentsPostId, setActiveCommentsPostId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'comments' | 'likes'>('comments');
  const [comments, setComments] = useState<any[]>([]);
  const [reactions, setReactions] = useState<any[]>([]);
  const location = useLocation();
  const highlightId = new URLSearchParams(location.search).get('highlight');

  useEffect(() => {
    if (highlightId && posts.length > 0) {
      setTimeout(() => {
        const el = document.getElementById(`post-${highlightId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
    }
  }, [highlightId, posts]);
  const [newComment, setNewComment] = useState('');

  const resolvedClassId = useMemo(() => classId ?? '', [classId]);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [sliderStyle, setSliderStyle] = useState({ left: 0, width: 0, opacity: 0 });

  useEffect(() => {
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
  }, [activeTab]);

  const load = async () => {
    if (!resolvedClassId) return;
    setLoading(true);
    try {
      const res = await api.get(`/general/posts/${resolvedClassId}`);
      setPosts(res.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [resolvedClassId]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(event.target as Node)) {
        setShowTypeDropdown(false);
      }
    };
    if (showTypeDropdown) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showTypeDropdown]);

  const createPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim() || !draft.content.trim()) {
      iosAlert('Please provide both a title and content for the post.');
      return;
    }
    
    try {
      if (editingPostId) {
        await api.put(`/general/posts/${editingPostId}`, {
          title: draft.title,
          content: draft.content,
          allow_comments: draft.allow_comments,
        });
        iosAlert('Post updated successfully!');
      } else {
        const res = await api.post('/general/posts', {
          class_id: resolvedClassId,
          type: draft.type,
          title: draft.title,
          content: draft.content,
          allow_comments: draft.allow_comments,
        });

        const postId = res.data?.id;
        if (postId && files && files.length > 0) {
          for (let i = 0; i < files.length; i++) {
            const formData = new FormData();
            formData.append('file', files[i]);
            const uploadRes = await api.post('/general/upload', formData);
            await api.post(`/general/posts/${postId}/attachments`, uploadRes.data);
          }
        }
        iosAlert('Post published successfully!');
      }

      setDraft(initialPost);
      setFiles(null);
      setEditingPostId(null);
      load();
    } catch (err: any) {
      console.error(err);
      const msg = err.response?.data?.error?.message || err.response?.data?.error || err.response?.data?.message || err.message || 'We could not publish your post. Please try again.';
      iosAlert(`Oops! ${msg}`);
    }
  };

  const editPost = (post: any) => {
    setDraft({
      type: post.type,
      title: post.title,
      content: post.content,
      allow_comments: post.allow_comments,
      poll_options: '',
    });
    setEditingPostId(post.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deletePost = async () => {
    if (!postToDelete) return;
    try {
      await api.delete(`/general/posts/${postToDelete}`);
      setPosts(posts.filter(p => p.id !== postToDelete));
      setPostToDelete(null);
      iosAlert('Post has been deleted.');
    } catch (err) {
      console.error(err);
      iosAlert('We could not delete this post. Please try again later.');
      setPostToDelete(null);
    }
  };

  const handleReact = async (postId: string, reactionType: string) => {
    try {
      await api.post(`/general/posts/${postId}/reactions`, { reaction_type: reactionType });
      load();
    } catch (err: any) {
      console.error(err);
    }
  };

  const openComments = async (postId: string) => {
    setActiveCommentsPostId(postId);
    setActiveTab('comments');
    try {
      const [commentsRes, reactionsRes] = await Promise.all([
        api.get(`/general/posts/${postId}/comments`),
        api.get(`/general/posts/${postId}/reactions`)
      ]);
      setComments(commentsRes.data || []);
      setReactions(reactionsRes.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const closeComments = () => {
    setActiveCommentsPostId(null);
    setComments([]);
    setReactions([]);
    setNewComment('');
  };

  const addComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !activeCommentsPostId) return;
    try {
      await api.post(`/general/posts/${activeCommentsPostId}/comments`, { content: newComment });
      setNewComment('');
      const res = await api.get(`/general/posts/${activeCommentsPostId}/comments`);
      setComments(res.data || []);
      load();
    } catch (err) {
      console.error(err);
    }
  };

  const pinPost = async (postId: string) => {
    try {
      const post = posts.find(p => p.id === postId);
      await api.put(`/general/posts/${postId}`, { is_pinned: !post?.is_pinned });
      load();
      iosAlert(post?.is_pinned ? 'Post unpinned.' : 'Post pinned to top!');
    } catch (err) {
      console.error(err);
      iosAlert('Could not pin the post. Please try again.');
    }
  };

  const starPost = async (postId: string, title: string, unit: string) => {
    try {
      await api.post('/general/star', { post_id: postId, title, unit, class_id: resolvedClassId });
      iosAlert(`Successfully starred "${title}" to ${unit}!`);
    } catch (err) {
      console.error(err);
      iosAlert('Failed to star the post. It might already be starred.');
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'grid', gap: '20px' }}>


      {isTeacher && (
        <section className="card" style={{ padding: '22px' }}>
          <h2 style={{ marginBottom: '12px' }}>Class Stream</h2>
          <form onSubmit={createPost} style={{ display: 'grid', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '12px' }}>
            <div ref={typeDropdownRef} style={{ position: 'relative' }}>
              <div 
                className="input-field" 
                onClick={() => !editingPostId && setShowTypeDropdown(!showTypeDropdown)}
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between', 
                  cursor: editingPostId ? 'not-allowed' : 'pointer', 
                  opacity: editingPostId ? 0.7 : 1,
                  userSelect: 'none'
                }}
              >
                <span>
                  {draft.type === 'ANNOUNCEMENT' ? 'Announcement' : 
                   draft.type === 'STUDY_MATERIAL' ? 'Study Material' : 
                   draft.type === 'REMINDER' ? 'Reminder' : 
                   draft.type === 'QUESTION_OF_DAY' ? 'Question of the Day' : 'Select Type'}
                </span>
                <ChevronDown size={18} style={{ transform: showTypeDropdown ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
              </div>
              
              {showTypeDropdown && !editingPostId && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: '8px',
                  background: 'var(--bg-secondary)',
                  borderRadius: '12px',
                  boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                  border: '1px solid var(--border-color)',
                  zIndex: 50,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  animation: 'fadeIn 0.2s ease-out'
                }}>
                  {[
                    { value: 'ANNOUNCEMENT', label: 'Announcement' },
                    { value: 'STUDY_MATERIAL', label: 'Study Material' },
                    { value: 'REMINDER', label: 'Reminder' },
                    { value: 'QUESTION_OF_DAY', label: 'Question of the Day' }
                  ].map(option => (
                    <div 
                      key={option.value}
                      onClick={() => { setDraft({ ...draft, type: option.value }); setShowTypeDropdown(false); }}
                      style={{
                        padding: '12px 16px',
                        cursor: 'pointer',
                        background: draft.type === option.value ? 'var(--brand-primary)' : 'transparent',
                        color: draft.type === option.value ? 'white' : 'var(--text-primary)',
                        fontSize: '0.95rem',
                        transition: 'background 0.2s',
                        fontWeight: draft.type === option.value ? 600 : 400
                      }}
                      onMouseOver={(e) => { if (draft.type !== option.value) e.currentTarget.style.backgroundColor = 'var(--bg-hover)' }}
                      onMouseOut={(e) => { if (draft.type !== option.value) e.currentTarget.style.backgroundColor = 'transparent' }}
                    >
                      {option.label}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <label className="glass" style={{ padding: '12px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <span style={{ fontSize: '0.9rem' }}>Allow comments</span>
              <input type="checkbox" checked={draft.allow_comments} onChange={(e) => setDraft({ ...draft, allow_comments: e.target.checked })} />
            </label>
          </div>
          <input className="input-field" placeholder="Title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <textarea className="input-field" rows={5} placeholder="Write a message for the class" value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} />
          <FileUpload label={files && files.length > 0 ? `${files.length} file(s) selected` : 'Attach material'} multiple onChange={setFiles} />
          <div style={{ display: 'flex', gap: '12px' }}>
            <button className="btn-primary" type="submit">{editingPostId ? 'Update post' : 'Publish post'}</button>
            {editingPostId && (
              <button type="button" className="btn-secondary" onClick={() => { setEditingPostId(null); setDraft(initialPost); }}>Cancel</button>
            )}
          </div>
        </form>
      </section>
      )}

      <section style={{ display: 'grid', gap: '16px' }}>
        {loading ? (showSkeleton ? <ListSkeleton count={3} /> : null) : posts.length === 0 ? (
          <div className="card" style={{ padding: '24px', color: 'var(--text-secondary)' }}>No posts yet.</div>
        ) : (
          posts.map((post) => (
            <div 
              key={post.id} 
              id={`post-${post.id}`} 
              className={highlightId === String(post.id) ? 'highlight-blink' : ''}
              style={{ borderRadius: '12px' }}
            >
              <PostCard 
                post={post} 
                onReact={handleReact} 
                onOpenComments={openComments} 
                onStar={isTeacher ? starPost : undefined} 
                onEdit={isTeacher ? editPost : undefined}
                onDelete={isTeacher ? (id) => setPostToDelete(id) : undefined}
                onTogglePin={isTeacher ? pinPost : undefined}
              />
            </div>
          ))
        )}
      </section>

      {activeCommentsPostId && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }}>
          <div className="card animate-fade-in" style={{ width: '100%', maxWidth: '550px', display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '85vh', padding: 0, overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px 0 24px' }}>
              <h3 style={{ margin: 0 }}>Post Activity</h3>
              <button className="btn-secondary" onClick={closeComments} style={{ padding: '6px 12px', fontSize: '0.85rem' }}>Close</button>
            </div>
            
            <div style={{ padding: '16px 24px 0 24px', display: 'flex', justifyContent: 'center' }}>
              <div ref={tabsRef} style={{ display: 'inline-flex', width: 'max-content', background: 'var(--bg-secondary)', padding: '6px', borderRadius: '16px', maxWidth: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', msOverflowStyle: 'none', gap: '8px', position: 'relative' }}>
                <div style={{
                  position: 'absolute', top: 6, height: 'calc(100% - 12px)', left: sliderStyle.left, width: sliderStyle.width, opacity: sliderStyle.opacity,
                  background: 'var(--brand-primary)', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', transition: 'all 0.4s cubic-bezier(0.25, 1, 0.3, 1)', zIndex: 0
                }} />
                <button data-active={activeTab === 'comments'} onClick={() => setActiveTab('comments')} style={{ position: 'relative', zIndex: 1, padding: '8px 16px', borderRadius: '12px', background: 'transparent', color: activeTab === 'comments' ? '#ffffff' : 'var(--text-secondary)', border: 'none', cursor: 'pointer', fontWeight: 600, transition: 'color 0.3s ease', whiteSpace: 'nowrap' }}>Comments ({comments.length})</button>
                <button data-active={activeTab === 'likes'} onClick={() => setActiveTab('likes')} style={{ position: 'relative', zIndex: 1, padding: '8px 16px', borderRadius: '12px', background: 'transparent', color: activeTab === 'likes' ? '#ffffff' : 'var(--text-secondary)', border: 'none', cursor: 'pointer', fontWeight: 600, transition: 'color 0.3s ease', whiteSpace: 'nowrap' }}>Likes ({reactions.length})</button>
              </div>
            </div>
            
            <div style={{ overflowY: 'auto', flex: 1, padding: '0 24px 20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {activeTab === 'comments' ? (
                <>
                  {comments.length === 0 ? (
                    <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '20px' }}>No comments yet. Be the first to start the discussion!</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {comments.map(c => (
                        <div key={c.id} className="animate-slide-in" style={{ display: 'flex', gap: '12px', background: 'var(--bg-tertiary)', padding: '16px', borderRadius: '12px' }}>
                          <div style={{ width: '100%', maxWidth: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--brand-primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', flexShrink: 0 }}>
                            {c.users?.full_name?.charAt(0)?.toUpperCase() || 'U'}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                              <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{c.users?.full_name || 'Unknown User'}</span>
                              <small style={{ color: 'var(--text-muted)' }}>{new Date(c.created_at).toLocaleDateString()}</small>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', lineHeight: '1.4' }}>{c.content}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  {reactions.length === 0 ? (
                    <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '20px' }}>No likes yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {reactions.map(r => (
                        <div key={r.id} className="animate-slide-in" style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--bg-tertiary)', padding: '12px 16px', borderRadius: '12px' }}>
                          <div style={{ width: '100%', maxWidth: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'var(--brand-secondary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                            {r.users?.full_name?.charAt(0)?.toUpperCase() || 'U'}
                          </div>
                          <div style={{ flex: 1, fontWeight: 600 }}>{r.users?.full_name || 'Unknown User'}</div>
                          <div style={{ fontSize: '1.2rem' }}>{r.reaction_type}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {activeTab === 'comments' && (
              <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                <form onSubmit={addComment} style={{ display: 'flex', gap: '12px' }}>
                  <input 
                    className="input-field" 
                    style={{ flex: 1 }} 
                    placeholder="Write a comment..." 
                    value={newComment} 
                    onChange={e => setNewComment(e.target.value)} 
                  />
                  <button type="submit" className="btn-primary" disabled={!newComment.trim()}>Post</button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
      {postToDelete && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '20px' }} className="animate-fade-in">
          <div className="glass" style={{ width: '100%', maxWidth: '320px', borderRadius: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            <div style={{ padding: '24px 20px 20px' }}>
              <h3 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', fontWeight: 600 }}>Delete Post?</h3>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>This action cannot be undone. Are you sure you want to delete this post from the stream?</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', borderTop: '1px solid var(--glass-border)' }}>
              <button 
                onClick={deletePost}
                style={{ padding: '16px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--glass-border)', color: 'var(--error)', fontSize: '1rem', fontWeight: 600, cursor: 'pointer' }}
              >
                Delete
              </button>
              <button 
                onClick={() => setPostToDelete(null)}
                style={{ padding: '16px', background: 'transparent', border: 'none', color: 'var(--brand-primary)', fontSize: '1rem', fontWeight: 500, cursor: 'pointer' }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
