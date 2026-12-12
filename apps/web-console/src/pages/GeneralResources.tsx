import { iosAlert } from '../utils/iosAlerts';
import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import { authStore } from '../store';
import ResourceCard from '../components/general/ResourceCard';
import FileUpload from '../components/common/FileUpload';
import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

const initialResource = { title: '', description: '', type: 'file' };

export default function GeneralResources() {
  const { classId } = useParams();
  const { user } = authStore();
  const isTeacher = user?.role === 'teacher';
  const [resources, setResources] = useState<any[]>([]);
  const [draft, setDraft] = useState(initialResource);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const resolvedClassId = useMemo(() => classId ?? '', [classId]);

  const load = async () => {
    setLoading(true);
    const res = await api.get(`/general/resources/${resolvedClassId}`);
    setResources(res.data || []);
    setLoading(false);
  };

  useEffect(() => {
    if (resolvedClassId) load();
  }, [resolvedClassId]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return iosAlert('Please provide a resource title.');
    if (!file) return iosAlert('Please attach a file.');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const uploadRes = await api.post('/general/upload', formData);
      const attachment = uploadRes.data;

      await api.post('/general/resources', { 
        class_id: resolvedClassId, 
        ...draft,
        file_url: attachment.file_url,
        file_name: attachment.file_name,
        storage_path: attachment.storage_path,
        mime_type: attachment.mime_type,
        file_size: attachment.file_size
      });
      setDraft(initialResource);
      setFile(null);
      iosAlert('Resource uploaded successfully!');
      load();
    } catch (err) {
      console.error(err);
      iosAlert('Failed to upload resource');
    } finally {
      setUploading(false);
    }
  };

  const togglePin = async (resourceId: string) => {
    await api.put(`/general/resources/${resourceId}`, { is_pinned: true });
    load();
  };

  const starResource = async (resourceId: string, title: string, unit: string) => {
    try {
      await api.post(`/general/resources/${resourceId}/star`, { class_id: resolvedClassId, title, unit });
      iosAlert('Resource added to Important Topics!');
    } catch (err) {
      console.error(err);
      iosAlert('Failed to star resource. It might already be starred.');
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'grid', gap: '20px' }}>

      {!isTeacher && (
        <div style={{ padding: '0 8px' }}>
          <h2>Resources</h2>
        </div>
      )}

      {isTeacher && (
        <section className="card" style={{ padding: '22px' }}>
          <h2 style={{ marginBottom: '12px' }}>Resources</h2>
          <form onSubmit={create} style={{ display: 'grid', gap: '12px' }}>
            <input className="input-field" placeholder="Title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required />
            <textarea className="input-field" rows={4} placeholder="Description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            <FileUpload label={file ? file.name : 'Attach material'} onChange={(files) => setFile(files?.[0] || null)} />
            <button className="btn-primary" type="submit" disabled={uploading}>
              {uploading ? 'Uploading...' : 'Add resource'}
            </button>
          </form>
        </section>
      )}

      {loading ? (showSkeleton ? <ListSkeleton /> : null) : (
        <section style={{ display: 'grid', gap: '14px' }}>
          {resources.length ? resources.map((resource) => (
            <ResourceCard 
              key={resource.id} 
              resource={resource} 
              onTogglePin={isTeacher ? togglePin : undefined} 
              onStar={isTeacher ? starResource : undefined} 
            />
          )) : <div className="card" style={{ padding: '24px', color: 'var(--text-secondary)' }}>No resources yet.</div>}
        </section>
      )}
    </div>
  );
}
