import axios from 'axios';

const baseURL =
    import.meta.env.VITE_API_URL ||
    (import.meta.env.DEV
        ? 'http://localhost:5000/api/v1'
        : 'https://spaceshare-zczj.onrender.com/api/v1');

const api = axios.create({
    baseURL,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
    },
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const url = error.config?.url || '';
        const isAuthEntry = url.includes('/auth/login') || url.includes('/auth/register');
        if (error.response?.status === 401 && !isAuthEntry) {
            window.dispatchEvent(new CustomEvent('spaceshare:unauthorized'));
        }
        return Promise.reject(error);
    }
);

export default api;