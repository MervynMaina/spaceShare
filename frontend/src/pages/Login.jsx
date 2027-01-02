import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const Login = () => {
    const { login, loading } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        const res = await login(email, password);
        if (!res.success) {
            toast.error(res.message || 'Login failed. Please check your credentials.');
            return;
        }
        toast.success(`Welcome back${res.user?.fullname ? `, ${res.user.fullname}` : ''}!`);
        navigate(res.user?.role === 'host' ? '/host' : '/bookings');
    };

    return (
        <div className="container py-5" style={{ maxWidth: 440 }}>
            <div className="card shadow-sm">
                <div className="card-body p-4">
                    <h4 className="fw-bold mb-3">Sign in to SpaceShare</h4>
                    <form onSubmit={handleSubmit}>
                        <div className="mb-3">
                            <label className="form-label">Email</label>
                            <input
                                type="email"
                                className="form-control"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>
                        <div className="mb-3">
                            <label className="form-label">Password</label>
                            <input
                                type="password"
                                className="form-control"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                        </div>
                        <button className="btn btn-primary w-100" disabled={loading}>
                            {loading ? 'Signing in...' : 'Login'}
                        </button>
                    </form>
                    <p className="text-muted small mt-3 mb-0 text-center">
                        No account? <Link to="/register">Create one</Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Login;