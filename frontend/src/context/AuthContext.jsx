import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

const readSavedUser = () => {
    try {
        const saved = localStorage.getItem('user');
        return saved ? JSON.parse(saved) : null;
    } catch {
        localStorage.removeItem('user');
        return null;
    }
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(readSavedUser);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (user) {
            localStorage.setItem('user', JSON.stringify(user));
        } else {
            localStorage.removeItem('user');
        }
    }, [user]);

    useEffect(() => {
        const handleUnauthorized = () => {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            setUser(null);
        };
        window.addEventListener('spaceshare:unauthorized', handleUnauthorized);
        return () => window.removeEventListener('spaceshare:unauthorized', handleUnauthorized);
    }, []);

    const login = async (email, password) => {
        setLoading(true);
        try {
            const { data } = await api.post('/auth/login', { email, password });
            if (data.token) localStorage.setItem('token', data.token);
            const nextUser = data.user || data;
            setUser(nextUser);
            return { success: true, user: nextUser };
        } catch (err) {
            return {
                success: false,
                message: err.response?.data?.message || 'Login failed',
            };
        } finally {
            setLoading(false);
        }
    };

    const register = async (payload) => {
        setLoading(true);
        try {
            const { data } = await api.post('/auth/register', payload);
            if (data.token) localStorage.setItem('token', data.token);
            const nextUser = data.user || data;
            setUser(nextUser);
            return { success: true, user: nextUser };
        } catch (err) {
            return {
                success: false,
                message: err.response?.data?.message || 'Registration failed',
            };
        } finally {
            setLoading(false);
        }
    };

    const logout = useCallback(async () => {
        try {
            await api.post('/auth/logout');
        } catch {
            // ignore network errors on logout
        }
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
    }, []);

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);