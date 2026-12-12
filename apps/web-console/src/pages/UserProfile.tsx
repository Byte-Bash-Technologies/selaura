import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, Building2, Calendar, User, Phone, MapPin, BookOpen, Key, Edit2, Save, X, Hash, IdCard, ListOrdered, GraduationCap } from 'lucide-react';
import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import SpriteAvatar from '../components/ui/SpriteAvatar';
import api from '../api';
import { authStore } from '../store';
import { iosAlert } from '../utils/iosAlerts';
import PhoneInput from 'react-phone-number-input';
import 'react-phone-number-input/style.css';

export default function UserProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = authStore(state => state.user);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  
  // Edit state
  const [isEditing, setIsEditing] = useState(false);
  const [showAvatarSelect, setShowAvatarSelect] = useState(false);
  const [editForm, setEditForm] = useState({ 
    full_name: '', avatar_no: 1,
    phone_number: '', date_of_birth: '', gender: '', address: '', bio: '',
    register_number: '', roll_number: '', year_section: ''
  });
  const [saving, setSaving] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  useEffect(() => {
    api.get(`/institution/users/${id}`)
      .then(res => {
        setUser(res.data);
        setEditForm({ 
          full_name: res.data.full_name || '', 
          avatar_no: res.data.avatar_no || 1,
          phone_number: res.data.phone_number || '',
          date_of_birth: res.data.date_of_birth || '',
          gender: res.data.gender || '',
          address: res.data.address || '',
          bio: res.data.bio || '',
          register_number: res.data.register_number || '',
          roll_number: res.data.roll_number || '',
          year_section: res.data.year_section || ''
        });
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return showSkeleton ? <PageSkeleton /> : null;

  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-secondary)' }}>
        User not found.
      </div>
    );
  }

  const roleColors: Record<string, string> = {
    admin: '#F97316',
    teacher: '#3B82F6',
    student: '#10B981',
    institution: '#F59E0B'
  };

  const roleLevels: Record<string, number> = { institution: 5, admin: 4, teacher: 2, student: 1 };
  const reqLevel = currentUser ? roleLevels[currentUser.role] || 0 : 0;
  const targetLevel = user ? roleLevels[user.role] || 0 : 0;
  const canEdit = currentUser && (currentUser.id === id || reqLevel >= targetLevel);

  const handleSave = async () => {
    try {
      setSaving(true);
      const payload: any = { 
        full_name: editForm.full_name, 
        avatar_no: editForm.avatar_no,
        phone_number: editForm.phone_number || null,
        date_of_birth: editForm.date_of_birth || null, // Fix for date bug
        gender: editForm.gender,
        address: editForm.address,
        bio: editForm.bio,
        register_number: editForm.register_number,
        roll_number: editForm.roll_number,
        year_section: editForm.year_section
      };
      
      await api.patch(`/auth/users/${id}`, payload);
      setUser({ ...user, ...payload });
      setIsEditing(false);
      setShowAvatarSelect(false);
      iosAlert('Profile updated successfully');
    } catch (err: any) {
      iosAlert(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    try {
      setResettingPassword(true);
      await api.post(`/auth/reset-password-request`, { email: user.email });
      iosAlert('Password reset email sent successfully!');
    } catch (err: any) {
      iosAlert(err.response?.data?.message || 'Failed to send reset email');
    } finally {
      setResettingPassword(false);
    }
  };

  const avatarRole = user?.role === 'student' ? 'student' : 'teacher';

  return (
    <div className="animate-fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', padding: 0 }}>
        <ArrowLeft size={16} /> Back
      </button>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h2 className="dash-header-title">User Profile</h2>
        </div>
        {canEdit && !isEditing && (
          <button className="btn-primary" onClick={() => setIsEditing(true)} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '12px' }}>
            <Edit2 size={16} /> Edit Profile
          </button>
        )}
        {isEditing && (
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn-secondary" onClick={() => { 
              setIsEditing(false); 
              setShowAvatarSelect(false);
              setEditForm({ 
                full_name: user.full_name || '', avatar_no: user.avatar_no || 1,
                phone_number: user.phone_number || '', date_of_birth: user.date_of_birth || '',
                gender: user.gender || '', address: user.address || '', bio: user.bio || '',
                register_number: user.register_number || '', roll_number: user.roll_number || '',
                year_section: user.year_section || ''
              }); 
            }} disabled={saving} style={{ padding: '8px 16px', borderRadius: '12px' }}>
              <X size={16} /> Cancel
            </button>
            <button className="btn-primary" onClick={handleSave} disabled={saving} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '12px' }}>
              <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        )}
      </header>

      <div className="card" style={{ padding: '32px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
        <div style={{ position: 'relative' }}>
          <div style={{ width: '100%', maxWidth: '110px', height: '110px', borderRadius: '50%', background: `rgba(38, 166, 154, 0.15)`, color: roleColors[user.role] || 'var(--brand-primary)', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '3rem', fontWeight: 600, overflow: 'hidden', border: '3px solid white', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}>
            {(isEditing ? editForm.avatar_no : user.avatar_no) ? (
              <SpriteAvatar index={isEditing ? editForm.avatar_no : user.avatar_no} role={avatarRole} size={104} />
            ) : (
              (isEditing ? editForm.full_name : user.full_name)?.charAt(0).toUpperCase() || <User size={40} />
            )}
          </div>
          {isEditing && (
            <button 
              onClick={() => setShowAvatarSelect(!showAvatarSelect)}
              style={{ position: 'absolute', bottom: '0', right: '0', background: 'var(--brand-primary)', color: 'white', border: 'none', borderRadius: '50%', width: '100%', maxWidth: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}
            >
              <Edit2 size={16} />
            </button>
          )}
        </div>
        
        {isEditing && showAvatarSelect && (
          <div style={{ 
            background: 'var(--bg-secondary)', padding: '16px', borderRadius: '16px', 
            display: 'flex', gap: '12px', flexWrap: 'nowrap', maxWidth: '300px',
            overflowX: 'auto', msOverflowStyle: 'none'
          }} className="avatar-scroll">
            <style>{`.avatar-scroll::-webkit-scrollbar { display: none; }`}</style>
            <div style={{ display: 'flex', gap: '12px' }}>
              {Array.from({length: 15}, (_, i) => i + 1).map(num => (
                <div 
                  key={num}
                  onClick={() => setEditForm({ ...editForm, avatar_no: num })}
                  style={{ width: '100%', maxWidth: '44px', height: '44px', borderRadius: '50%', cursor: 'pointer', border: editForm.avatar_no === num ? '3px solid var(--brand-primary)' : '2px solid transparent', flexShrink: 0, overflow: 'hidden' }}
                >
                  <SpriteAvatar index={num} role={avatarRole} size={38} />
                </div>
              ))}
            </div>
          </div>
        )}

        {isEditing ? (
          <div style={{ width: '100%', maxWidth: '700px', display: 'flex', flexDirection: 'column', gap: '24px', marginTop: '16px' }}>
            {/* Personal Details */}
            <div style={{ textAlign: 'left', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
              <div className="form-group">
                <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>Full Name</label>
                <input type="text" value={editForm.full_name} onChange={e => setEditForm({ ...editForm, full_name: e.target.value })} className="input-field" placeholder="Full Name" />
              </div>
              <div className="form-group">
                <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>Gender</label>
                <select value={editForm.gender} onChange={e => setEditForm({ ...editForm, gender: e.target.value })} className="input-field">
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="form-group">
                <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>Date of Birth</label>
                <input type="date" value={editForm.date_of_birth} onChange={e => setEditForm({ ...editForm, date_of_birth: e.target.value })} className="input-field" />
              </div>
              <div className="form-group phone-input-container">
                <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>Phone Number</label>
                <style>{`
                  .PhoneInput { display: flex; align-items: center; gap: 8px; }
                  .PhoneInputInput { flex: 1; border: 1px solid var(--border-color); padding: 12px 16px; border-radius: 12px; font-size: 0.95rem; background: var(--bg-secondary); color: var(--text-primary); }
                  .PhoneInputInput:focus { outline: none; border-color: var(--brand-primary); }
                `}</style>
                <PhoneInput
                  international
                  defaultCountry="US"
                  value={editForm.phone_number}
                  onChange={value => setEditForm({ ...editForm, phone_number: value || '' })}
                />
              </div>
            </div>
            
            {/* Academic IDs (Register Number, Roll Number, Year-Section) */}
            {user.role === 'student' && (
              <div style={{ textAlign: 'left', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
                <div className="form-group">
                  <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>Register Number</label>
                  <input type="text" value={editForm.register_number} onChange={e => setEditForm({ ...editForm, register_number: e.target.value })} className="input-field" placeholder="University/Board Reg No." />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>Roll Number</label>
                  <input type="text" value={editForm.roll_number} onChange={e => setEditForm({ ...editForm, roll_number: e.target.value })} className="input-field" placeholder="Class Roll No." />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>Year & Section</label>
                  <input type="text" value={editForm.year_section} onChange={e => setEditForm({ ...editForm, year_section: e.target.value })} className="input-field" placeholder="e.g. 3rd Year - A" />
                </div>
              </div>
            )}
            
            {/* Bio & Address */}
            <div style={{ textAlign: 'left', display: 'grid', gap: '16px' }}>
              <div className="form-group">
                <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>Address</label>
                <input type="text" value={editForm.address} onChange={e => setEditForm({ ...editForm, address: e.target.value })} className="input-field" placeholder="Full residential address" />
              </div>
              <div className="form-group">
                <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>Bio (About Me)</label>
                <textarea value={editForm.bio} onChange={e => setEditForm({ ...editForm, bio: e.target.value })} className="input-field" placeholder="Write a short bio..." style={{ minHeight: '80px', resize: 'vertical' }} />
              </div>
            </div>

            {/* Security */}
            <div style={{ textAlign: 'left' }}>
              <h4 style={{ fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>Security</h4>
              <div className="form-group">
                <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                  To ensure security, passwords are changed via email verification.
                </p>
                <button 
                  type="button"
                  onClick={handlePasswordReset}
                  disabled={resettingPassword}
                  className="btn-secondary" 
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px', borderRadius: '12px' }}
                >
                  <Key size={16} /> {resettingPassword ? 'Sending...' : 'Send Password Reset Email'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <h2 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--text-primary)' }}>{user.full_name}</h2>
            {user.bio && <p style={{ color: 'var(--text-secondary)', margin: '8px 0 0 0', maxWidth: '500px', fontSize: '0.95rem', lineHeight: '1.5' }}>{user.bio}</p>}
            <span style={{ 
              display: 'inline-block', padding: '4px 12px', borderRadius: '12px', 
              background: `${roleColors[user.role] || '#3B82F6'}20`, 
              color: roleColors[user.role] || '#3B82F6', 
              fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', marginTop: '12px' 
            }}>
              {user.role === 'admin' ? 'HOD' : user.role}
            </span>
          </div>
        )}
      </div>

      {!isEditing && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 350px), 1fr))', gap: '24px' }}>
          <div className="card" style={{ padding: '0' }}>
            <h3 style={{ fontSize: '1.1rem', margin: '0', padding: '24px 24px 16px 24px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)' }}>
              <User size={20} /> Personal Information
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><Mail size={18} /></div>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Email Address</span>
                </div>
                <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right', wordBreak: 'break-word', maxWidth: '60%' }}>{user.email}</span>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><Phone size={18} /></div>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Mobile Number</span>
                </div>
                <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right' }}>{user.phone_number || <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontWeight: 400 }}>Not provided</span>}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><Calendar size={18} /></div>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Date of Birth</span>
                </div>
                <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right' }}>{user.date_of_birth ? new Date(user.date_of_birth).toLocaleDateString() : <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontWeight: 400 }}>Not provided</span>}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><User size={18} /></div>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Gender</span>
                </div>
                <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right' }}>{user.gender || <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontWeight: 400 }}>Not provided</span>}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><MapPin size={18} /></div>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Address</span>
                </div>
                <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right', wordBreak: 'break-word', maxWidth: '60%' }}>{user.address || <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontWeight: 400 }}>Not provided</span>}</span>
              </div>
            </div>
          </div>
          
          <div className="card" style={{ padding: '0' }}>
            <h3 style={{ fontSize: '1.1rem', margin: '0', padding: '24px 24px 16px 24px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)' }}>
              <BookOpen size={20} /> Academic Information
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><Building2 size={18} /></div>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Department</span>
                </div>
                <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right', wordBreak: 'break-word', maxWidth: '60%' }}>{user.departments?.name || 'Not assigned'}</span>
              </div>
              
              {user.role === 'student' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><IdCard size={18} /></div>
                      <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Register Number</span>
                    </div>
                    <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right' }}>{user.register_number || <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontWeight: 400 }}>Not provided</span>}</span>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><ListOrdered size={18} /></div>
                      <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Roll Number</span>
                    </div>
                    <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right' }}>{user.roll_number || <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontWeight: 400 }}>Not provided</span>}</span>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><Building2 size={18} /></div>
                      <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Year & Section</span>
                    </div>
                    <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right' }}>{user.year_section || <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontWeight: 400 }}>Not provided</span>}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><GraduationCap size={18} /></div>
                      <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Semester</span>
                    </div>
                    <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right' }}>{user.semester ? `Semester ${user.semester}` : <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontWeight: 400 }}>Not provided</span>}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><Calendar size={18} /></div>
                      <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Year</span>
                    </div>
                    <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right' }}>{user.year ? `Year ${user.year}` : <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontWeight: 400 }}>Not provided</span>}</span>
                  </div>
                </>
              )}

              {user.academic_details && user.academic_details.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><BookOpen size={18} /></div>
                    <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Classes / Sections</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'flex-end', maxWidth: '60%' }}>
                    {user.academic_details.map((detail: any, i: number) => (
                      <span key={i} style={{ 
                        background: 'var(--bg-secondary)', padding: '4px 10px', 
                        borderRadius: '12px', fontSize: '0.85rem', color: 'var(--text-primary)' 
                      }}>
                        {detail.class_name} {detail.section_name ? `(${detail.section_name})` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ color: 'var(--text-secondary)', display: 'flex' }}><Calendar size={18} /></div>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Joined Date</span>
                </div>
                <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500, textAlign: 'right' }}>{new Date(user.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
