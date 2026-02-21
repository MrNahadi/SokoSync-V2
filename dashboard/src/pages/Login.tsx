import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api';
import { LogIn } from 'lucide-react';

export default function Login() {
    const navigate = useNavigate();
    const [email, setEmail] = useState('admin@sokosync.com');
    const [password, setPassword] = useState('admin123');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const { data } = await authApi.login({ email, password });
            localStorage.setItem('sokosync_token', data.token);
            localStorage.setItem('sokosync_user', JSON.stringify(data.user));
            navigate('/');
        } catch (err: any) {
            setError(err.response?.data?.error?.message || 'Login failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            {/* Floating ambient shapes */}
            <div className="login-shape" />
            <div className="login-shape" />
            <div className="login-shape" />

            <div className="login-card">
                <div style={{ textAlign: 'center', marginBottom: 12 }}>
                    <div className="logo-icon" style={{
                        width: 52, height: 52, fontSize: '1.3rem', margin: '0 auto 16px',
                    }}>
                        SS
                    </div>
                </div>
                <h1>SokoSync</h1>
                <p>Hotel Supply Chain Command</p>

                {error && (
                    <div className="error-message">{error}</div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="form-group animate-in animate-in-delay-2">
                        <label className="form-label">Email</label>
                        <input
                            type="email"
                            className="form-input"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>
                    <div className="form-group animate-in animate-in-delay-3">
                        <label className="form-label">Password</label>
                        <input
                            type="password"
                            className="form-input"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>
                    <div className="animate-in animate-in-delay-4">
                        <button type="submit" className="btn btn-primary" disabled={loading}>
                            {loading ? (
                                <><span className="spinner" style={{ width: 16, height: 16 }} /> Signing in...</>
                            ) : (
                                <><LogIn size={16} /> Sign In</>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
