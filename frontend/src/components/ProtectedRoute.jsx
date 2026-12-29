import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

const ProtectedRoute = ({ children, allowedRoles }) => {
    const { user, logout } = useAuth();
    const location = useLocation();
    const [state, setState] = useState({
        verifying: true,
        status: 'pending', // 'allowed' | 'unauthenticated' | 'forbidden'
    });

    const rolesKey = allowedRoles ? allowedRoles.join(',') : '';

    useEffect(() => {
        let active = true;

        const verifySession = async () => {
            const token = localStorage.getItem('token');
            if (!user && !token) {
                if (active) setState({ verifying: false, status: 'unauthenticated' });
                return;
            }

            try {
                const { data } = await api.get('/auth/me');
                const liveUser = data.user || data;
                if (!active) return;

                if (liveUser?.isSuspended) {
                    await logout();
                    if (active) setState({ verifying: false, status: 'unauthenticated' });
                    return;
                }

                const roles = rolesKey ? rolesKey.split(',') : null;
                if (roles && !roles.includes(liveUser.role)) {
                    setState({ verifying: false, status: 'forbidden' });
                    return;
                }

                setState({ verifying: false, status: 'allowed' });
            } catch (err) {
                if (!active) return;
                const is401 = err.response?.status === 401;
                setState({
                    verifying: false,
                    status: is401 ? 'unauthenticated' : 'forbidden',
                });
            }
        };

        verifySession();
        return () => {
            active = false;
        };
    }, [user, rolesKey, logout]);

    if (state.verifying) {
        return <div className="container py-5 text-muted">Verifying session...</div>;
    }

    if (state.status === 'unauthenticated') {
        return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    }

    if (state.status === 'forbidden') {
        return <Navigate to="/" replace />;
    }

    return children;
};

export default ProtectedRoute;