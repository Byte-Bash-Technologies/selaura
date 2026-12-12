import { Upload } from 'lucide-react';

type FileUploadProps = {
  label?: string;
  accept?: string;
  multiple?: boolean;
  onChange?: (files: FileList | null) => void;
};

export default function FileUpload({ label = 'Upload file', accept, multiple, onChange }: FileUploadProps) {
  return (
    <label className="card" style={{ padding: '18px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '42px', height: '42px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Upload size={18} />
      </div>
      <div style={{ flex: 1 }}>
        <strong style={{ display: 'block' }}>{label}</strong>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.84rem' }}>Choose files to attach to a post or exam space</span>
      </div>
      <input type="file" accept={accept} multiple={multiple} onChange={(e) => onChange?.(e.target.files)} style={{ display: 'none' }} />
    </label>
  );
}
