import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const Register = () => {
    const { register, loading } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const [form, setForm] = useState({
        fullname: '',
        email: '',
        phone: '',
        password: '',
        role: 'renter',
    });

    const handleSubmit = async (e) => {
        e.preventDefault();
        const res = await register(form);
        if (!res.success) {
            toast.error(res.message || 'Registration failed. Please try again.');
            return;
        }
        toast.success('Account created successfully!');
        navigate(form.role === 'host' ? '/host' : '/bookings');
    };

    return (
        <div className="container py-5" style={{ maxWidth: 480 }}>
            <div className="card shadow-sm">
                <div className="card-body p-4">
                    <h4 className="fw-bold mb-3">Create Account</h4>
                    <form onSubmit={handleSubmit}>
                        <div className="mb-3">
                            <label className="form-label">Full Name</label>
                            <input
                                className="form-control"
                                value={form.fullname}
                                onChange={(e) => setForm({ ...form, fullname: e.target.value })}
                                required
                            />
                        </div>
                        <div className="mb-3">
                            <label className="form-label">Email</label>
                            <input
                                type="email"
                                className="form-control"
                                value={form.email}
                                onChange={(e) => setForm({ ...form, email: e.target.value })}
                                required
                            />
                        </div>
                        <div className="mb-3">
                            <label className="form-label">Phone (e.g. 2547XXXXXXXX)</label>
                            <input
                                className="form-control"
                                value={form.phone}
                                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                                required
                            />
                        </div>
                        <div className="mb-3">
                            <label className="form-label">Password</label>
                            <input
                                type="password"
                                className="form-control"
                                value={form.password}
                                onChange={(e) => setForm({ ...form, password: e.target.value })}
                                required
                            />
                        </div>
                        <div className="mb-3">
                            <label className="form-label">Role</label>
                            <select
                                className="form-select"
                                value={form.role}
                                onChange={(e) => setForm({ ...form, role: e.target.value })}
                            >
                                <option value="renter">Renter (Book spaces)</option>
                                <option value="host">Host (List venues)</option>
                            </select>
                        </div>
                        <button className="btn btn-primary w-100" disabled={loading}>
                            {loading ? 'Creating...' : 'Sign Up'}
                        </button>
                    </form>
                    <p className="text-muted small mt-3 mb-0 text-center">
                        Already have an account? <Link to="/login">Login</Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Register;