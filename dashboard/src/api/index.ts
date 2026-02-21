import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

const api = axios.create({
    baseURL: API_BASE,
    headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('sokosync_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle auth errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('sokosync_token');
            localStorage.removeItem('sokosync_user');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// ============================
// Auth
// ============================
export const authApi = {
    login: (data: { email: string; password: string }) =>
        api.post('/auth/login', data),
    register: (data: { email: string; password: string; role: string }) =>
        api.post('/auth/register', data),
};

// ============================
// Produce
// ============================
export const produceApi = {
    list: (params?: Record<string, any>) =>
        api.get('/produce', { params }),
    getById: (id: string) =>
        api.get(`/produce/${id}`),
};

// ============================
// Orders
// ============================
export const ordersApi = {
    list: (params?: Record<string, any>) =>
        api.get('/orders', { params }),
    getById: (id: string) =>
        api.get(`/orders/${id}`),
    create: (data: any) =>
        api.post('/orders', data),
    assignFarmer: (orderId: string, farmerId: string) =>
        api.post(`/orders/${orderId}/assign-farmer`, { farmerId }),
    farmerResponse: (orderId: string, accepted: boolean) =>
        api.post(`/orders/${orderId}/farmer-response`, { accepted }),
};

// ============================
// Crisis Mode
// ============================
export const crisisApi = {
    getStatus: () =>
        api.get('/crisis-mode'),
    toggle: (data: { enabled: boolean; reason: string }) =>
        api.post('/crisis-mode', data),
    getClusters: () =>
        api.get('/crisis-mode/clusters'),
    applyOverride: (data: any) =>
        api.post('/crisis-mode/override', data),
};

// ============================
// Analytics
// ============================
export const analyticsApi = {
    getHotelAnalytics: (hotelId: string, period?: string) =>
        api.get(`/analytics/hotel/${hotelId}`, { params: { period } }),
};

// ============================
// Farmers
// ============================
export const farmersApi = {
    list: (params?: Record<string, any>) =>
        api.get('/farmers', { params }),
    getById: (id: string) =>
        api.get(`/farmers/${id}`),
};

// ============================
// Drivers
// ============================
export const driversApi = {
    list: (params?: Record<string, any>) =>
        api.get('/drivers', { params }),
    getById: (id: string) =>
        api.get(`/drivers/${id}`),
};

export default api;
