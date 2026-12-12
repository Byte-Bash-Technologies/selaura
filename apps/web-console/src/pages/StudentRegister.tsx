import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function StudentRegister() {
    const navigate = useNavigate();

    return (
        <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
            <div className="card" style={{ maxWidth: '500px', width: '100%', textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
                    <div style={{ width: '100%', maxWidth: '64px', height: '64px', borderRadius: '50%', backgroundColor: 'rgba(255,59,48,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <ArrowLeft size={32} color="var(--error)" />
                    </div>
                </div>
                <h2>App Access Only</h2>
                <p style={{ color: 'var(--text-secondary)', marginTop: '12px', marginBottom: '24px' }}>
                    Student web access has been disabled. Please download and use the dedicated Selaura mobile app to register and join classes.
                </p>
                <button className="btn-secondary" onClick={() => navigate('/')} style={{ width: '100%' }}>
                    Back to Home
                </button>
            </div>
        </div>
    );
}
