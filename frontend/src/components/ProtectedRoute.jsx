import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Unauthorized from './Unauthorized';

const ProtectedRoute = ({ children, allowedRoles }) => {
    const { user, loading } = useAuth();

    if (loading) {
        return <div className="container py-5 text-muted">Checking session...</div>;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (user.isSuspended) {
        return (
            <div className="container py-5">
                <div className="alert alert-danger text-center shadow-sm">
                    <h5 className="fw-bold mb-1">Account Suspended</h5>
                    <p className="mb-0 small">
                        Your account has been suspended. Please contact an administrator.
                    </p>
                </div>
            </div>
        );
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Unauthorized allowedRoles={allowedRoles} />;
    }

    return children;
};

export default ProtectedRoute;